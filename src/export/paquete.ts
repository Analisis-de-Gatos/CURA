/**
 * Paquete de exportación: a partir de los registros y la configuración del museo,
 * genera todos los archivos para cada destino, más un informe y un LEEME.
 *
 *   exportacion/
 *   ├── LEEME.txt                      qué es cada archivo y cómo usarlo
 *   ├── informe.json                   qué se incluyó, qué no y por qué
 *   ├── darwin-core/occurrence.csv     GBIF (validador de datos o IPT)
 *   ├── darwin-core/multimedia.csv     extensión Simple Multimedia de GBIF
 *   ├── wikidata/quickstatements.txt   comandos para QuickStatements
 *   ├── commons/commons.csv            una fila por imagen (OpenRefine)
 *   ├── commons/paginas/*.txt          texto de la página de cada imagen (subida manual)
 *   ├── dublin-core/piezas.csv         catálogos (Omeka S, Tainacan)
 *   ├── dublin-core/imagenes.csv
 *   ├── dublin-core/oai_dc/*.xml       repositorios OAI-PMH / DSpace
 *   └── imagenes/*                     las fotos renombradas (si se entregan)
 *
 * Solo entran los registros aprobados y válidos, y en cada destino solo lo que
 * ese destino admite (licencias, tipo de pieza, datos sensibles).
 */
import {
  aDublinCore, aDublinCoreArchivo, aElementoWikidata, aFilaDarwinCore, aFilasMultimedia, aFilaDublinCoreCsv,
  aPaginaCommons, aXmlOaiDc, enlazarConWikidata, esPerfilGbif, evaluarPublicacion, IndiceWikidata, LICENCIAS,
  opcionesExportacion, TERMINOS_MULTIMEDIA, TERMINOS_OCURRENCIA, TERMINOS_DC, validarParaExportar,
  type ConfiguracionMuseo, type DiccionarioWikidata, type ErrorCampo, type Registro,
} from '../schema/index.ts';
import { aCsv, columnasUsadas, type FilaCsv } from './csv.ts';
import { aQuickStatements } from './quickstatements.ts';

export interface OpcionesPaquete {
  /** Diccionario para rellenar QIDs de Wikidata sin conexión. */
  diccionario?: DiccionarioWikidata;
  /** Bytes de las imágenes por id de archivo, para incluirlas renombradas en el ZIP. */
  imagenes?: ReadonlyMap<string, Uint8Array>;
  /** Fecha de generación (para pruebas reproducibles). */
  ahora?: string;
}

export interface InformeRegistro {
  id: string;
  numeroCatalogo?: string;
  valido: boolean;
  errores: ErrorCampo[];
  destinos: { gbif: boolean; wikidata: boolean; commons: boolean; dublinCore: boolean };
  motivos: string[];
  advertencias: string[];
  enlazadosConDiccionario: { campo: string; valor: string; qid: string }[];
  sinEnlaceWikidata: { campo: string; valor: string }[];
  omitidasEnWikidata: { propiedad: string; motivo: string }[];
  imagenesCommons: number;
}

export interface InformeExportacion {
  generado: string;
  museo: string;
  totales: { registros: number; validos: number; gbif: number; wikidata: number; commons: number; dublinCore: number; imagenesCommons: number };
  registros: InformeRegistro[];
}

export interface PaqueteExportacion {
  archivos: Record<string, string | Uint8Array>;
  informe: InformeExportacion;
}

/** Nombre de archivo seguro para cualquier sistema operativo. */
const nombreSeguro = (s: string) => s.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, '_');

