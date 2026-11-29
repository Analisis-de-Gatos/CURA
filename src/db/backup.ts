// src/db/backup.ts
import JSZip from 'jszip';
import { validarBorrador, type ErrorCampo } from '../schema/index.ts';
import { db, guardarConfiguracionMuseo, type BinarioArchivo, type ConfiguracionAlmacenada, type RegistroAlmacenado } from './database.ts';

interface ManifiestoRespaldo {
  version: string;
  fechaExportacion: string;
  totalRegistros: number;
  registros: RegistroAlmacenado[];
  /** Configuración del museo (desde la versión 1.1.0 del respaldo). */
  configuracion?: ConfiguracionAlmacenada;
  archivos: Array<{
    archivoId: string;
    registroId: string;
    mime: string;
    rutaEnZip: string;
    actualizadoEn: string;
  }>;
}

export async function exportarRespaldoCompleto(): Promise<Blob> {
  const zip = new JSZip();
  const registros = await db.registros.toArray();
  const binarios = await db.binarios.toArray();
  const configuracion = await db.configuracion.toCollection().first();

  const carpetaBinarios = zip.folder('binarios');
  const indiceArchivos: ManifiestoRespaldo['archivos'] = [];

  for (const bin of binarios) {
    const ext = bin.original.type.split('/')[1] || 'bin';
    const nombreArchivo = `${bin.archivoId}.${ext}`;
    carpetaBinarios?.file(nombreArchivo, bin.original);

    indiceArchivos.push({
      archivoId: bin.archivoId,
      registroId: bin.registroId,
      mime: bin.original.type,
      rutaEnZip: `binarios/${nombreArchivo}`,
      actualizadoEn: bin.actualizadoEn,
    });
  }

  const manifiesto: ManifiestoRespaldo = {
    version: '1.1.0',
    fechaExportacion: new Date().toISOString(),
    totalRegistros: registros.length,
    registros,
    ...(configuracion ? { configuracion } : {}),
    archivos: indiceArchivos,
  };

  zip.file('respaldo_catalogo.json', JSON.stringify(manifiesto, null, 2));

  return zip.generateAsync({ type: 'blob' });
}

export async function importarRespaldoCompleto(
  archivoZip: File | Blob,
  sobrescribir = false
): Promise<{
  registrosImportados: number;
  archivosImportados: number;
  /** Registros del respaldo que no superan la validación (no se importan). */
  rechazados: { id: string; errores: ErrorCampo[] }[];
  /** Si se restauró la configuración del museo. */
  configuracionRestaurada: boolean;
}> {
  const { generarMiniatura } = await import('./fileUtils.ts');
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(archivoZip);
  } catch {
    throw new Error('El archivo seleccionado no es un respaldo .zip válido o está dañado.');
  }

  const archivoManifiesto = zip.file('respaldo_catalogo.json');
  if (!archivoManifiesto) {
    throw new Error('El archivo .zip no parece ser un respaldo de CURA (falta respaldo_catalogo.json).');
  }

  let manifiesto: ManifiestoRespaldo;
  try {
    const contenidoJson = await archivoManifiesto.async('string');
    manifiesto = JSON.parse(contenidoJson) as ManifiestoRespaldo;
    if (!manifiesto || !Array.isArray(manifiesto.registros) || !Array.isArray(manifiesto.archivos)) {
      throw new Error('Estructura incompleta');
    }
  } catch {
    throw new Error('El archivo de respaldo está dañado o tiene un formato irreconocible.');
  }

  // Validar cada registro: un respaldo puede venir de otra versión o haberse editado a mano.
  const registrosValidos: RegistroAlmacenado[] = [];
  const rechazados: { id: string; errores: ErrorCampo[] }[] = [];
  for (const r of manifiesto.registros as unknown[]) {
    const v = validarBorrador(r);
    if (v.ok) registrosValidos.push(v.datos);
    else rechazados.push({ id: String((r as { id?: unknown })?.id ?? '?'), errores: v.errores });
  }
  const idsValidos = new Set(registrosValidos.map((r) => r.id));

  const binariosARestaurar: BinarioArchivo[] = [];

  for (const meta of manifiesto.archivos) {
    if (!idsValidos.has(meta.registroId)) continue;
    const entrada = zip.file(meta.rutaEnZip);
    if (!entrada) continue;

    const arrayBuffer = await entrada.async('arraybuffer');
    const original = new Blob([arrayBuffer], { type: meta.mime });
    const miniatura = await generarMiniatura(original);

    binariosARestaurar.push({
      archivoId: meta.archivoId,
      registroId: meta.registroId,
      original,
      miniatura,
      actualizadoEn: meta.actualizadoEn,
    });
  }

  await db.transaction('rw', db.registros, db.binarios, async () => {
    if (sobrescribir) {
      await db.registros.clear();
      await db.binarios.clear();
    }
    await db.registros.bulkPut(registrosValidos);
    await db.binarios.bulkPut(binariosARestaurar);
  });

  // Configuración: se restaura si se reemplaza todo o si este dispositivo aún no tiene una.
  let configuracionRestaurada = false;
  if (manifiesto.configuracion && (sobrescribir || !(await db.configuracion.count()))) {
    await guardarConfiguracionMuseo(manifiesto.configuracion);
    configuracionRestaurada = true;
  }

  return {
    configuracionRestaurada,
    registrosImportados: registrosValidos.length,
    archivosImportados: binariosARestaurar.length,
    rechazados,
  };
}
