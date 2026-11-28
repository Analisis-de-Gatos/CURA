/**
 * Perfil CULTURAL: objetos hechos por personas (instrumentos científicos,
 * documentos, herramientas, arte…).
 *
 * Los campos son PROPIOS (en español), no un estándar. Para decidir qué preguntar
 * se tomaron como referencia:
 *  - LIDO: formato de intercambio de museos para objetos culturales (creación,
 *    materiales, técnica, medidas, inscripciones).
 *  - Spectrum: manual de procedimientos de gestión de colecciones (número de objeto,
 *    nombre del objeto, ingreso). No es un formato de datos.
 * El estándar de EXPORTACIÓN es Dublin Core (mapeos/dublin-core.ts), además de
 * Wikidata y Commons ({{Artwork}}). No va a GBIF ni se genera LIDO.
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

export const objetoCultural = z
  .object({
    nombreObjeto: texto().optional().meta({
      title: 'Nombre del objeto',
      description: 'Qué es, en palabras simples: "microscopio", "mapa", "vasija".',
    }),
    titulo: z.string().trim().optional().meta({ title: 'Título', description: 'Solo si la pieza tiene un título propio.' }),
    descripcion: z.string().trim().optional().meta({ title: 'Descripción' }),
    tipoObjetoWikidataQid: qid.optional().meta({ title: 'Tipo de objeto en Wikidata', description: 'Se usa en "instancia de" (P31).' }),
    creadores: z.array(creador).default([]).meta({ title: 'Creadores' }),
    fechaProduccion: z
      .object({
        verbatim: z.string().trim().optional().meta({ title: 'Fecha (texto original)', description: 'P. ej. "ca. 1890".' }),
        fecha: fechaIso.optional().meta({ title: 'Fecha normalizada', description: 'AAAA o intervalo AAAA/AAAA.' }),
      })
      .optional()
      .meta({ title: 'Fecha de producción' }),
    lugarProduccion: conceptoEnlazado.optional().meta({ title: 'Lugar de producción' }),
    materiales: z.array(conceptoEnlazado).default([]).meta({ title: 'Materiales' }),
    tecnicas: z.array(z.string().trim().min(1)).default([]).meta({ title: 'Técnicas' }),
    dimensiones: z.array(dimension).default([]).meta({ title: 'Medidas' }),
    inscripciones: z
      .array(
        z.object({
          texto: texto().meta({ title: 'Texto' }),
          ubicacion: z.string().trim().optional().meta({ title: 'Dónde está' }),
          idioma: z.string().trim().optional().meta({ title: 'Idioma (código, p. ej. es)' }),
        }),
      )
      .default([])
      .meta({ title: 'Inscripciones y marcas' }),
    estadoConservacion: z.string().trim().optional().meta({ title: 'Estado de conservación' }),
    palabrasClave: z.array(z.string().trim().min(1)).default([]).meta({ title: 'Palabras clave' }),
  })
  .superRefine((o, ctx) => {
    o.creadores.forEach((c, i) => {
      if (c.anioNacimiento && c.anioFallecimiento && c.anioNacimiento > c.anioFallecimiento) {
        ctx.addIssue({
          code: 'custom',
          message: 'El año de nacimiento no puede ser posterior al de fallecimiento.',
          path: ['creadores', i, 'anioFallecimiento'],
          input: c,
        });
      }
    });
  })
  .meta({ title: 'Objeto' });

export const REQUISITOS: readonly Requisito[] = [
  { rutas: [['objeto', 'nombreObjeto']], mensaje: 'Indique qué es el objeto.' },
  { rutas: [['objeto', 'descripcion']], mensaje: 'Escriba una descripción breve del objeto.' },
];

export const RECOMENDADOS: readonly Requisito[] = [
  ...RECOMENDADOS_BASE,
  { rutas: [['objeto', 'tipoObjetoWikidataQid']], mensaje: 'Recomendado: tipo de objeto en Wikidata.' },
  { rutas: [['objeto', 'fechaProduccion']], mensaje: 'Recomendado: fecha de producción (aunque sea aproximada).' },
  { rutas: [['objeto', 'creadores']], mensaje: 'Recomendado: autor o fabricante.' },
  { rutas: [['objeto', 'materiales']], mensaje: 'Recomendado: materiales.' },
  { rutas: [['objeto', 'dimensiones']], mensaje: 'Recomendado: medidas.' },
];

export const borrador = z
  .object({ ...camposBase, perfil: z.literal('cultural'), objeto: objetoCultural.prefault({}) })
  .meta({ title: 'Objeto cultural (borrador)' });

export const publicable = borrador
  .superRefine((r, ctx) => {
    reglasPublicacionBase(r, ctx);
    verificarRequisitos(r, REQUISITOS, ctx);
  })
  .meta({ title: 'Objeto cultural' });

export type RegistroCultural = z.infer<typeof borrador>;
