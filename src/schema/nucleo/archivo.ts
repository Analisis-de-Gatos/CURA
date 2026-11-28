/**
 * Archivo (foto o escaneo) con su propia licencia. Cada archivo guarda las
 * respuestas del asistente de derechos y la licencia confirmada por una persona,
 * de modo que siempre se puede explicar por qué tiene esa licencia.
 */
import { z } from 'zod';
import { fechaIso, marcaTiempo, sha256, texto, urlWeb, uuid } from '../comun/primitivos.ts';
import { rolArchivo, tipoMime } from '../comun/vocabularios.ts';
import { licenciaId } from '../derechos/licencias.ts';
import { entradaDerechos } from '../derechos/motor.ts';

export const licenciaAsignada = z
  .object({
    id: licenciaId.meta({ title: 'Licencia' }),
    titularDerechos: z.string().trim().optional().meta({
      title: 'Titular de los derechos',
      description: 'Persona o institución dueña de los derechos (dcterms:rightsHolder).',
    }),
    atribucion: z.string().trim().optional().meta({
      title: 'Crédito',
      description: 'Cómo citar, p. ej. "Foto: Ana Pérez / Museo de Ciencias".',
    }),
    versionMotor: z.string().optional().meta({ title: 'Versión del motor de derechos usada' }),
    confirmadaPor: texto().meta({ title: 'Confirmada por' }),
    fechaConfirmacion: marcaTiempo.meta({ title: 'Fecha de confirmación' }),
  })
  .meta({ title: 'Licencia asignada' });
export type LicenciaAsignada = z.infer<typeof licenciaAsignada>;

export const archivo = z
  .object({
    id: uuid,
    rol: rolArchivo.meta({ title: 'Qué muestra' }),
    nombreOriginal: texto().meta({ title: 'Nombre del archivo' }),
    mime: tipoMime.meta({ title: 'Formato' }),
    tamanoBytes: z.int().positive().optional().meta({ title: 'Tamaño (bytes)' }),
    sha256: sha256.optional().meta({ title: 'Huella SHA-256', description: 'Detecta duplicados y cambios.' }),
    ancho: z.int().positive().optional().meta({ title: 'Ancho (px)' }),
    alto: z.int().positive().optional().meta({ title: 'Alto (px)' }),
    fechaCaptura: fechaIso.optional().meta({ title: 'Fecha de la foto o escaneo' }),
    descripcion: z.string().trim().optional().meta({ title: 'Descripción de la imagen' }),
    derechos: entradaDerechos.optional().meta({ title: 'Asistente de derechos' }),
    licencia: licenciaAsignada.optional(),
    nombreCommons: z.string().trim().optional().meta({ title: 'Nombre del archivo en Commons' }),
    urlCommons: urlWeb.optional().meta({ title: 'Página en Commons' }),
  })
  .meta({ title: 'Archivo' });
export type Archivo = z.infer<typeof archivo>;
