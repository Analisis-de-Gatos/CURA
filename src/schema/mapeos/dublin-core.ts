/**
 * Mapeo registro → Dublin Core (DCMI Metadata Terms).
 *
 * Darwin Core describe OCURRENCIAS biológicas para GBIF. Dublin Core es el estándar
 * genérico de descripción que entienden bibliotecas, archivos y repositorios
 * (Omeka S, Tainacan, DSpace, Europeana, cosechadores OAI-PMH). Por eso se aplica
 * a TODOS los perfiles: es el "mínimo común" de cualquier pieza, y el estándar de
 * exportación de los perfiles geológico y cultural, que no tienen Darwin Core.
 *
 * Se generan dos tipos de descripción, siguiendo el principio 1:1 de Dublin Core
 * (una descripción por recurso):
 *  - la PIEZA física (dcterms:type = PhysicalObject)
 *  - cada ARCHIVO de imagen (dcterms:type = StillImage), relacionado con la pieza
 *
 * Términos: https://www.dublincore.org/specifications/dublin-core/dcmi-terms/
 */
import { ETIQUETAS_PERFIL, ETIQUETAS_ROL_ARCHIVO } from '../comun/vocabularios.ts';
import type { Dimension } from '../comun/primitivos.ts';
import { LICENCIAS, type LicenciaId } from '../derechos/licencias.ts';
import type { Archivo } from '../nucleo/archivo.ts';
import type { Registro } from '../perfiles/registro-perfiles.ts';
import { generarOccurrenceID } from './darwin-core.ts';

const DCTERMS = 'http://purl.org/dc/terms/';
const DCMITYPE = 'http://purl.org/dc/dcmitype/';

/**
 * Términos usados, cada uno con el elemento simple (dc:) al que se reduce para
 * OAI-DC. Los 15 elementos clásicos más los refinamientos que necesitan los museos.
 */
export const TERMINOS_DC = {
  title: 'title',
  alternative: 'title',
  creator: 'creator',
  contributor: 'contributor',
  publisher: 'publisher',
  subject: 'subject',
  description: 'description',
  abstract: 'description',
  type: 'type',
  format: 'format',
  medium: 'format',
  extent: 'format',
  identifier: 'identifier',
  source: 'source',
  language: 'language',
  relation: 'relation',
  isPartOf: 'relation',
  hasFormat: 'relation',
  isFormatOf: 'relation',
  coverage: 'coverage',
  spatial: 'coverage',
  temporal: 'coverage',
  date: 'date',
  created: 'date',
  dateAccepted: 'date',
  rights: 'rights',
  license: 'rights',
  rightsHolder: 'rights',
  accessRights: 'rights',
  provenance: null, // sin equivalente en dc: simple; solo en dcterms
  bibliographicCitation: 'identifier',
} as const;

export type TerminoDC = keyof typeof TERMINOS_DC;
/** Dublin Core es repetible: cada término lleva una lista de valores. */
export type DescripcionDC = Partial<Record<TerminoDC, string[]>>;

export const uriTerminoDC = (t: TerminoDC) => DCTERMS + t;

export interface OpcionesDC {
  /** URL base pública donde se consultará la pieza (para dcterms:identifier). */
  urlBase?: string;
  /** Licencia de los METADATOS. Por defecto CC0, como en Wikidata. */
  licenciaMetadatos?: LicenciaId;
  idioma?: string;
}

function agregar(dc: DescripcionDC, termino: TerminoDC, ...valores: (string | number | undefined | null)[]) {
  for (const v of valores) {
    if (v === undefined || v === null) continue;
    const texto = String(v).trim();
    if (!texto) continue;
    const lista = (dc[termino] ??= []);
    if (!lista.includes(texto)) lista.push(texto);
  }
}

const textoDimension = (d: Dimension) => `${d.tipo}: ${d.valor} ${d.unidad}`;

