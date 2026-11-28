/**
 * Perfil PALEONTOLÓGICO: fósiles.
 * Estándar: Darwin Core con basisOfRecord = FossilSpecimen + GeologicalContext.
 * GBIF los publica igual que los especímenes biológicos.
 */
import { z } from 'zod';
import {
  RECOMENDADOS_BASE, camposBase, reglasPublicacionBase, verificarRequisitos, type Requisito,
} from '../nucleo/registro.ts';
import {
  contextoGeologicoDwc, eventoDwc, ocurrenciaDwc, reglasCoherenciaDwc, taxonDwc, ubicacionDwc,
} from './bloques-dwc.ts';

export const dwcPaleontologico = z
  .object({
    basisOfRecord: z.literal('FossilSpecimen').default('FossilSpecimen').meta({ title: 'Tipo de registro' }),
    ...ocurrenciaDwc,
    ...eventoDwc,
    ...ubicacionDwc,
    ...taxonDwc,
    ...contextoGeologicoDwc,
  })
  .superRefine((d, ctx) => reglasCoherenciaDwc(d, ctx))
  .meta({ title: 'Datos Darwin Core' });

export const REQUISITOS: readonly Requisito[] = [
  { rutas: [['dwc', 'scientificName']], mensaje: 'Falta el nombre científico del fósil (aunque sea un grupo amplio).' },
  { rutas: [['dwc', 'countryCode']], mensaje: 'Indique el país donde se encontró (código de dos letras).' },
];

export const RECOMENDADOS: readonly Requisito[] = [
  ...RECOMENDADOS_BASE,
  { rutas: [['dwc', 'kingdom']], mensaje: 'Recomendado: reino.' },
  {
    rutas: [['dwc', 'formation'], ['dwc', 'earliestPeriodOrLowestSystem'], ['dwc', 'earliestEraOrLowestErathem']],
    mensaje: 'Recomendado: formación geológica o periodo.',
  },
  { rutas: [['dwc', 'locality'], ['dwc', 'verbatimLocality']], mensaje: 'Recomendado: localidad del hallazgo.' },
  { rutas: [['dwc', 'recordedBy']], mensaje: 'Recomendado: quién lo encontró o recolectó.' },
];

export const borrador = z
  .object({ ...camposBase, perfil: z.literal('paleontologico'), dwc: dwcPaleontologico.prefault({}) })
  .meta({ title: 'Fósil (borrador)' });

export const publicable = borrador
  .superRefine((r, ctx) => {
    reglasPublicacionBase(r, ctx);
    verificarRequisitos(r, REQUISITOS, ctx);
  })
  .meta({ title: 'Fósil' });

export type RegistroPaleontologico = z.infer<typeof borrador>;
