/**
 * Mapeo registro → filas Darwin Core para el archivo de ocurrencias (core) y la
 * extensión Simple Multimedia de GBIF. La escritura del CSV/ZIP la hace src/export/.
 * Solo aplica a perfiles con destino GBIF (biológico y paleontológico).
 */
import { LICENCIAS, type LicenciaId } from '../derechos/licencias.ts';
import type { Registro } from '../perfiles/registro-perfiles.ts';
import type { RegistroBiologico } from '../perfiles/biologico.ts';
import type { RegistroPaleontologico } from '../perfiles/paleontologico.ts';

const DWC = 'http://rs.tdwg.org/dwc/terms/';
const DCTERMS = 'http://purl.org/dc/terms/';

/** Columnas del core de ocurrencias, en orden, con su URI (para meta.xml del DwC-A). */
export const TERMINOS_OCURRENCIA = [
  ['occurrenceID', DWC], ['basisOfRecord', DWC], ['institutionCode', DWC], ['collectionCode', DWC],
  ['catalogNumber', DWC], ['otherCatalogNumbers', DWC],
  ['recordedBy', DWC], ['recordNumber', DWC], ['fieldNumber', DWC],
  ['eventDate', DWC], ['verbatimEventDate', DWC], ['habitat', DWC], ['eventRemarks', DWC],
  ['country', DWC], ['countryCode', DWC], ['stateProvince', DWC], ['county', DWC], ['municipality', DWC],
  ['locality', DWC], ['verbatimLocality', DWC],
  ['decimalLatitude', DWC], ['decimalLongitude', DWC], ['geodeticDatum', DWC],
  ['coordinateUncertaintyInMeters', DWC], ['verbatimCoordinates', DWC], ['georeferenceRemarks', DWC],
  ['minimumElevationInMeters', DWC], ['maximumElevationInMeters', DWC],
  ['scientificName', DWC], ['scientificNameAuthorship', DWC], ['kingdom', DWC], ['phylum', DWC],
  ['class', DWC], ['order', DWC], ['family', DWC], ['genus', DWC], ['specificEpithet', DWC],
  ['infraspecificEpithet', DWC], ['taxonRank', DWC], ['vernacularName', DWC],
  ['identifiedBy', DWC], ['dateIdentified', DWC], ['identificationQualifier', DWC],
  ['verbatimIdentification', DWC], ['identificationRemarks', DWC], ['typeStatus', DWC],
  ['preparations', DWC], ['sex', DWC], ['lifeStage', DWC], ['individualCount', DWC],
  ['disposition', DWC], ['occurrenceRemarks', DWC],
  ['earliestEonOrLowestEonothem', DWC], ['latestEonOrHighestEonothem', DWC],
  ['earliestEraOrLowestErathem', DWC], ['latestEraOrHighestErathem', DWC],
  ['earliestPeriodOrLowestSystem', DWC], ['latestPeriodOrHighestSystem', DWC],
  ['earliestEpochOrLowestSeries', DWC], ['latestEpochOrHighestSeries', DWC],
  ['earliestAgeOrLowestStage', DWC], ['latestAgeOrHighestStage', DWC],
  ['lowestBiostratigraphicZone', DWC], ['highestBiostratigraphicZone', DWC],
  ['lithostratigraphicTerms', DWC], ['group', DWC], ['formation', DWC], ['member', DWC], ['bed', DWC],
  ['informationWithheld', DWC], ['dataGeneralizations', DWC],
  ['license', DCTERMS], ['rightsHolder', DCTERMS], ['modified', DCTERMS],
] as const;

export type TerminoOcurrencia = (typeof TERMINOS_OCURRENCIA)[number][0];
export type FilaDarwinCore = Partial<Record<TerminoOcurrencia, string>>;

export const uriTermino = (t: TerminoOcurrencia): string =>
  TERMINOS_OCURRENCIA.find(([n]) => n === t)![1] + t;

/** Extensión GBIF Simple Multimedia (http://rs.gbif.org/terms/1.0/Multimedia). */
export const TERMINOS_MULTIMEDIA = [
  ['type', DCTERMS], ['format', DCTERMS], ['identifier', DCTERMS], ['title', DCTERMS],
  ['description', DCTERMS], ['created', DCTERMS], ['creator', DCTERMS], ['license', DCTERMS],
  ['rightsHolder', DCTERMS],
] as const;
export type FilaMultimedia = { coreid: string } & Partial<Record<(typeof TERMINOS_MULTIMEDIA)[number][0], string>>;

type RegistroDwc = RegistroBiologico | RegistroPaleontologico;

