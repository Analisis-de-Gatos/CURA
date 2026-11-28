/**
 * Errores de validación legibles para personal de museo.
 * - Activa la traducción oficial de Zod al español para mensajes genéricos.
 * - Agrupa los errores por campo usando el título (`.meta({ title })`) del esquema.
 */
import { z } from 'zod';

let configurado = false;

/** Activa los mensajes de Zod en español. Idempotente; lo llama `src/schema/index.ts`. */
export function configurarZodEnEspanol(): void {
  if (configurado) return;
  z.config(z.locales.es());
  configurado = true;
}

export interface ErrorCampo {
  /** Ruta técnica, p. ej. "dwc.decimalLatitude" o "archivos.0.licencia". */
  ruta: string;
  /** Nombre del campo para mostrar, p. ej. "Latitud". */
  campo: string;
  mensaje: string;
}

type Esquema = z.ZodType;

/** Desciende por el esquema siguiendo la ruta para encontrar el subesquema. */
function subesquema(esquema: Esquema | undefined, clave: PropertyKey): Esquema | undefined {
  let actual: Esquema | undefined = esquema;
  // Quitar envoltorios (optional, nullable, default, pipe…).
  for (let i = 0; i < 10 && actual; i++) {
    if (
      actual instanceof z.ZodOptional ||
      actual instanceof z.ZodNullable ||
      actual instanceof z.ZodDefault ||
      actual instanceof z.ZodPrefault
    ) {
      actual = actual.unwrap() as Esquema;
    } else if (actual instanceof z.ZodPipe) {
      actual = actual.in as Esquema;
    } else break;
  }
  if (!actual) return undefined;
  if (actual instanceof z.ZodObject) return actual.shape[clave as string] as Esquema | undefined;
  if (actual instanceof z.ZodArray) return actual.element as Esquema;
  if (actual instanceof z.ZodRecord) return actual.valueType as Esquema;
  if (actual instanceof z.ZodDiscriminatedUnion || actual instanceof z.ZodUnion) {
    for (const opcion of actual.options as Esquema[]) {
      const s = subesquema(opcion, clave);
      if (s) return s;
    }
  }
  return undefined;
}

function tituloDe(esquema: Esquema | undefined): string | undefined {
  const meta = esquema?.meta();
  return typeof meta?.title === 'string' ? meta.title : undefined;
}

/** Nombre legible de un campo a partir de su ruta, p. ej. ["dwc", "eventDate"] → "Datos Darwin Core › Fecha de colecta". */
export function etiquetaDeRuta(ruta: readonly PropertyKey[], esquemaRaiz: Esquema): string {
  let esquema: Esquema | undefined = esquemaRaiz;
  const titulos: string[] = [];
  for (const clave of ruta) {
    esquema = subesquema(esquema, clave);
    if (typeof clave === 'number') {
      titulos.push(`n.º ${clave + 1}`);
      continue;
    }
    const t = tituloDe(esquema);
    if (t) titulos.push(t);
  }
  return titulos.length ? titulos.join(' › ') : ruta.map(String).join('.');
}

/**
 * Convierte un ZodError en una lista plana de errores con nombre de campo legible.
 * Si se pasa el esquema raíz, usa los títulos en español definidos con `.meta()`.
 */
export function formatearErrores(error: z.ZodError, esquemaRaiz?: Esquema): ErrorCampo[] {
  return error.issues.map((issue) => {
    let esquema: Esquema | undefined = esquemaRaiz;
    const titulos: string[] = [];
    for (const clave of issue.path) {
      esquema = subesquema(esquema, clave);
      if (typeof clave === 'number') {
        titulos.push(`n.º ${clave + 1}`);
        continue;
      }
      const t = tituloDe(esquema);
      if (t) titulos.push(t);
    }
    const ruta = issue.path.map(String).join('.');
    return {
      ruta,
      campo: titulos.length ? titulos.join(' › ') : ruta || 'Registro',
      mensaje: issue.message,
    };
  });
}

/** Igual que `formatearErrores`, pero agrupado por ruta (cómodo para formularios). */
export function erroresPorCampo(error: z.ZodError, esquemaRaiz?: Esquema): Record<string, ErrorCampo[]> {
  const grupos: Record<string, ErrorCampo[]> = {};
  for (const e of formatearErrores(error, esquemaRaiz)) {
    (grupos[e.ruta] ??= []).push(e);
  }
  return grupos;
}
