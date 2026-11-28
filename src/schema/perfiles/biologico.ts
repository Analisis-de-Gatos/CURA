/**
 * Perfil BIOLÓGICO: especímenes de zoología y botánica (herbario).
 * Estándar: Darwin Core (Occurrence + Event + Location + Taxon + Identification),
 * el mismo que usa el IPT de GBIF.
 */
import { z } from 'zod';
import {
  RECOMENDADOS_BASE, camposBase, reglasPublicacionBase, verificarRequisitos, type Requisito,
} from '../nucleo/registro.ts';
import { eventoDwc, ocurrenciaDwc, reglasCoherenciaDwc, taxonDwc, ubicacionDwc } from './bloques-dwc.ts';

export const dwcBiologico = z
  .object({
    basisOfRecord: z
      .enum(['PreservedSpecimen', 'LivingSpecimen', 'MaterialSample'])
      .default('PreservedSpecimen')
      .meta({ title: 'Tipo de registro', description: 'PreservedSpecimen = espécimen conservado en colección.' }),
    ...ocurrenciaDwc,
    ...eventoDwc,
    ...ubicacionDwc,
    ...taxonDwc,
  })
  .superRefine((d, ctx) => reglasCoherenciaDwc(d, ctx))
  .meta({ title: 'Datos Darwin Core' });

export const REQUISITOS: readonly Requisito[] = [
  { rutas: [['dwc', 'scientificName']], mensaje: 'Falta el nombre científico (aunque sea solo la familia u orden).' },
  { rutas: [['dwc', 'kingdom']], mensaje: 'Indique el reino (Animalia, Plantae, Fungi…).' },
  { rutas: [['dwc', 'countryCode']], mensaje: 'Indique el país de colecta (código de dos letras).' },
];

export const RECOMENDADOS: readonly Requisito[] = [
  ...RECOMENDADOS_BASE,
  { rutas: [['dwc', 'eventDate'], ['dwc', 'verbatimEventDate']], mensaje: 'Recomendado: fecha de colecta.' },
  { rutas: [['dwc', 'locality'], ['dwc', 'verbatimLocality']], mensaje: 'Recomendado: localidad de colecta.' },
  { rutas: [['dwc', 'recordedBy']], mensaje: 'Recomendado: nombre de quien recolectó.' },
  { rutas: [['dwc', 'decimalLatitude']], mensaje: 'Recomendado: coordenadas (aunque sean aproximadas, con su incertidumbre).' },
  { rutas: [['dwc', 'family']], mensaje: 'Recomendado: familia.' },
  { rutas: [['dwc', 'preparations']], mensaje: 'Recomendado: tipo de preparación (piel, alcohol, pliego…).' },
  { rutas: [['dwc', 'taxonWikidataQid']], mensaje: 'Recomendado: enlazar el taxón con Wikidata.' },
];

export const borrador = z
  .object({ ...camposBase, perfil: z.literal('biologico'), dwc: dwcBiologico.prefault({}) })
  .meta({ title: 'Espécimen biológico (borrador)' });

export const publicable = borrador
  .superRefine((r, ctx) => {
    reglasPublicacionBase(r, ctx);
    verificarRequisitos(r, REQUISITOS, ctx);
  })
  .meta({ title: 'Espécimen biológico' });

export type RegistroBiologico = z.infer<typeof borrador>;
