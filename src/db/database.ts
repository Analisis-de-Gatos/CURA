// src/db/database.ts
import Dexie, { type Table } from 'dexie';
import { procesarArchivoCapturado } from './fileUtils';

/**
 * Interfaces estructurales compatibles con `src/schema/`.
 * Al integrar la rama de esquemas, reemplazar por los tipos reales de `../schema`.
 */
export interface RegistroAlmacenado {
  id: string;
  perfil: 'biologico' | 'paleontologico' | 'geologico' | 'cultural';
  numeroCatalogo?: string;
  estado?: 'borrador' | 'revisado' | 'listo' | 'exportado' | 'publicado';
  modificado: string;
  archivos: Array<{
    id: string;
    rol: string;
    nombreOriginal: string;
    mime: string;
    sha256: string;
    licencia?: {
      id: string;
      titularDerechos?: string;
      atribucion?: string;
      confirmadaPor: string;
      fechaConfirmacion: string;
    };
    [clave: string]: unknown;
  }>;
  [clave: string]: unknown;
}

export interface BinarioArchivo {
  archivoId: string;
  registroId: string;
  original: Blob;
  miniatura: Blob;
  actualizadoEn: string;
}

export interface ConfiguracionAlmacenada {
  id: string;
  jurisdiccion: string;
  institucion: {
    nombre: string;
    codigo: string;
    wikidataQid?: string;
  };
  [clave: string]: unknown;
}

class MuseoOfflineDB extends Dexie {
  registros!: Table<RegistroAlmacenado, string>;
  binarios!: Table<BinarioArchivo, string>;
  configuracion!: Table<ConfiguracionAlmacenada, string>;

  constructor() {
    super('MuseoDatosAbiertosDB');
    this.version(1).stores({
      registros: 'id, perfil, estado, numeroCatalogo, modificado',
      binarios: 'archivoId, registroId',
      configuracion: 'id, jurisdiccion',
    });
  }
}

export const db = new MuseoOfflineDB();

// ============================================================================
// API PÚBLICA PARA LA INTERFAZ (src/ui) Y EL EXPORTADOR (src/export)
// ============================================================================

export async function guardarRegistro(
  registro: RegistroAlmacenado,
  nuevosArchivos?: Array<{ archivoId: string; file: File | Blob }>
): Promise<string> {
  const ahora = new Date().toISOString();
  const registroActualizado: RegistroAlmacenado = {
    ...registro,
    modificado: ahora,
  };

  await db.transaction('rw', db.registros, db.binarios, async () => {
    await db.registros.put(registroActualizado);

    if (nuevosArchivos && nuevosArchivos.length > 0) {
      for (const item of nuevosArchivos) {
        const procesado = await procesarArchivoCapturado(item.file);
        await db.binarios.put({
          archivoId: item.archivoId,
          registroId: registro.id,
          original: procesado.original,
          miniatura: procesado.miniatura,
          actualizadoEn: ahora,
        });
      }
    }
  });

  return registro.id;
}

export async function listarRegistros(filtro?: {
  perfil?: RegistroAlmacenado['perfil'];
  estado?: RegistroAlmacenado['estado'];
}): Promise<RegistroAlmacenado[]> {
  const todos = await db.registros.orderBy('modificado').reverse().toArray();
  return todos.filter((r) => {
    if (filtro?.perfil && r.perfil !== filtro.perfil) return false;
    if (filtro?.estado && r.estado !== filtro.estado) return false;
    return true;
  });
}

export async function obtenerRegistroCompleto(id: string): Promise<{
  registro: RegistroAlmacenado;
  binarios: Map<string, BinarioArchivo>;
} | null> {
  const registro = await db.registros.get(id);
  if (!registro) return null;

  const listaBinarios = await db.binarios.where('registroId').equals(id).toArray();
  const mapaBinarios = new Map<string, BinarioArchivo>();
  for (const b of listaBinarios) {
    mapaBinarios.set(b.archivoId, b);
  }

  return { registro, binarios: mapaBinarios };
}

export async function obtenerMiniatura(archivoId: string): Promise<Blob | undefined> {
  const bin = await db.binarios.get(archivoId);
  return bin?.miniatura;
}

export async function eliminarArchivoDeRegistro(
  registroId: string,
  archivoId: string
): Promise<void> {
  await db.transaction('rw', db.registros, db.binarios, async () => {
    await db.binarios.delete(archivoId);
    const registro = await db.registros.get(registroId);
    if (registro) {
      registro.archivos = registro.archivos.filter((a) => a.id !== archivoId);
      registro.modificado = new Date().toISOString();
      await db.registros.put(registro);
    }
  });
}

export async function eliminarRegistro(id: string): Promise<void> {
  await db.transaction('rw', db.registros, db.binarios, async () => {
    await db.binarios.where('registroId').equals(id).delete();
    await db.registros.delete(id);
  });
}

export async function precargarRegistrosJson(registros: RegistroAlmacenado[]): Promise<number> {
  await db.registros.bulkPut(registros);
  return registros.length;
}

export async function guardarConfiguracionMuseo(config: ConfiguracionAlmacenada): Promise<string> {
  await db.configuracion.put(config);
  return config.id;
}

export async function obtenerConfiguracionActiva(): Promise<ConfiguracionAlmacenada | undefined> {
  return db.configuracion.toCollection().first();
}