export function generarPaquete(
  datos: readonly unknown[],
  config: ConfiguracionMuseo,
  opciones: OpcionesPaquete = {},
): PaqueteExportacion {
  const ahora = opciones.ahora ?? new Date().toISOString();
  const opcExp = opcionesExportacion(config);
  const indice = opciones.diccionario ? new IndiceWikidata(opciones.diccionario) : undefined;

  const filasDwc: FilaCsv[] = [];
  const filasMultimedia: FilaCsv[] = [];
  const bloquesQS: string[] = [];
  const filasCommons: FilaCsv[] = [];
  const filasDcPiezas: FilaCsv[] = [];
  const filasDcImagenes: FilaCsv[] = [];
  const archivos: Record<string, string | Uint8Array> = {};
  const informes: InformeRegistro[] = [];

  for (const dato of datos) {
    const v = validarParaExportar(dato);
    const id = String((dato as { id?: unknown })?.id ?? '?');
    if (!v.ok) {
      informes.push({
        id,
        numeroCatalogo: (dato as { numeroCatalogo?: string })?.numeroCatalogo,
        valido: false,
        errores: v.errores,
        destinos: { gbif: false, wikidata: false, commons: false, dublinCore: false },
        motivos: ['El registro tiene errores o campos obligatorios sin completar.'],
        advertencias: [],
        enlazadosConDiccionario: [],
        sinEnlaceWikidata: [],
        omitidasEnWikidata: [],
        imagenesCommons: 0,
      });
      continue;
    }

    let r: Registro = v.datos;
    let enlazados: InformeRegistro['enlazadosConDiccionario'] = [];
    let sinEnlace: InformeRegistro['sinEnlaceWikidata'] = [];
    if (indice) ({ registro: r, enlazados, sinEnlace } = enlazarConWikidata(r, indice));

    const pub = evaluarPublicacion(r);
    const motivos = [...new Set(Object.values(pub.destinos).flatMap((d) => d.motivos))];
    const notas = [...new Set(Object.values(pub.destinos).flatMap((d) => d.notas))];
    const dublinCore = pub.bloqueos.length === 0;

    // --- GBIF ---
    if (pub.destinos.gbif.apto && esPerfilGbif(r)) {
      filasDwc.push(aFilaDarwinCore(r, opcExp));
      filasMultimedia.push(...aFilasMultimedia(r));
    }

    // --- Commons (va antes que Wikidata: P18 necesita el nombre del archivo) ---
    let imagenesCommons = 0;
    if (pub.destinos.commons.apto) {
      for (const a of r.archivos) {
        if (!a.licencia || !LICENCIAS[a.licencia.id].aptoPara.commons) continue;
        const pagina = aPaginaCommons(r, a);
        a.nombreCommons ??= pagina.nombreArchivo;
        filasCommons.push({
          registro: r.numeroCatalogo ?? r.id,
          archivo_original: a.nombreOriginal,
          nombre_commons: pagina.nombreArchivo,
          licencia: LICENCIAS[a.licencia.id].nombre,
          plantillas_licencia: pagina.licencias.join(' '),
          advertencias: pagina.advertencias.join(' | '),
          wikitexto: pagina.wikitexto,
        });
        archivos[`commons/paginas/${nombreSeguro(pagina.nombreArchivo)}.txt`] = pagina.wikitexto;
        const bytes = opciones.imagenes?.get(a.id);
        if (bytes) archivos[`imagenes/${nombreSeguro(pagina.nombreArchivo)}`] = bytes;
        imagenesCommons++;
      }
    }

    // --- Wikidata ---
    let omitidas: InformeRegistro['omitidasEnWikidata'] = [];
    if (pub.destinos.wikidata.apto) {
      const el = aElementoWikidata(r);
      const qs = aQuickStatements(el, r.enlaces.wikidataQid);
      omitidas = qs.omitidas;
      bloquesQS.push(qs.texto);
    }

    // --- Dublin Core ---
    if (dublinCore) {
      const dc = aDublinCore(r, opcExp);
      filasDcPiezas.push({ registro: r.numeroCatalogo ?? r.id, ...aFilaDublinCoreCsv(dc) });
      archivos[`dublin-core/oai_dc/${nombreSeguro(r.numeroCatalogo ?? r.id)}.xml`] = aXmlOaiDc(dc) + '\n';
      for (const a of r.archivos) {
        if (!a.licencia || a.licencia.id === 'restringido') continue;
        filasDcImagenes.push({ registro: r.numeroCatalogo ?? r.id, ...aFilaDublinCoreCsv(aDublinCoreArchivo(r, a, opcExp)) });
      }
    }

    informes.push({
      id: r.id,
      ...(r.numeroCatalogo ? { numeroCatalogo: r.numeroCatalogo } : {}),
      valido: true,
      errores: [],
      destinos: {
        gbif: pub.destinos.gbif.apto,
        wikidata: pub.destinos.wikidata.apto,
        commons: pub.destinos.commons.apto,
        dublinCore,
      },
      motivos,
      advertencias: [...v.advertencias, ...notas],
      enlazadosConDiccionario: enlazados,
      sinEnlaceWikidata: sinEnlace,
      omitidasEnWikidata: omitidas,
      imagenesCommons,
    });
  }

  // --- Escribir archivos ---
  if (filasDwc.length) {
    const orden = TERMINOS_OCURRENCIA.map(([t]) => t as string);
    archivos['darwin-core/occurrence.csv'] = aCsv(columnasUsadas(orden, filasDwc), filasDwc);
    if (filasMultimedia.length) {
      const ordenM = ['coreid', ...TERMINOS_MULTIMEDIA.map(([t]) => t as string)];
      archivos['darwin-core/multimedia.csv'] = aCsv(columnasUsadas(ordenM, filasMultimedia), filasMultimedia);
    }
  }
  if (bloquesQS.length) archivos['wikidata/quickstatements.txt'] = bloquesQS.join('\n') + '\n';
  if (filasCommons.length) {
    archivos['commons/commons.csv'] = aCsv(
      ['registro', 'archivo_original', 'nombre_commons', 'licencia', 'plantillas_licencia', 'advertencias', 'wikitexto'],
      filasCommons,
    );
  }
  if (filasDcPiezas.length) {
    const ordenDc = ['registro', ...Object.keys(TERMINOS_DC).map((t) => `dcterms:${t}`)];
    archivos['dublin-core/piezas.csv'] = aCsv(columnasUsadas(ordenDc, filasDcPiezas), filasDcPiezas);
    if (filasDcImagenes.length) archivos['dublin-core/imagenes.csv'] = aCsv(columnasUsadas(ordenDc, filasDcImagenes), filasDcImagenes);
  }

  const informe: InformeExportacion = {
    generado: ahora,
    museo: `${config.institucion.nombre} (${config.institucion.codigo})`,
    totales: {
      registros: informes.length,
      validos: informes.filter((i) => i.valido).length,
      gbif: informes.filter((i) => i.destinos.gbif).length,
      wikidata: informes.filter((i) => i.destinos.wikidata).length,
      commons: informes.filter((i) => i.destinos.commons).length,
      dublinCore: informes.filter((i) => i.destinos.dublinCore).length,
      imagenesCommons: filasCommons.length,
    },
    registros: informes,
  };
  archivos['informe.json'] = JSON.stringify(informe, null, 2) + '\n';
  archivos['LEEME.txt'] = leeme(informe, Object.keys(archivos));
  return { archivos, informe };
}

