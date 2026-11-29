/**
 * Bloques Darwin Core compartidos por los perfiles de historia natural.
 * Las claves usan EXACTAMENTE el nombre del término DwC (https://dwc.tdwg.org/terms/)
 * para que el mapeo a GBIF sea directo. Excepciones documentadas:
 *  - recordedBy / identifiedBy son listas de personas (se exportan unidas con " | ").
 *  - Los campos *WikidataQid son enlaces propios para Wikidata, no términos DwC.
 */
import { z } from 'zod';
import {
  agente, codigoPais, fechaIso, latitud, longitud, qid, rangoDeFecha,
} from '../comun/primitivos.ts';
import { reino, sexo, taxonRank } from '../comun/vocabularios.ts';

const opc = () => z.string().trim().min(1).optional();

/** dcterms:Location */
export const ubicacionDwc = {
  country: opc().meta({ title: 'País' }),
  countryCode: codigoPais.optional().meta({ title: 'Código de país', description: 'Dos letras: VE, CO, BR…' }),
  stateProvince: opc().meta({ title: 'Estado' }),
  county: opc().meta({ title: 'Municipio' }),
  municipality: opc().meta({ title: 'Parroquia o localidad administrativa' }),
  locality: opc().meta({ title: 'Localidad', description: 'Descripción normalizada del lugar.' }),
  verbatimLocality: opc().meta({ title: 'Localidad (texto original)', description: 'Tal como aparece en la ficha.' }),
  decimalLatitude: latitud.optional().meta({ title: 'Latitud (decimal)' }),
  decimalLongitude: longitud.optional().meta({ title: 'Longitud (decimal)' }),
  geodeticDatum: opc().meta({ title: 'Datum', description: 'Normalmente WGS84 (coordenadas de GPS o Google Maps).' }),
  coordinateUncertaintyInMeters: z.number().positive().optional().meta({ title: 'Incertidumbre (metros)' }),
  verbatimCoordinates: opc().meta({ title: 'Coordenadas (texto original)' }),
  georeferenceRemarks: opc().meta({ title: 'Notas de georreferenciación' }),
  minimumElevationInMeters: z.number().optional().meta({ title: 'Altitud mínima (m)' }),
  maximumElevationInMeters: z.number().optional().meta({ title: 'Altitud máxima (m)' }),
  localidadWikidataQid: qid.optional().meta({ title: 'Lugar en Wikidata' }),
};

/** dwc:Event + quién recolectó */
export const eventoDwc = {
  eventDate: fechaIso.optional().meta({ title: 'Fecha de colecta', description: 'AAAA-MM-DD, AAAA-MM, AAAA o intervalo.' }),
  verbatimEventDate: opc().meta({ title: 'Fecha de colecta (texto original)' }),
  recordedBy: z.array(agente).default([]).meta({ title: 'Recolectores' }),
  recordNumber: opc().meta({ title: 'Número de colector' }),
  fieldNumber: opc().meta({ title: 'Número de campo' }),
  habitat: opc().meta({ title: 'Hábitat' }),
  eventRemarks: opc().meta({ title: 'Notas de la colecta' }),
};

/** dwc:Taxon + dwc:Identification */
export const taxonDwc = {
  scientificName: opc().meta({
    title: 'Nombre científico',
    description: 'El nombre más preciso posible; si solo se sabe la familia, escriba la familia.',
  }),
  scientificNameAuthorship: opc().meta({ title: 'Autor del nombre' }),
  kingdom: reino.optional().meta({ title: 'Reino' }),
  phylum: opc().meta({ title: 'Filo' }),
  class: opc().meta({ title: 'Clase' }),
  order: opc().meta({ title: 'Orden' }),
  family: opc().meta({ title: 'Familia' }),
  genus: opc().meta({ title: 'Género' }),
  specificEpithet: opc().meta({ title: 'Epíteto específico' }),
  infraspecificEpithet: opc().meta({ title: 'Epíteto infraespecífico' }),
  taxonRank: taxonRank.optional().meta({ title: 'Nivel del nombre científico' }),
  vernacularName: opc().meta({ title: 'Nombre común' }),
  identifiedBy: z.array(agente).default([]).meta({ title: 'Identificado por' }),
  dateIdentified: fechaIso.optional().meta({ title: 'Fecha de identificación' }),
  identificationQualifier: opc().meta({ title: 'Calificador', description: 'cf., aff., sp.' }),
  verbatimIdentification: opc().meta({ title: 'Identificación (texto original)' }),
  identificationRemarks: opc().meta({ title: 'Notas de identificación' }),
  typeStatus: opc().meta({ title: 'Estatus de tipo', description: 'holotype, paratype…; vacío si no es material tipo.' }),
  taxonWikidataQid: qid.optional().meta({ title: 'Taxón en Wikidata' }),
};

