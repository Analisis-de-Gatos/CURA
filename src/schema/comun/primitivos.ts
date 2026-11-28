/**
 * Tipos básicos reutilizables por todos los perfiles.
 * Los mensajes de error están en español llano: los lee personal de museo,
 * no personal técnico.
 */
import { z } from 'zod';

/** Texto obligatorio: se recortan espacios y no puede quedar vacío. */
export const texto = () =>
  z.string().trim().min(1, { error: 'Este campo no puede quedar vacío.' });

/** Identificador de elemento de Wikidata, p. ej. Q717 (Venezuela). */
export const qid = z
  .string()
  .trim()
  .regex(/^Q[1-9]\d*$/, { error: 'Debe ser un identificador de Wikidata como Q717.' });

/** Identificador de propiedad de Wikidata, p. ej. P217. */
export const pid = z
  .string()
  .regex(/^P[1-9]\d*$/, { error: 'Debe ser una propiedad de Wikidata como P217.' });

export const uuid = z.uuid({ error: 'Identificador interno inválido.' });

export const sha256 = z
  .string()
  .regex(/^[a-f0-9]{64}$/, { error: 'Huella SHA-256 inválida (64 caracteres hexadecimales).' });

/** Código de país ISO 3166-1 alfa-2 (VE, CO, MX…), como pide Darwin Core. */
export const codigoPais = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{2}$/, { error: 'Use el código de país de dos letras, por ejemplo VE.' });

export const urlWeb = z.url({ error: 'Debe ser una dirección web completa (https://…).' });

/** Marca de tiempo del sistema (creación/modificación), ISO 8601 con zona. */
export const marcaTiempo = z.iso.datetime({
  offset: true,
  error: 'Fecha y hora inválidas (formato ISO 8601).',
});

// ---------------------------------------------------------------------------
// Fechas ISO 8601 parciales e intervalos, como admite dwc:eventDate:
//   "1987", "1987-05", "1987-05-14", "1987-05-14/1987-05-20", "1950/1959"
// ---------------------------------------------------------------------------

const RE_FECHA_PARCIAL = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/;

export interface RangoFecha {
  /** Primer día cubierto (YYYY-MM-DD). */
  inicio: string;
  /** Último día cubierto (YYYY-MM-DD). */
  fin: string;
}

function diasDelMes(anio: number, mes: number): number {
  return new Date(Date.UTC(anio, mes, 0)).getUTCDate();
}

const dosDigitos = (n: number) => String(n).padStart(2, '0');

/** Convierte una fecha parcial en el rango de días que cubre, o null si es inválida. */
function rangoDeFechaParcial(valor: string): RangoFecha | null {
  const m = RE_FECHA_PARCIAL.exec(valor);
  if (!m) return null;
  const anio = Number(m[1]);
  const mes = m[2] ? Number(m[2]) : undefined;
  const dia = m[3] ? Number(m[3]) : undefined;
  if (mes !== undefined && (mes < 1 || mes > 12)) return null;
  if (mes !== undefined && dia !== undefined && (dia < 1 || dia > diasDelMes(anio, mes))) {
    return null;
  }
  const mesIni = mes ?? 1;
  const mesFin = mes ?? 12;
  return {
    inicio: `${anio}-${dosDigitos(mesIni)}-${dosDigitos(dia ?? 1)}`,
    fin: `${anio}-${dosDigitos(mesFin)}-${dosDigitos(dia ?? diasDelMes(anio, mesFin))}`,
  };
}

/**
 * Devuelve el rango de días que cubre una fecha ISO parcial o un intervalo.
 * Útil para comparar fechas (p. ej. identificación posterior a la colecta).
 */
export function rangoDeFecha(valor: string): RangoFecha | null {
  const partes = valor.split('/');
  if (partes.length === 1) return rangoDeFechaParcial(valor);
  if (partes.length !== 2) return null;
  const a = rangoDeFechaParcial(partes[0] ?? '');
  const b = rangoDeFechaParcial(partes[1] ?? '');
  if (!a || !b || a.inicio > b.fin) return null;
  return { inicio: a.inicio, fin: b.fin };
}

export const hoyIso = () => new Date().toISOString().slice(0, 10);

/** Fecha ISO 8601 parcial o intervalo; no puede estar en el futuro. */
export const fechaIso = z
  .string()
  .trim()
  .refine((v) => rangoDeFecha(v) !== null, {
    error:
      'Fecha inválida. Use AAAA, AAAA-MM, AAAA-MM-DD o un intervalo AAAA-MM-DD/AAAA-MM-DD. ' +
      'Si la ficha dice otra cosa (p. ej. "ca. 1950"), anótelo en el campo de fecha original.',
  })
  .refine((v) => (rangoDeFecha(v)?.inicio ?? '') <= hoyIso(), {
    error: 'La fecha no puede estar en el futuro.',
  });

/** Año (número entero de cuatro cifras, no futuro). */
export const anio = z
  .int({ error: 'Escriba el año con números, por ejemplo 1954.' })
  .min(1000, { error: 'Año demasiado antiguo para este campo.' })
  .refine((v) => v <= new Date().getFullYear(), { error: 'El año no puede estar en el futuro.' });

// ---------------------------------------------------------------------------
// Coordenadas (WGS84 por defecto, como recomienda GBIF)
// ---------------------------------------------------------------------------

export const latitud = z
  .number({ error: 'La latitud debe ser un número decimal.' })
  .min(-90, { error: 'La latitud debe estar entre -90 y 90.' })
  .max(90, { error: 'La latitud debe estar entre -90 y 90.' });

export const longitud = z
  .number({ error: 'La longitud debe ser un número decimal.' })
  .min(-180, { error: 'La longitud debe estar entre -180 y 180.' })
  .max(180, { error: 'La longitud debe estar entre -180 y 180.' });

/** Persona o entidad, opcionalmente enlazada a Wikidata u ORCID. */
export const agente = z.object({
  nombre: texto().meta({ title: 'Nombre' }),
  wikidataQid: qid.optional().meta({ title: 'Elemento en Wikidata' }),
  orcid: z
    .string()
    .regex(/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/, { error: 'ORCID inválido (0000-0000-0000-0000).' })
    .optional()
    .meta({ title: 'ORCID' }),
});
export type Agente = z.infer<typeof agente>;

/** Medida física de una pieza. */
export const dimension = z.object({
  tipo: z.enum(['alto', 'ancho', 'largo', 'profundidad', 'diametro', 'peso']).meta({
    title: 'Tipo de medida',
  }),
  valor: z
    .number({ error: 'Escriba la medida con números.' })
    .positive({ error: 'La medida debe ser mayor que cero.' }),
  unidad: z.enum(['mm', 'cm', 'm', 'g', 'kg']),
});
export type Dimension = z.infer<typeof dimension>;
