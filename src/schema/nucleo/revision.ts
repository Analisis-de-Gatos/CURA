/**
 * Flujo de revisión: quién propuso, quién revisó y quién aprobó cada registro.
 *
 *   borrador → en_revision → aprobado → exportado
 *                  ↓   ↑          ↓          ↓
 *                 devuelto ←──────┴──────────┘
 */
import { z } from 'zod';
import { marcaTiempo, texto } from '../comun/primitivos.ts';
import { estadoRevision, type EstadoRevision } from '../comun/vocabularios.ts';

export const eventoRevision = z.object({
  estado: estadoRevision.meta({ title: 'Estado' }),
  fecha: marcaTiempo.meta({ title: 'Fecha' }),
  persona: texto().meta({ title: 'Persona' }),
  comentario: z.string().trim().optional().meta({ title: 'Comentario' }),
});
export type EventoRevision = z.infer<typeof eventoRevision>;

export const revision = z
  .object({
    estado: estadoRevision.default('borrador').meta({ title: 'Estado de revisión' }),
    historial: z.array(eventoRevision).default([]).meta({ title: 'Historial' }),
  })
  .meta({ title: 'Revisión' });
export type Revision = z.infer<typeof revision>;

export const TRANSICIONES: Record<EstadoRevision, readonly EstadoRevision[]> = {
  borrador: ['en_revision'],
  en_revision: ['aprobado', 'devuelto'],
  devuelto: ['en_revision', 'borrador'],
  aprobado: ['exportado', 'devuelto'],
  exportado: ['devuelto'],
};

export function puedeTransicionar(desde: EstadoRevision, hacia: EstadoRevision): boolean {
  return TRANSICIONES[desde].includes(hacia);
}

/**
 * Devuelve una nueva revisión con el cambio registrado en el historial.
 * Para pasar a "aprobado" el registro debe superar `validarParaExportar` (lo comprueba quien llama).
 */
export function transicionar(
  actual: Revision,
  hacia: EstadoRevision,
  persona: string,
  comentario?: string,
  ahora: string = new Date().toISOString(),
): Revision {
  if (!puedeTransicionar(actual.estado, hacia)) {
    throw new Error(`No se puede pasar de "${actual.estado}" a "${hacia}".`);
  }
  if (hacia === 'devuelto' && !comentario?.trim()) {
    throw new Error('Al devolver un registro hay que explicar qué corregir.');
  }
  const evento: EventoRevision = { estado: hacia, fecha: ahora, persona };
  if (comentario?.trim()) evento.comentario = comentario.trim();
  return { estado: hacia, historial: [...actual.historial, evento] };
}