/** dwc:Occurrence (aplicable a especímenes) */
export const ocurrenciaDwc = {
  occurrenceID: opc().meta({
    title: 'Identificador global (occurrenceID)',
    description: 'Si se deja vacío se genera como urn:catalog:institución:colección:número.',
  }),
  preparations: opc().meta({ title: 'Preparación', description: 'Piel, esqueleto, alcohol 70 %, pliego de herbario…' }),
  sex: sexo.optional().meta({ title: 'Sexo' }),
  lifeStage: opc().meta({ title: 'Etapa de vida' }),
  individualCount: z.int().nonnegative().optional().meta({ title: 'Número de individuos' }),
  disposition: opc().meta({ title: 'Situación', description: 'in collection, missing, on loan…' }),
  occurrenceRemarks: opc().meta({ title: 'Observaciones' }),
};

/** dwc:GeologicalContext (fósiles, rocas y minerales) */
export const contextoGeologicoDwc = {
  earliestEonOrLowestEonothem: opc().meta({ title: 'Eón (más antiguo)' }),
  latestEonOrHighestEonothem: opc().meta({ title: 'Eón (más reciente)' }),
  earliestEraOrLowestErathem: opc().meta({ title: 'Era (más antigua)' }),
  latestEraOrHighestErathem: opc().meta({ title: 'Era (más reciente)' }),
  earliestPeriodOrLowestSystem: opc().meta({ title: 'Periodo (más antiguo)' }),
  latestPeriodOrHighestSystem: opc().meta({ title: 'Periodo (más reciente)' }),
  earliestEpochOrLowestSeries: opc().meta({ title: 'Época (más antigua)' }),
  latestEpochOrHighestSeries: opc().meta({ title: 'Época (más reciente)' }),
  earliestAgeOrLowestStage: opc().meta({ title: 'Edad (más antigua)' }),
  latestAgeOrHighestStage: opc().meta({ title: 'Edad (más reciente)' }),
  lowestBiostratigraphicZone: opc().meta({ title: 'Zona bioestratigráfica inferior' }),
  highestBiostratigraphicZone: opc().meta({ title: 'Zona bioestratigráfica superior' }),
  lithostratigraphicTerms: opc().meta({ title: 'Términos litoestratigráficos' }),
  group: opc().meta({ title: 'Grupo' }),
  formation: opc().meta({ title: 'Formación' }),
  member: opc().meta({ title: 'Miembro' }),
  bed: opc().meta({ title: 'Capa' }),
};

// ---------------------------------------------------------------------------
// Reglas de coherencia (se aplican también al borrador: avisan de errores reales)
// ---------------------------------------------------------------------------

interface DatosCoherencia {
  decimalLatitude?: number | undefined;
  decimalLongitude?: number | undefined;
  minimumElevationInMeters?: number | undefined;
  maximumElevationInMeters?: number | undefined;
  eventDate?: string | undefined;
  dateIdentified?: string | undefined;
}

export function reglasCoherenciaDwc(d: DatosCoherencia, ctx: z.RefinementCtx, base: readonly PropertyKey[] = []): void {
  const tieneLat = d.decimalLatitude !== undefined;
  const tieneLon = d.decimalLongitude !== undefined;
  if (tieneLat !== tieneLon) {
    ctx.addIssue({
      code: 'custom',
      message: 'Escriba latitud y longitud juntas (o ninguna).',
      path: [...base, tieneLat ? 'decimalLongitude' : 'decimalLatitude'],
      input: d,
    });
  }
  if (tieneLat && tieneLon && d.decimalLatitude === 0 && d.decimalLongitude === 0) {
    ctx.addIssue({
      code: 'custom',
      message: 'Las coordenadas 0,0 suelen ser un error de captura.',
      path: [...base, 'decimalLatitude'],
      input: d,
    });
  }
  if (
    d.minimumElevationInMeters !== undefined &&
    d.maximumElevationInMeters !== undefined &&
    d.minimumElevationInMeters > d.maximumElevationInMeters
  ) {
    ctx.addIssue({
      code: 'custom',
      message: 'La altitud mínima no puede ser mayor que la máxima.',
      path: [...base, 'minimumElevationInMeters'],
      input: d,
    });
  }
  if (d.eventDate && d.dateIdentified) {
    const colecta = rangoDeFecha(d.eventDate);
    const ident = rangoDeFecha(d.dateIdentified);
    if (colecta && ident && ident.fin < colecta.inicio) {
      ctx.addIssue({
        code: 'custom',
        message: 'La identificación no puede ser anterior a la colecta.',
        path: [...base, 'dateIdentified'],
        input: d,
      });
    }
  }
}