const FORMA_INGRESO: Record<string, string> = {
  colecta: 'colecta de campo',
  donacion: 'donación',
  compra: 'compra',
  intercambio: 'intercambio',
  transferencia: 'transferencia',
  legado: 'legado',
  desconocida: 'forma de ingreso desconocida',
};

/** Descripción Dublin Core de la PIEZA física. */
export function aDublinCore(r: Registro, opciones: OpcionesDC = {}): DescripcionDC {
  const dc: DescripcionDC = {};
  const sensible = r.sensibilidad.especieAmenazada;
  const inst = r.institucion?.nombre;

  agregar(dc, 'type', 'PhysicalObject', ETIQUETAS_PERFIL[r.perfil]);
  agregar(dc, 'language', opciones.idioma ?? 'es');
  agregar(dc, 'publisher', inst);
  agregar(dc, 'rightsHolder', inst);
  agregar(dc, 'isPartOf', r.coleccion?.nombre);

  // Identificadores: número de catálogo, URIs persistentes, enlaces externos
  agregar(dc, 'identifier', r.numeroCatalogo, ...r.otrosNumeros.map((n) => `${n.tipo}: ${n.numero}`));
  if (opciones.urlBase) agregar(dc, 'identifier', `${opciones.urlBase.replace(/\/$/, '')}/${r.id}`);
  if (r.enlaces.wikidataQid) agregar(dc, 'identifier', `https://www.wikidata.org/entity/${r.enlaces.wikidataQid}`);
  if (r.enlaces.gbifOccurrenceKey) agregar(dc, 'relation', `https://www.gbif.org/occurrence/${r.enlaces.gbifOccurrenceKey}`);
  agregar(dc, 'relation', ...r.enlaces.otros);
  if (r.institucion?.codigo && r.numeroCatalogo) {
    agregar(dc, 'bibliographicCitation', `${inst ?? r.institucion.codigo} (${r.institucion.codigo}) ${r.numeroCatalogo}`);
  }

  // Procedencia (historia de la pieza) y fuente de los datos
  if (r.ingreso) {
    const partes = [FORMA_INGRESO[r.ingreso.forma] ?? r.ingreso.forma];
    // El nombre de un donante o vendedor particular solo se publica con su permiso.
    if (r.ingreso.procedenteDe && r.ingreso.publicarProcedente) partes.push(`de ${r.ingreso.procedenteDe.nombre}`);
    if (r.ingreso.fecha ?? r.ingreso.fechaVerbatim) partes.push(`(${r.ingreso.fecha ?? r.ingreso.fechaVerbatim})`);
    agregar(dc, 'provenance', `Ingreso al museo: ${partes.join(' ')}.`);
    agregar(dc, 'dateAccepted', r.ingreso.fecha);
  }
  if (r.procedencia?.referenciaFuente) agregar(dc, 'source', r.procedencia.referenciaFuente);

  switch (r.perfil) {
    case 'biologico':
    case 'paleontologico': {
      const d = r.dwc;
      agregar(dc, 'title', d.scientificName ?? d.verbatimIdentification);
      agregar(dc, 'alternative', d.vernacularName);
      agregar(dc, 'identifier', generarOccurrenceID(r));
      // La taxonomía funciona como materia (subject) para buscadores de biblioteca
      agregar(dc, 'subject', d.kingdom, d.phylum, d.class, d.order, d.family, d.genus);
      agregar(dc, 'contributor', ...d.recordedBy.map((p) => `${p.nombre} (recolector)`));
      agregar(dc, 'contributor', ...d.identifiedBy.map((p) => `${p.nombre} (identificador)`));
      agregar(dc, 'date', d.eventDate ?? d.verbatimEventDate);
      agregar(dc, 'medium', d.preparations);
      agregar(dc, 'description', d.occurrenceRemarks, d.habitat ? `Hábitat: ${d.habitat}` : undefined);
      if (d.typeStatus) agregar(dc, 'description', `Material tipo: ${d.typeStatus}`);
      agregar(dc, 'spatial', d.country, d.stateProvince);
      if (!sensible) {
        agregar(dc, 'spatial', d.locality ?? d.verbatimLocality);
        if (d.decimalLatitude !== undefined && d.decimalLongitude !== undefined) {
          // Codificación DCMI Point
          agregar(dc, 'spatial', `east=${d.decimalLongitude}; north=${d.decimalLatitude}; projection=WGS84`);
        }
      }
      if (r.perfil === 'paleontologico') {
        const g = r.dwc;
        agregar(dc, 'temporal', g.earliestEpochOrLowestSeries, g.earliestPeriodOrLowestSystem, g.earliestEraOrLowestErathem);
        if (g.formation) agregar(dc, 'spatial', `Formación ${g.formation}`);
      }
      break;
    }
    case 'geologico': {
      const m = r.muestra;
      const d = r.dwc;
      agregar(dc, 'title', [m.nombre, m.variedad && `(${m.variedad})`].filter(Boolean).join(' '));
      agregar(dc, 'subject', m.tipo, m.nombre, m.formulaQuimica);
      agregar(dc, 'description', m.descripcion);
      agregar(dc, 'extent', ...m.dimensiones.map(textoDimension));
      agregar(dc, 'contributor', ...d.recordedBy.map((p) => `${p.nombre} (recolector)`));
      agregar(dc, 'date', d.eventDate ?? d.verbatimEventDate);
      agregar(dc, 'spatial', d.country, d.stateProvince, d.locality ?? d.verbatimLocality);
      agregar(dc, 'temporal', d.earliestPeriodOrLowestSystem, d.earliestEraOrLowestErathem);
      if (m.mindatId) agregar(dc, 'relation', `https://www.mindat.org/min-${m.mindatId}.html`);
      break;
    }
    case 'cultural': {
      // El bloque `dc` ya usa los términos Dublin Core: el mapeo es casi directo.
      const o = r.dc;
      agregar(dc, 'title', o.title ?? o.type);
      if (o.title) agregar(dc, 'alternative', o.type);
      agregar(dc, 'type', o.type);
      agregar(dc, 'description', o.description, o.estadoConservacion && `Estado de conservación: ${o.estadoConservacion}`);
      agregar(dc, 'creator', ...o.creator.map((c) => (c.rol ? `${c.nombre} (${c.rol})` : c.nombre)));
      agregar(dc, 'created', o.created ?? o.fechaVerbatim);
      agregar(dc, 'spatial', o.spatial?.nombre);
      agregar(dc, 'medium', ...o.medium.map((m) => m.nombre), ...o.tecnicas);
      agregar(dc, 'extent', ...o.extent.map(textoDimension));
      agregar(dc, 'subject', ...o.subject);
      for (const i of o.inscripciones) {
        agregar(dc, 'description', `Inscripción${i.ubicacion ? ` (${i.ubicacion})` : ''}: «${i.texto}»`);
      }
      break;
    }
  }

  // Imágenes de la pieza
  for (const a of r.archivos) {
    if (a.urlCommons) agregar(dc, 'hasFormat', a.urlCommons);
  }

  const licMeta = LICENCIAS[opciones.licenciaMetadatos ?? 'cc0-1.0'];
  agregar(dc, 'license', licMeta.url);
  agregar(dc, 'rights', `Metadatos: ${licMeta.nombre}. Cada imagen tiene su propia licencia.`);
  if (sensible) agregar(dc, 'accessRights', 'Ubicación exacta retenida por tratarse de una especie sensible; disponible a solicitud.');
  return dc;
}

