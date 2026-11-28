// src/db/database.ts
/**
 * Almacenamiento local sin conexión (IndexedDB vía Dexie).
 *
 * Diseño original: Eugenia Ramírez (feat/db-and-export).
 * Ajustes al integrarlo con los esquemas de `src/schema/`:
 *  - Tipos reales del esquema (Registro, ConfiguracionMuseo) en lugar de interfaces provisionales.
 *  - El estado de revisión vive en `registro.revision.estado` (borrador, en_revision,
 *    devuelto, aprobado, exportado); se indexa con esa ruta.
 *  - Todo lo que se guarda pasa antes por `validarBorrador` / `configuracionMuseo`.
 *  - Las imágenes se procesan (miniatura y SHA-256) ANTES de abrir la transacción:
 *    Dexie cierra la transacción si dentro se espera una operación que no es suya.
 */
import Dexie, { type Table } from 'dexie';
import {
  configuracionMuseo, formatearErrores, validarBorrador,
  type ConfiguracionMuseo, type ErrorCampo, type EstadoRevision, type Perfil, type Registro,
} from '../schema/index.ts';
import type { TrabajoPublicacion } from '../wikimedia/tipos.ts';
import { procesarArchivoCapturado } from './fileUtils.ts';

export type RegistroAlmacenado = Registro;
export type ConfiguracionAlmacenada = ConfiguracionMuseo;

export interface BinarioArchivo {
  archivoId: string;
  registroId: string;
  original: Blob;
  miniatura: Blob;
  actualizadoEn: string;
}

/** Error de validación con la lista de campos y mensajes en español, para mostrar en la interfaz. */
export class ErrorValidacion extends Error {
  readonly errores: ErrorCampo[];
  constructor(mensaje: string, errores: ErrorCampo[]) {
    super(mensaje);
    this.name = 'ErrorValidacion';
    this.errores = errores;
  }
}

class MuseoOfflineDB extends Dexie {
  registros!: Table<RegistroAlmacenado, string>;
  binarios!: Table<BinarioArchivo, string>;
  configuracion!: Table<ConfiguracionAlmacenada, string>;
  publicaciones!: Table<TrabajoPublicacion, string>;

  constructor(nombre = 'MuseoDatosAbiertosDB') {
    super(nombre);
    // Versión 1: esquema original de la rama feat/db-and-export.
    this.version(1).stores({
      registros: 'id, perfil, estado, numeroCatalogo, modificado',
      binarios: 'archivoId, registroId',
      configuracion: 'id, jurisdiccion',
    });
    // Versión 2: el estado se indexa desde revision.estado, como en el esquema.
    this.version(2).stores({
      registros: 'id, perfil, revision.estado, numeroCatalogo, modificado',
      binarios: 'archivoId, registroId',
      configuracion: 'id, jurisdiccion',
    });
    // Versión 3: cola de publicación reanudable hacia Wikimedia (sin credenciales).
    this.version(3).stores({
      registros: 'id, perfil, revision.estado, numeroCatalogo, modificado',
      binarios: 'archivoId, registroId',
      configuracion: 'id, jurisdiccion',
      publicaciones: 'id, registroId, entorno, estado, actualizadoEn',
    });
  }
}

export const db = new MuseoOfflineDB();

// ============================================================================
// API PÚBLICA PARA LA INTERFAZ (src/ui) Y EL EXPORTADOR (src/export)
// ============================================================================

/**
 * Guarda (crea o actualiza) un registro en borrador y, si se indican, sus imágenes.
 * Lanza `ErrorValidacion` si el registro tiene errores de formato.
 */
