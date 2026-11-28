/**
 * Perfil CULTURAL: objetos hechos por personas (instrumentos científicos,
 * documentos, herramientas, arte…).
 *
 * Estándar: Dublin Core (DCMI Metadata Terms). Igual que el perfil biológico usa
 * los términos Darwin Core en su bloque `dwc`, este usa los términos Dublin Core
 * en su bloque `dc`. Regla de nombres:
 *  - nombre en INGLÉS  = término Dublin Core exacto (type, title, description,
 *    creator, created, spatial, medium, extent, subject).
 *  - nombre en ESPAÑOL = campo propio que Dublin Core no tiene (fechaVerbatim,
 *    tecnicas, inscripciones, estadoConservacion, tipoWikidataQid). Su contenido
 *    se exporta dentro de algún término Dublin Core (ver mapeos/dublin-core.ts).
 * La elección de los campos propios se inspira en LIDO (técnica, inscripciones)
 * y en los procedimientos de Spectrum (estado de conservación).
 * Se exporta en Dublin Core, Wikidata y Commons ({{Artwork}}). No va a GBIF.
 */
import { z } from 'zod';
import { agente, anio, dimension, fechaIso, qid, texto } from '../comun/primitivos.ts';
import {
  RECOMENDADOS_BASE, camposBase, reglasPublicacionBase, verificarRequisitos, type Requisito,
} from '../nucleo/registro.ts';

export const creador = agente
  .extend({
    rol: z.string().trim().optional().meta({ title: 'Rol', description: 'Autor, fabricante, taller, ilustrador…' }),
    anioNacimiento: anio.optional().meta({ title: 'Año de nacimiento' }),
    anioFallecimiento: anio.optional().meta({ title: 'Año de fallecimiento' }),
  })
  .meta({ title: 'Creador' });

const conceptoEnlazado = z.object({
  nombre: texto().meta({ title: 'Nombre' }),
  wikidataQid: qid.optional().meta({ title: 'En Wikidata' }),
});

export const dcCultural = z
  .object({
    type: texto().optional().meta({
      title: 'Qué es el objeto',
      description: 'dcterms:type. En palabras simples: "microscopio", "mapa", "vasija".',
    }),
    title: z.string().trim().optional().meta({
      title: 'Título',
      description: 'dcterms:title. Solo si la pieza tiene un título propio; si no, se usa "qué es".',
    }),
    description: z.string().trim().optional().meta({ title: 'Descripción', description: 'dcterms:description.' }),
    creator: z.array(creador).default([]).meta({ title: 'Creadores', description: 'dcterms:creator. Autor, fabricante, taller…' }),
    created: fechaIso.optional().meta({
      title: 'Fecha de creación',
      description: 'dcterms:created. AAAA o intervalo AAAA/AAAA.',
    }),
    spatial: conceptoEnlazado.optional().meta({
      title: 'Lugar de creación',
      description: 'dcterms:spatial. Dónde se hizo el objeto.',
    }),
    medium: z.array(conceptoEnlazado).default([]).meta({ title: 'Materiales', description: 'dcterms:medium.' }),
    extent: z.array(dimension).default([]).meta({ title: 'Medidas', description: 'dcterms:extent.' }),
    subject: z.array(z.string().trim().min(1)).default([]).meta({ title: 'Palabras clave', description: 'dcterms:subject.' }),

    // --- Campos propios (no son términos Dublin Core) ---
    fechaVerbatim: z.string().trim().optional().meta({
      title: 'Fecha (texto original)',
      description: 'Tal como aparece en la ficha, p. ej. "ca. 1890". Se exporta en dcterms:created si no hay fecha normalizada.',
    }),
    tecnicas: z.array(z.string().trim().min(1)).default([]).meta({
      title: 'Técnicas',
      description: 'Se exporta en dcterms:medium junto a los materiales.',
    }),
    inscripciones: z
      .array(
        z.object({
          texto: texto().meta({ title: 'Texto' }),
          ubicacion: z.string().trim().optional().meta({ title: 'Dónde está' }),
          idioma: z.string().trim().optional().meta({ title: 'Idioma (código, p. ej. es)' }),
        }),
      )
      .default([])
      .meta({ title: 'Inscripciones y marcas', description: 'Se exportan en dcterms:description.' }),
    estadoConservacion: z.string().trim().optional().meta({
      title: 'Estado de conservación',
      description: 'Se exporta en dcterms:description.',
    }),
    tipoWikidataQid: qid.optional().meta({
      title: 'Tipo de objeto en Wikidata',
      description: 'Se usa en "instancia de" (P31).',
    }),
  })
  .superRefine((o, ctx) => {
    o.creator.forEach((c, i) => {
      if (c.anioNacimiento && c.anioFallecimiento && c.anioNacimiento > c.anioFallecimiento) {
        ctx.addIssue({
          code: 'custom',
          message: 'El año de nacimiento no puede ser posterior al de fallecimiento.',
          path: ['creator', i, 'anioFallecimiento'],
          input: c,
        });
      }
    });
  })
  .meta({ title: 'Datos Dublin Core' });

export const REQUISITOS: readonly Requisito[] = [
  { rutas: [['dc', 'type']], mensaje: 'Indique qué es el objeto.' },
  { rutas: [['dc', 'description']], mensaje: 'Escriba una descripción breve del objeto.' },
];

export const RECOMENDADOS: readonly Requisito[] = [
  ...RECOMENDADOS_BASE,
  { rutas: [['dc', 'tipoWikidataQid']], mensaje: 'Recomendado: tipo de objeto en Wikidata.' },
  { rutas: [['dc', 'created'], ['dc', 'fechaVerbatim']], mensaje: 'Recomendado: fecha de creación (aunque sea aproximada).' },
  { rutas: [['dc', 'creator']], mensaje: 'Recomendado: autor o fabricante.' },
  { rutas: [['dc', 'medium']], mensaje: 'Recomendado: materiales.' },
  { rutas: [['dc', 'extent']], mensaje: 'Recomendado: medidas.' },
];

export const borrador = z
  .object({ ...camposBase, perfil: z.literal('cultural'), dc: dcCultural.prefault({}) })
  .meta({ title: 'Objeto cultural (borrador)' });

export const publicable = borrador
  .superRefine((r, ctx) => {
    reglasPublicacionBase(r, ctx);
    verificarRequisitos(r, REQUISITOS, ctx);
  })
  .meta({ title: 'Objeto cultural' });

export type RegistroCultural = z.infer<typeof borrador>;