/** Descripción Dublin Core de un ARCHIVO de imagen (con SU licencia). */
export function aDublinCoreArchivo(r: Registro, a: Archivo, opciones: OpcionesDC = {}): DescripcionDC {
  const dc: DescripcionDC = {};
  const titulo = aDublinCore(r, opciones).title?.[0] ?? 'Pieza';
  agregar(dc, 'type', 'StillImage');
  agregar(dc, 'title', `${titulo} — ${ETIQUETAS_ROL_ARCHIVO[a.rol]}`);
  agregar(dc, 'description', a.descripcion);
  agregar(dc, 'identifier', a.urlCommons ?? a.nombreCommons ?? a.nombreOriginal);
  agregar(dc, 'format', a.mime);
  if (a.ancho && a.alto) agregar(dc, 'extent', `${a.ancho} × ${a.alto} px`);
  agregar(dc, 'created', a.fechaCaptura);
  agregar(dc, 'creator', a.derechos?.autorToma?.nombre);
  agregar(dc, 'isFormatOf', r.numeroCatalogo ? `${r.institucion?.codigo ?? ''} ${r.numeroCatalogo}`.trim() : r.id);
  agregar(dc, 'language', opciones.idioma ?? 'es');
  agregar(dc, 'publisher', r.institucion?.nombre);
  if (a.licencia) {
    const lic = LICENCIAS[a.licencia.id];
    agregar(dc, 'license', lic.url);
    agregar(dc, 'rights', a.licencia.atribucion ?? lic.nombre);
    agregar(dc, 'rightsHolder', a.licencia.titularDerechos);
    if (a.licencia.id === 'restringido') agregar(dc, 'accessRights', 'Uso restringido: no publicar.');
  } else {
    agregar(dc, 'accessRights', 'Licencia sin confirmar: no publicar.');
  }
  return dc;
}