export async function guardarRegistro(
  registro: unknown,
  nuevosArchivos?: Array<{ archivoId: string; file: File | Blob }>,
): Promise<string> {
  const ahora = new Date().toISOString();

  // 1. Procesar imágenes fuera de la transacción.
  const procesados = await Promise.all(
    (nuevosArchivos ?? []).map(async (item) => ({ archivoId: item.archivoId, ...(await procesarArchivoCapturado(item.file)) })),
  );

  // 2. Completar huella y tamaño de cada archivo nuevo en el registro.
  const entrada = structuredClone(registro) as { archivos?: Array<Record<string, unknown>>; modificado?: string };
  for (const p of procesados) {
    const a = entrada.archivos?.find((x) => x.id === p.archivoId);
    if (a) {
      a.sha256 ??= p.sha256;
      a.tamanoBytes ??= p.tamanoBytes;
    }
  }
  entrada.modificado = ahora;

  // 3. Validar como borrador (formato y coherencia; no exige campos completos).
  const v = validarBorrador(entrada);
  if (!v.ok) throw new ErrorValidacion('El registro tiene datos con formato incorrecto.', v.errores);
  const valido = v.datos;

  // 4. Guardar todo en una sola transacción.
  await db.transaction('rw', db.registros, db.binarios, async () => {
    await db.registros.put(valido);
    for (const p of procesados) {
      await db.binarios.put({
        archivoId: p.archivoId,
        registroId: valido.id,
        original: p.original,
        miniatura: p.miniatura,
        actualizadoEn: ahora,
      });
    }
  });
  return valido.id;
}

export async function listarRegistros(filtro?: { perfil?: Perfil; estado?: EstadoRevision }): Promise<RegistroAlmacenado[]> {
  const todos = await db.registros.orderBy('modificado').reverse().toArray();
  return todos.filter((r) => {
    if (filtro?.perfil && r.perfil !== filtro.perfil) return false;
    if (filtro?.estado && r.revision.estado !== filtro.estado) return false;
    return true;
  });
}

/** Cuántos registros hay en cada estado de revisión (para el tablero de inicio). */
export async function contarPorEstado(): Promise<Record<EstadoRevision, number>> {
  const conteo: Record<EstadoRevision, number> = { borrador: 0, en_revision: 0, devuelto: 0, aprobado: 0, exportado: 0 };
  await db.registros.each((r) => {
    conteo[r.revision.estado]++;
  });
  return conteo;
}

export async function obtenerRegistro(id: string): Promise<RegistroAlmacenado | undefined> {
  return db.registros.get(id);
}

export async function obtenerRegistroCompleto(id: string): Promise<{
  registro: RegistroAlmacenado;
  binarios: Map<string, BinarioArchivo>;
} | null> {
  const registro = await db.registros.get(id);
  if (!registro) return null;
  const listaBinarios = await db.binarios.where('registroId').equals(id).toArray();
  return { registro, binarios: new Map(listaBinarios.map((b) => [b.archivoId, b])) };
}

export async function obtenerMiniatura(archivoId: string): Promise<Blob | undefined> {
  const bin = await db.binarios.get(archivoId);
  return bin?.miniatura;
}

/** Imagen original (para verla en grande, p. ej. la ficha mientras se transcribe). */
export async function obtenerOriginal(archivoId: string): Promise<Blob | undefined> {
  return (await db.binarios.get(archivoId))?.original;
}

/** Bytes originales de las imágenes, por id de archivo (para el paquete de exportación). */
export async function obtenerImagenesOriginales(registroIds: readonly string[]): Promise<Map<string, Uint8Array>> {
  const binarios = await db.binarios.where('registroId').anyOf([...registroIds]).toArray();
  const mapa = new Map<string, Uint8Array>();
  for (const b of binarios) mapa.set(b.archivoId, new Uint8Array(await b.original.arrayBuffer()));
  return mapa;
}

export async function eliminarArchivoDeRegistro(registroId: string, archivoId: string): Promise<void> {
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
  await db.transaction('rw', db.registros, db.binarios, db.publicaciones, async () => {
    await db.binarios.where('registroId').equals(id).delete();
    await db.publicaciones.where('registroId').equals(id).delete();
    await db.registros.delete(id);
  });
}

