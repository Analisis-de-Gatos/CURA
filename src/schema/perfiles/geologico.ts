/**
 * Perfil GEOLÓGICO: minerales, rocas y meteoritos.
 * No hay un estándar tan extendido como Darwin Core para estas piezas y GBIF no
 * las publica (no son organismos). Se reutilizan los términos DwC de lugar, colecta
 * y contexto geológico, más campos propios enlazables a Mindat (Wikidata P6263)
 * y a Wikidata. Se exporta en Dublin Core, Wikidata y Commons.
 */
import { z } from 'zod';
import { dimension, qid, texto } from '../comun/primitivos.ts';
import {
  RECOMENDADOS_BASE, camposBase, reglasPublicacionBase, verificarRequisitos, type Requisito,
} from '../nucleo/registro.ts';
import { contextoGeologicoDwc, eventoDwc, reglasCoherenciaDwc, ubicacionDwc } from './bloques-dwc.ts';

export const muestraGeologica = z
  .object({
    tipo: z.enum(['mineral', 'roca', 'meteorito', 'otro']).optional().meta({ title: 'Tipo de muestra' }),
    nombre: texto().optional().meta({ title: 'Nombre', description: 'P. ej. "Cuarzo", "Granito".' }),
    variedad: z.string().trim().optional().meta({ title: 'Variedad', description: 'P. ej. "amatista".' }),
    formulaQuimica: z.string().trim().optional().meta({ title: 'Fórmula química' }),
    mindatId: z
      .string()
      .regex(/^\d+$/, { error: 'El identificador de Mindat es un número (p. ej. 3337).' })
      .optional()
      .meta({ title: 'Identificador en Mindat' }),
    materialWikidataQid: qid.optional().meta({ title: 'Mineral o roca en Wikidata' }),
    descripcion: z.string().trim().optional().meta({ title: 'Descripción' }),
    dimensiones: z.array(dimension).default([]).meta({ title: 'Medidas' }),
  })
  .meta({ title: 'Muestra' });

export const dwcGeologico = z
  .object({ ...eventoDwc, ...ubicacionDwc, ...contextoGeologicoDwc })
  .superRefine((d, ctx) => reglasCoherenciaDwc(d, ctx))
  .meta({ title: 'Lugar, colecta y contexto geológico' });

export const REQUISITOS: readonly Requisito[] = [
  { rutas: [['muestra', 'tipo']], mensaje: 'Indique si es mineral, roca, meteorito u otro.' },
  { rutas: [['muestra', 'nombre']], mensaje: 'Falta el nombre del mineral o la roca.' },
];

export const RECOMENDADOS: readonly Requisito[] = [
  ...RECOMENDADOS_BASE,
  { rutas: [['dwc', 'countryCode']], mensaje: 'Recomendado: país de procedencia.' },
  { rutas: [['dwc', 'locality'], ['dwc', 'verbatimLocality']], mensaje: 'Recomendado: localidad.' },
  { rutas: [['muestra', 'materialWikidataQid']], mensaje: 'Recomendado: enlazar el mineral o roca con Wikidata.' },
  { rutas: [['muestra', 'dimensiones']], mensaje: 'Recomendado: medidas o peso.' },
];

export const borrador = z
  .object({
    ...camposBase,
    perfil: z.literal('geologico'),
    muestra: muestraGeologica.prefault({}),
    dwc: dwcGeologico.prefault({}),
  })
  .meta({ title: 'Mineral, roca o meteorito (borrador)' });

export const publicable = borrador
  .superRefine((r, ctx) => {
    reglasPublicacionBase(r, ctx);
    verificarRequisitos(r, REQUISITOS, ctx);
  })
  .meta({ title: 'Mineral, roca o meteorito' });

export type RegistroGeologico = z.infer<typeof borrador>;
