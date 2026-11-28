/**
 * Procedencia: de dónde sale cada dato (la ficha, la etiqueta, el libro de
 * catálogo…) y cómo entró la pieza al museo. Permite revisar cualquier
 * normalización comparándola con lo que decía el original.
 */
import { z } from 'zod';
import { agente, fechaIso, marcaTiempo, texto, uuid } from '../comun/primitivos.ts';
import { formaIngreso, fuenteDato, metodoCaptura, nivelConfianza } from '../comun/vocabularios.ts';

/** Procedencia de un campo concreto: lo que decía el original y de qué archivo salió. */
export const procedenciaCampo = z.object({
  valorVerbatim: z.string().meta({
    title: 'Texto original',
    description: 'Tal cual aparece en la ficha, incluso con errores o abreviaturas.',
  }),
  archivoFuenteId: uuid.optional().meta({ title: 'Imagen de la que se transcribió' }),
  metodo: metodoCaptura.optional().meta({ title: 'Método' }),
  confianza: nivelConfianza.optional().meta({ title: 'Confianza en la lectura' }),
  nota: z.string().trim().optional().meta({ title: 'Nota' }),
});
export type ProcedenciaCampo = z.infer<typeof procedenciaCampo>;

export const procedencia = z
  .object({
    fuente: fuenteDato.meta({ title: 'Fuente principal de los datos' }),
    metodo: metodoCaptura.meta({ title: 'Cómo se capturaron' }),
    referenciaFuente: z.string().trim().optional().meta({
      title: 'Referencia de la fuente',
      description: 'P. ej. "Libro de catálogo 3, p. 45" o "Gaveta 12, ficha 104".',
    }),
    archivoFuenteIds: z.array(uuid).default([]).meta({ title: 'Imágenes de la ficha o etiqueta' }),
    transcripcion: z.string().optional().meta({
      title: 'Texto completo de la ficha',
      description: 'Copie todo lo que dice la ficha tal cual, con sus abreviaturas y errores. No lo corrija aquí.',
    }),
    transcritoPor: agente.optional().meta({ title: 'Transcrito por' }),
    fechaTranscripcion: marcaTiempo.optional().meta({ title: 'Fecha de transcripción' }),
    /** Clave = ruta del campo (p. ej. "dwc.scientificName"). */
    porCampo: z.record(z.string(), procedenciaCampo).default({}).meta({ title: 'Procedencia por campo' }),
    notas: z.string().trim().optional().meta({ title: 'Notas' }),
  })
  .meta({ title: 'Procedencia de los datos' });
export type Procedencia = z.infer<typeof procedencia>;

/** Ingreso de la pieza al museo (inspirado en los procedimientos de Spectrum: Object entry / Acquisition). */
export const ingreso = z
  .object({
    forma: formaIngreso.meta({ title: 'Forma de ingreso' }),
    fecha: fechaIso.optional().meta({ title: 'Fecha de ingreso' }),
    fechaVerbatim: z.string().trim().optional().meta({ title: 'Fecha de ingreso (texto original)' }),
    procedenteDe: agente.optional().meta({ title: 'Procedente de (donante, vendedor, institución)' }),
    publicarProcedente: z.boolean().default(false).meta({
      title: 'Publicar el nombre del donante o vendedor',
      description:
        'Marque solo si la persona o institución aceptó que su nombre aparezca. ' +
        'Por defecto el nombre se queda en el museo (protección de datos personales).',
    }),
    numeroIngreso: z.string().trim().optional().meta({ title: 'Número de ingreso o acta' }),
    notas: z.string().trim().optional().meta({ title: 'Notas' }),
  })
  .meta({ title: 'Ingreso al museo' });
export type Ingreso = z.infer<typeof ingreso>;

/** Otro número asociado a la pieza (número de campo antiguo, número de otra colección…). */
export const otroNumero = z.object({
  numero: texto().meta({ title: 'Número' }),
  tipo: texto().meta({ title: 'Tipo de número' }),
});