function leeme(inf: InformeExportacion, rutas: string[]): string {
  const t = inf.totales;
  const hay = (p: string) => rutas.some((r) => r.startsWith(p));
  const excluidos = inf.registros.filter((r) => !r.valido || r.motivos.length);
  const l: string[] = [
    'PAQUETE DE EXPORTACIÓN',
    `Museo: ${inf.museo}`,
    `Generado: ${inf.generado}`,
    '',
    `Registros revisados: ${t.registros} (válidos: ${t.validos})`,
    `  - GBIF (Darwin Core): ${t.gbif}`,
    `  - Wikidata: ${t.wikidata}`,
    `  - Wikimedia Commons: ${t.commons} piezas, ${t.imagenesCommons} imágenes`,
    `  - Catálogos (Dublin Core): ${t.dublinCore}`,
    '',
    'QUÉ HACER CON CADA ARCHIVO',
    'IMPORTANTE: No subas el archivo .zip cerrado a ninguna página. Descomprímelo primero y usa la carpeta del destino que necesites.',
    '',
  ];
  if (hay('darwin-core/')) {
    l.push(
      'darwin-core/occurrence.csv y multimedia.csv  →  GBIF',
      '  1. Compruébalos en el validador de datos de GBIF: https://www.gbif.org/tools/data-validator',
      '  2. Para publicarlos, entrégalos a una institución con IPT registrada en GBIF.',
      '  Nota: en multimedia.csv el identificador de cada imagen debería ser su dirección web',
      '  (por ejemplo, la de Commons). Sube primero las fotos a Commons y vuelve a exportar.',
      '',
    );
  }
  if (hay('commons/')) {
    l.push(
      'commons/  →  Wikimedia Commons',
      '  - Pocas imágenes: súbelas con el asistente de subida (https://commons.wikimedia.org/wiki/Special:UploadWizard)',
      '    y copia el texto de commons/paginas/<nombre>.txt en la descripción.',
      '  - Muchas imágenes: usa commons.csv con OpenRefine 3.7 o superior (columna "wikitexto").',
      '  - Usa exactamente el nombre de la columna "nombre_commons" para que Wikidata encuentre la foto.',
      '',
    );
  }
  if (hay('wikidata/')) {
    l.push(
      'wikidata/quickstatements.txt  →  Wikidata',
      '  1. Sube PRIMERO las fotos a Commons: las líneas P18 (imagen) fallan si la foto aún no existe allí.',
      '  2. Revisa que la pieza no exista ya en Wikidata, para no crear duplicados.',
      '  3. Practica en https://test.wikidata.org si quieres (ojo: allí los códigos Q son distintos y las líneas con Q fallarán).',
      '  4. En Wikidata, pega el texto en QuickStatements (requiere una cuenta autoconfirmada).',
      '  Las declaraciones sin código Q se omitieron: ver "omitidasEnWikidata" en informe.json.',
      '',
    );
  }
  if (hay('dublin-core/')) {
    l.push(
      'dublin-core/  →  catálogos en línea y repositorios',
      '  - piezas.csv e imagenes.csv: importación CSV de Omeka S o Tainacan (valores múltiples separados por "||").',
      '  - oai_dc/*.xml: repositorios compatibles con OAI-PMH (DSpace y otros).',
      '',
    );
  }
  if (excluidos.length) {
    l.push('REGISTROS CON LIMITACIONES (detalle en informe.json)', '');
    for (const r of excluidos) {
      l.push(`  ${r.numeroCatalogo ?? r.id}:`);
      for (const e of r.errores) l.push(`    - ${e.campo}: ${e.mensaje}`);
      for (const m of r.motivos) l.push(`    - ${m}`);
    }
    l.push('');
  }
  l.push('Los datos (no las imágenes) enviados a Wikidata quedan bajo CC0. Cada imagen conserva su propia licencia.');
  return l.join('\n') + '\n';
}