export function esPerfilGbif(r: Registro): r is RegistroDwc {
  return r.perfil === 'biologico' || r.perfil === 'paleontologico';
}

/**
 * Identificador global estable. Si no viene en la ficha, se construye con el
 * "triplete Darwin Core": urn:catalog:<institución>:<colección>:<número>.
 */
export function generarOccurrenceID(r: RegistroDwc): string {
  if (r.dwc.occurrenceID) return r.dwc.occurrenceID;
  const partes = [r.institucion?.codigo ?? 'SIN-INSTITUCION', r.coleccion?.codigo ?? '', r.numeroCatalogo ?? r.id];
  return `urn:catalog:${partes.map((p) => p.replace(/\s+/g, '')).join(':')}`;
}

const redondear = (v: number, paso: number) => Number((Math.round(v / paso) * paso).toFixed(4));
const unirPersonas = (lista: { nombre: string }[]) => lista.map((p) => p.nombre).join(' | ');

export interface OpcionesDwc {
  /** Licencia del conjunto de datos (debe ser CC0, CC BY o CC BY-NC para GBIF). */
  licenciaDatos?: LicenciaId;
}

export function aFilaDarwinCore(r: RegistroDwc, opciones: OpcionesDwc = {}): FilaDarwinCore {
  const d = r.dwc;
  const fila: Record<string, unknown> = { ...d };
  // Campos que no son términos DwC
  delete fila.localidadWikidataQid;
  delete fila.taxonWikidataQid;

  Object.assign(fila, {
    occurrenceID: generarOccurrenceID(r),
    institutionCode: r.institucion?.codigo,
    collectionCode: r.coleccion?.codigo,
    catalogNumber: r.numeroCatalogo,
    otherCatalogNumbers: r.otrosNumeros.map((n) => `${n.tipo}: ${n.numero}`).join(' | '),
    recordedBy: unirPersonas(d.recordedBy),
    identifiedBy: unirPersonas(d.identifiedBy),
    geodeticDatum: d.geodeticDatum ?? (d.decimalLatitude !== undefined ? 'WGS84' : undefined),
    license: LICENCIAS[opciones.licenciaDatos ?? 'cc0-1.0'].url,
    rightsHolder: r.institucion?.nombre,
    modified: r.modificado,
  });

  // Datos sensibles: generalizar ubicación (buenas prácticas GBIF).
  if (r.sensibilidad.especieAmenazada) {
    const paso = r.sensibilidad.generalizarCoordenadasA ?? 0.1;
    if (d.decimalLatitude !== undefined && d.decimalLongitude !== undefined) {
      fila.decimalLatitude = redondear(d.decimalLatitude, paso);
      fila.decimalLongitude = redondear(d.decimalLongitude, paso);
      fila.coordinateUncertaintyInMeters = Math.max(d.coordinateUncertaintyInMeters ?? 0, Math.round(paso * 111_320));
    }
    delete fila.locality;
    delete fila.verbatimLocality;
    delete fila.verbatimCoordinates;
    delete fila.georeferenceRemarks;
    fila.dataGeneralizations = `Coordenadas redondeadas a ${paso}°; localidad omitida por tratarse de una especie sensible.`;
    fila.informationWithheld = 'Localidad exacta disponible a solicitud a la institución.';
  }

  const salida: FilaDarwinCore = {};
  for (const [termino] of TERMINOS_OCURRENCIA) {
    const v = fila[termino];
    if (v === undefined || v === null || v === '') continue;
    salida[termino] = String(v);
  }
  return salida;
}

/** Filas de la extensión multimedia: solo imágenes con licencia apta para GBIF. */
export function aFilasMultimedia(r: RegistroDwc): FilaMultimedia[] {
  const coreid = generarOccurrenceID(r);
  return r.archivos
    .filter((a) => a.licencia && LICENCIAS[a.licencia.id].aptoPara.gbif)
    .map((a) => {
      const fila: FilaMultimedia = {
        coreid,
        type: 'StillImage',
        format: a.mime,
        identifier: a.urlCommons ?? a.nombreCommons ?? a.nombreOriginal,
        title: a.nombreCommons ?? a.nombreOriginal,
      };
      if (a.descripcion) fila.description = a.descripcion;
      if (a.fechaCaptura) fila.created = a.fechaCaptura;
      const autor = a.derechos?.autorToma?.nombre;
      if (autor) fila.creator = autor;
      const url = LICENCIAS[a.licencia!.id].url;
      if (url) fila.license = url;
      if (a.licencia?.titularDerechos) fila.rightsHolder = a.licencia.titularDerechos;
      return fila;
    });
}