/**
 * Carga registros JSON (p. ej. las muestras de data/). Los inválidos no se guardan
 * y se devuelven con sus errores. Si se entrega `obtenerImagen`, también descarga y
 * guarda los binarios faltantes en IndexedDB para uso offline y exportación ZIP.
 */
export async function precargarRegistrosJson(
  datos: readonly unknown[],
  obtenerImagen?: (archivoId: string) => Promise<Blob | undefined>,
): Promise<{
  importados: number;
  imagenesCargadas: number;
  rechazados: { indice: number; id?: string; errores: ErrorCampo[] }[];
}> {
  const validos: RegistroAlmacenado[] = [];
  const rechazados: { indice: number; id?: string; errores: ErrorCampo[] }[] = [];
  datos.forEach((d, indice) => {
    const v = validarBorrador(d);
    if (v.ok) validos.push(v.datos);
    else rechazados.push({ indice, id: String((d as { id?: unknown })?.id ?? ''), errores: v.errores });
  });

  const binariosNuevos: BinarioArchivo[] = [];
  const ahora = new Date().toISOString();

  if (obtenerImagen && validos.length > 0) {
    const tareas: Promise<void>[] = [];
    for (const r of validos) {
      for (const a of r.archivos) {
        tareas.push(
          (async () => {
            const existente = await db.binarios.get(a.id);
            if (existente) return;
            const blob = await obtenerImagen(a.id).catch(() => undefined);
            if (!blob || blob.size === 0) return;
            try {
              const p = await procesarArchivoCapturado(blob);
              a.sha256 ??= p.sha256;
              a.tamanoBytes ??= p.tamanoBytes;
              binariosNuevos.push({
                archivoId: a.id,
                registroId: r.id,
                original: p.original,
                miniatura: p.miniatura,
                actualizadoEn: ahora,
              });
            } catch {
              a.tamanoBytes ??= blob.size;
              binariosNuevos.push({
                archivoId: a.id,
                registroId: r.id,
                original: blob,
                miniatura: blob,
                actualizadoEn: ahora,
              });
            }
          })(),
        );
      }
    }
    await Promise.all(tareas);
  }

  await db.transaction('rw', db.registros, db.binarios, async () => {
    await db.registros.bulkPut(validos);
    if (binariosNuevos.length > 0) await db.binarios.bulkPut(binariosNuevos);
  });
  return { importados: validos.length, imagenesCargadas: binariosNuevos.length, rechazados };
}

/** Guarda la configuración del museo. Lanza `ErrorValidacion` si es inválida. */
export async function guardarConfiguracionMuseo(config: unknown): Promise<string> {
  const r = configuracionMuseo.safeParse(config);
  if (!r.success) {
    throw new ErrorValidacion('La configuración del museo tiene errores.', formatearErrores(r.error, configuracionMuseo));
  }
  await db.transaction('rw', db.configuracion, async () => {
    await db.configuracion.clear(); // una sola configuración activa por dispositivo
    await db.configuracion.put(r.data);
  });
  return r.data.id;
}

export async function obtenerConfiguracionActiva(): Promise<ConfiguracionAlmacenada | undefined> {
  return db.configuracion.toCollection().first();
}

// ============================================================================
// COLA DE PUBLICACIÓN REANUDABLE (OUTBOX OFFLINE SIN CREDENCIALES)
// ============================================================================

export async function listarTrabajosPublicacion(): Promise<TrabajoPublicacion[]> {
  return db.publicaciones.orderBy('actualizadoEn').reverse().toArray();
}

export async function guardarTrabajoPublicacion(trabajo: TrabajoPublicacion): Promise<string> {
  const actualizado = { ...trabajo, actualizadoEn: new Date().toISOString() };
  await db.publicaciones.put(actualizado);
  return actualizado.id;
}

export async function eliminarTrabajoPublicacion(id: string): Promise<void> {
  await db.publicaciones.delete(id);
}

export async function limpiarTrabajosCompletados(): Promise<number> {
  return db.publicaciones.where('estado').equals('completado').delete();
}