// ---------------------------------------------------------------------------
// Serializaciones
// ---------------------------------------------------------------------------

/** Reduce a Dublin Core simple (15 elementos dc:), el formato mínimo de OAI-PMH. */
export function aDublinCoreSimple(dc: DescripcionDC): Partial<Record<string, string[]>> {
  const simple: Record<string, string[]> = {};
  for (const [termino, valores] of Object.entries(dc) as [TerminoDC, string[]][]) {
    const elemento: string | null = TERMINOS_DC[termino];
    if (elemento === null) continue;
    let vals = valores;
    if (termino === 'type') vals = valores.map((v) => (v === 'PhysicalObject' || v === 'StillImage' ? DCMITYPE + v : v));
    (simple[elemento] ??= []).push(...vals.filter((v) => !(simple[elemento] ?? []).includes(v)));
  }
  return simple;
}

const escaparXml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** XML oai_dc (lo que piden OAI-PMH, DSpace y muchos repositorios de bibliotecas). */
export function aXmlOaiDc(dc: DescripcionDC): string {
  const simple = aDublinCoreSimple(dc);
  const lineas = [
    '<oai_dc:dc xmlns:oai_dc="http://www.openarchives.org/OAI/2.0/oai_dc/"',
    '  xmlns:dc="http://purl.org/dc/elements/1.1/"',
    '  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"',
    '  xsi:schemaLocation="http://www.openarchives.org/OAI/2.0/oai_dc/ http://www.openarchives.org/OAI/2.0/oai_dc.xsd">',
  ];
  for (const [elemento, valores] of Object.entries(simple)) {
    for (const v of valores ?? []) lineas.push(`  <dc:${elemento}>${escaparXml(v)}</dc:${elemento}>`);
  }
  lineas.push('</oai_dc:dc>');
  return lineas.join('\n');
}

/**
 * Fila plana para CSV (importadores de Omeka S y Tainacan). Columnas "dcterms:<término>";
 * los valores repetidos se unen con el separador (Tainacan usa "||" por defecto).
 */
export function aFilaDublinCoreCsv(dc: DescripcionDC, separador = '||'): Record<string, string> {
  const fila: Record<string, string> = {};
  for (const [termino, valores] of Object.entries(dc)) {
    if (valores?.length) fila[`dcterms:${termino}`] = valores.join(separador);
  }
  return fila;
}
