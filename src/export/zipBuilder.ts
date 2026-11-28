// src/export/zipBuilder.ts
/**
 * Exportación desde la base de datos local: lee registros, imágenes y configuración
 * de IndexedDB y genera el ZIP con `generarPaquete` (src/export/paquete.ts).
 *
 * Mantiene la API pública que definió Eugenia Ramírez en feat/db-and-export
 * (`generarPaqueteExportacion`, `descargarBlob`), pero delega toda la lógica de
 * formatos y licencias en el paquete de exportación común, para no duplicarla.
 */
import { LICENCIAS, type DiccionarioWikidata } from '../schema/index.ts';
import { listarRegistros, obtenerConfiguracionActiva, obtenerImagenesOriginales } from '../db/database.ts';
import { generarPaquete, type InformeExportacion } from './paquete.ts';
import { comprimirZip } from './zip.ts';

export interface ResultadoExportacion {
  zipBlob: Blob;
  nombreArchivoZip: string;
  resumen: {
    registrosProcesados: number;
    imagenesIncluidasCommons: number;
    imagenesBloqueadasPorLicencia: number;
    filasDarwinCore: number;
    itemsWikidata: number;
  };
  informe: InformeExportacion;
}

export interface OpcionesExportacionDB {
  /** Solo estos registros; por defecto, todos los aprobados. */
  registroIds?: readonly string[];
  diccionario?: DiccionarioWikidata;
}

export async function generarPaqueteExportacion(opciones: OpcionesExportacionDB = {}): Promise<ResultadoExportacion> {
  const config = await obtenerConfiguracionActiva();
  if (!config) throw new Error('Configure primero los datos del museo.');

  const todos = await listarRegistros();
  const registros = opciones.registroIds
    ? todos.filter((r) => opciones.registroIds!.includes(r.id))
    : todos.filter((r) => r.revision.estado === 'aprobado');

  const imagenes = await obtenerImagenesOriginales(registros.map((r) => r.id));
  const ahora = new Date().toISOString();
  const { archivos, informe } = generarPaquete(registros, config, {
    imagenes,
    ahora,
    ...(opciones.diccionario ? { diccionario: opciones.diccionario } : {}),
  });

  const bytes = await comprimirZip(archivos);
  const imagenesBloqueadas = registros
    .flatMap((r) => r.archivos)
    .filter((a) => !a.licencia || !LICENCIAS[a.licencia.id].aptoPara.commons).length;

  return {
    zipBlob: new Blob([bytes as BlobPart], { type: 'application/zip' }),
    nombreArchivoZip: `exportacion_${config.institucion.codigo}_${ahora.slice(0, 10)}.zip`,
    resumen: {
      registrosProcesados: informe.totales.registros,
      imagenesIncluidasCommons: informe.totales.imagenesCommons,
      imagenesBloqueadasPorLicencia: imagenesBloqueadas,
      filasDarwinCore: informe.totales.gbif,
      itemsWikidata: informe.totales.wikidata,
    },
    informe,
  };
}

export function descargarBlob(blob: Blob, nombreArchivo: string): void {
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombreArchivo;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
