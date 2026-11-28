// src/db/backup.ts
import JSZip from 'jszip';
import { db, type BinarioArchivo, type RegistroAlmacenado } from './database';

interface ManifiestoRespaldo {
  version: string;
  fechaExportacion: string;
  totalRegistros: number;
  registros: RegistroAlmacenado[];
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
    version: '1.0.0',
    fechaExportacion: new Date().toISOString(),
    totalRegistros: registros.length,
    registros,
    archivos: indiceArchivos,
  };

  zip.file('respaldo_catalogo.json', JSON.stringify(manifiesto, null, 2));

  return zip.generateAsync({ type: 'blob' });
}

export async function importarRespaldoCompleto(
  archivoZip: File | Blob,
  sobrescribir = false
): Promise<{ registrosImportados: number; archivosImportados: number }> {
  const { generarMiniatura } = await import('./fileUtils');
  const zip = await JSZip.loadAsync(archivoZip);

  const archivoManifiesto = zip.file('respaldo_catalogo.json');
  if (!archivoManifiesto) {
    throw new Error('El archivo ZIP no contiene respaldo_catalogo.json válido.');
  }

  const contenidoJson = await archivoManifiesto.async('string');
  const manifiesto: ManifiestoRespaldo = JSON.parse(contenidoJson);

  const binariosARestaurar: BinarioArchivo[] = [];

  for (const meta of manifiesto.archivos) {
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
    await db.registros.bulkPut(manifiesto.registros);
    await db.binarios.bulkPut(binariosARestaurar);
  });

  return {
    registrosImportados: manifiesto.registros.length,
    archivosImportados: binariosARestaurar.length,
  };
}
