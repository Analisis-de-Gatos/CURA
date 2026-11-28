/**
 * Contenido sensible: condiciones que, aunque los derechos de autor lo permitan,
 * exigen proteger datos o pedir una decisión humana antes de publicar.
 * (Buenas prácticas GBIF sobre datos sensibles y principios CARE de datos indígenas.)
 */
import { z } from 'zod';
import { categoriaAmenaza } from '../comun/vocabularios.ts';

export const sensibilidad = z
  .object({
    especieAmenazada: z.boolean().default(false).meta({
      title: 'Especie amenazada o de interés para el tráfico',
      description: 'Si se marca, la localidad exacta no se publica y se quitan coordenadas de las fotos.',
    }),
    categoriaAmenaza: categoriaAmenaza.optional().meta({ title: 'Categoría de amenaza (UICN / Libro Rojo)' }),
    /** Precisión a la que se reduce la ubicación publicada, en grados decimales. */
    generalizarCoordenadasA: z.union([z.literal(0.1), z.literal(0.5), z.literal(1)]).optional().meta({
      title: 'Generalizar coordenadas a',
      description: '0.1° ≈ 11 km; 0.5° ≈ 55 km; 1° ≈ 110 km.',
    }),
    restosHumanos: z.boolean().default(false).meta({ title: 'Contiene restos humanos' }),
    patrimonioIndigenaOComunitario: z.boolean().default(false).meta({
      title: 'Patrimonio indígena, sagrado o comunitario',
      description: 'Requiere consentimiento de la comunidad antes de publicar.',
    }),
    consentimientoComunitario: z.boolean().default(false).meta({
      title: 'Consentimiento de la comunidad documentado',
    }),
    notas: z.string().trim().optional().meta({ title: 'Notas sobre sensibilidad' }),
  })
  .meta({ title: 'Sensibilidad' });

export type Sensibilidad = z.infer<typeof sensibilidad>;

export const SENSIBILIDAD_NINGUNA: Sensibilidad = {
  especieAmenazada: false,
  restosHumanos: false,
  patrimonioIndigenaOComunitario: false,
  consentimientoComunitario: false,
};

/** Motivos que bloquean la publicación automática (requieren decisión humana). */
export function motivosBloqueo(s: Sensibilidad | undefined): string[] {
  if (!s) return [];
  const motivos: string[] = [];
  if (s.restosHumanos) {
    motivos.push('Contiene restos humanos: la publicación debe decidirla el comité o la dirección del museo.');
  }
  if (s.patrimonioIndigenaOComunitario && !s.consentimientoComunitario) {
    motivos.push('Patrimonio indígena o comunitario sin consentimiento documentado de la comunidad.');
  }
  return motivos;
}
