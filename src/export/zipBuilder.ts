// src/export/zipBuilder.ts
import JSZip from 'jszip';
import Papa from 'papaparse';
import { db, type ConfiguracionAlmacenada, type RegistroAlmacenado } from '../db/database';

const LICENCIAS_VALIDAS_COMMONS = new Set([
  'cc0-1.0',
  'cc-by-4.0',
  'cc-by-sa-4.0',
  'cc-by-3.0',
  'cc-by-sa-3.0',
  'pd-old',
  'pd-mark',
]);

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
}

function serializarQuickStatements(elementos: Array<{
  etiquetas?: Record<string, string>;
  descripciones?: Record<string, string>;
  declaraciones: Array<{
    propiedad: string;
    valor: Record<string, unknown>;
  }>;
}>): string {
  const lineas: string[] = [];

  for (const el of elementos) {
    lineas.push('CREATE');

    if (el.etiquetas) {
      for (const [lang, texto] of Object.entries(el.etiquetas)) {
        lineas.push(`LAST|L${lang}|"${texto.replace(/"/g, '\\"')}"`);
      }
    }

    if (el.descripciones) {
      for (const [lang, desc] of Object.entries(el.descripciones)) {
        lineas.push(`LAST|D${lang}|"${desc.replace(/"/g, '\\"')}"`);
      }
    }

    for (const dec of el.declaraciones) {
      const v = dec.valor;
      if (v.tipo === 'item' && typeof v.qid === 'string') {
        lineas.push(`LAST|${dec.propiedad}|${v.qid}`);
      } else if (v.tipo === 'texto' && typeof v.valor === 'string') {
        lineas.push(`LAST|${dec.propiedad}|"${v.valor.replace(/"/g, '\\"')}"`);
      } else if (v.tipo === 'monolingue' && typeof v.texto === 'string') {
        const idioma = typeof v.idioma === 'string' ? v.idioma : 'es';
        lineas.push(`LAST|${dec.propiedad}|${idioma}:"${v.texto.replace(/"/g, '\\"')}"`);
      } else if (v.tipo === 'commons' && typeof v.archivo === 'string') {
        lineas.push(`LAST|${dec.propiedad}|"${v.archivo.replace(/"/g, '\\"')}"`);
      } else if (v.tipo === 'cantidad' && v.cantidad !== undefined) {
        const unidad = typeof v.unidadQid === 'string' ? v.unidadQid : '';
        lineas.push(`LAST|${dec.propiedad}|${v.cantidad}${unidad}`);
      }
    }

    lineas.push('');
  }

  return lineas.join('\n').trim();
}

export async function generarPaqueteExportacion(
  idsRegistros?: string[],
  _configMuseo?: ConfiguracionAlmacenada
): Promise<ResultadoExportacion> {
  const zip = new JSZip();
  const carpetaCommons = zip.folder('wikimedia_commons');
  const carpetaGbif = zip.folder('gbif_darwin_core');
  const carpetaWikidata = zip.folder('wikidata');

  const registros: RegistroAlmacenado[] = idsRegistros?.length
    ? (await db.registros.bulkGet(idsRegistros)).filter((r): r is RegistroAlmacenado => Boolean(r))
    : await db.registros.toArray();

  const filasOpenRefineCommons: Array<Record<string, string>> = [];
  const filasOcurrenciasDwc: Array<Record<string, unknown>> = [];
  const filasMultimediaDwc: Array<Record<string, unknown>> = [];
  const elementosWikidata: Array<any> = [];

  let imagenesIncluidasCommons = 0;
  let imagenesBloqueadasPorLicencia = 0;

  for (const reg of registros) {
    for (const arch of reg.archivos) {
      const licId = arch.licencia?.id;
      const esAptaCommons = licId ? LICENCIAS_VALIDAS_COMMONS.has(licId) : false;

      if (!esAptaCommons) {
        imagenesBloqueadasPorLicencia++;
        continue;
      }

      const binario = await db.binarios.get(arch.id);
      if (!binario) continue;

      const nombreLimpio = (
        (arch.nombreCommons as string) ||
        `${reg.numeroCatalogo || reg.id}_${arch.nombreOriginal}`
      ).replace(/[#<>[\]|{}:/\\]+/g, '-');

      carpetaCommons?.file(nombreLimpio, binario.original);
      imagenesIncluidasCommons++;

      filasOpenRefineCommons.push({
        archivo_local: nombreLimpio,
        titulo_commons: `File:${nombreLimpio}`,
        registro_id: reg.id,
        numero_catalogo: reg.numeroCatalogo || '',
        rol: arch.rol,
        licencia: licId || '',
        titular_derechos: arch.licencia?.titularDerechos || '',
        atribucion: arch.licencia?.atribucion || '',
        sha256: arch.sha256,
      });
    }

    if (reg.perfil === 'biologico' || reg.perfil === 'paleontologico') {
      filasOcurrenciasDwc.push({
        occurrenceID: reg.id,
        catalogNumber: reg.numeroCatalogo || '',
        perfil: reg.perfil,
        modified: reg.modificado,
      });
    }

    elementosWikidata.push({
      etiquetas: { es: `${reg.numeroCatalogo || reg.id}` },
      descripciones: { es: `Pieza de colección (${reg.perfil})` },
      declaraciones: reg.numeroCatalogo
        ? [{ propiedad: 'P217', valor: { tipo: 'texto', valor: reg.numeroCatalogo } }]
        : [],
    });
  }

  if (filasOpenRefineCommons.length > 0) {
    carpetaCommons?.file('openrefine_commons.csv', Papa.unparse(filasOpenRefineCommons, { quotes: true }));
  }

  if (filasOcurrenciasDwc.length > 0) {
    carpetaGbif?.file('darwin_core_ocurrencias.csv', Papa.unparse(filasOcurrenciasDwc, { quotes: true }));
  }

  if (filasMultimediaDwc.length > 0) {
    carpetaGbif?.file('darwin_core_multimedia.csv', Papa.unparse(filasMultimediaDwc, { quotes: true }));
  }

  if (elementosWikidata.length > 0) {
    carpetaWikidata?.file('wikidata_quickstatements.txt', serializarQuickStatements(elementosWikidata));
  }

  const resumen = {
    registrosProcesados: registros.length,
    imagenesIncluidasCommons,
    imagenesBloqueadasPorLicencia,
    filasDarwinCore: filasOcurrenciasDwc.length,
    itemsWikidata: elementosWikidata.length,
  };
  zip.file('REPORTE_EXPORTACION.json', JSON.stringify(resumen, null, 2));

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const fechaStr = new Date().toISOString().slice(0, 10);

  return {
    zipBlob,
    nombreArchivoZip: `exportacion_museo_${fechaStr}.zip`,
    resumen,
  };
}

export function descargarBlob(blob: Blob, nombreArchivo: string): void {
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombreArchivo;
  document.body.appendChild(enlace);
  enlace.click();
  document.body.removeChild(enlace);
  URL.revokeObjectURL(url);
}
