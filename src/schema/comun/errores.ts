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

/** Título del campo; si el envoltorio (optional, default…) no lo tiene, lo busca en el esquema interior. */
function tituloDe(esquema: Esquema | undefined): string | undefined {
  let actual: Esquema | undefined = esquema;
  for (let i = 0; i < 10 && actual; i++) {
    const meta = actual.meta();
    if (typeof meta?.title === 'string') return meta.title;
    if (
      actual instanceof z.ZodOptional ||
      actual instanceof z.ZodNullable ||
      actual instanceof z.ZodDefault ||
      actual instanceof z.ZodPrefault
    ) {
      actual = actual.unwrap() as Esquema;
    } else break;
  }
  return undefined;
}

/** Título y descripción (`.meta()`) del campo en esa ruta, para etiquetas y ayudas de formularios. */
export function metaDeRuta(ruta: readonly PropertyKey[], esquemaRaiz: Esquema): { titulo?: string; ayuda?: string } {
  let esquema: Esquema | undefined = esquemaRaiz;
  for (const clave of ruta) esquema = subesquema(esquema, clave);
  let actual: Esquema | undefined = esquema;
  let titulo: string | undefined;
  let ayuda: string | undefined;
  for (let i = 0; i < 10 && actual; i++) {
    const meta = actual.meta();
    titulo ??= typeof meta?.title === 'string' ? meta.title : undefined;
    ayuda ??= typeof meta?.description === 'string' ? meta.description : undefined;
    if (
      actual instanceof z.ZodOptional ||
      actual instanceof z.ZodNullable ||
      actual instanceof z.ZodDefault ||
      actual instanceof z.ZodPrefault
    ) {
      actual = actual.unwrap() as Esquema;
    } else break;
  }
  return { ...(titulo ? { titulo } : {}), ...(ayuda ? { ayuda } : {}) };
}

/**
 * Nombre legible de un campo a partir de su ruta. Muestra el nombre del campo y,
 * si está dentro de una lista, la lista y la posición:
 *   ["dwc", "eventDate"]                → "Fecha de colecta"
 *   ["archivos", 0, "licencia", "id"]   → "Fotos y escaneos › n.º 1 › Licencia"
 */
export function etiquetaDeRuta(ruta: readonly PropertyKey[], esquemaRaiz: Esquema | undefined): string {
  let esquema: Esquema | undefined = esquemaRaiz;
  let tituloAnterior: string | undefined;
  let ultimoTitulo: string | undefined;
  const contexto: string[] = [];
  for (const clave of ruta) {
    esquema = subesquema(esquema, clave);
    if (typeof clave === 'number') {
      if (contexto.length === 0 && tituloAnterior) contexto.push(tituloAnterior);
      contexto.push(`n.º ${clave + 1}`);
      ultimoTitulo = undefined;
      continue;
    }
    const t = tituloDe(esquema);
    if (t) {
      tituloAnterior = t;
      ultimoTitulo = t;
    }
  }
  const partes = [...contexto, ...(ultimoTitulo ? [ultimoTitulo] : [])];
  return partes.length ? partes.join(' › ') : ruta.map(String).join('.');
}

/**
 * Convierte un ZodError en una lista plana de errores con nombre de campo legible.
 * Si se pasa el esquema raíz, usa los títulos en español definidos con `.meta()`.
 */
export function formatearErrores(error: z.ZodError, esquemaRaiz?: Esquema): ErrorCampo[] {
  return error.issues.map((issue) => {
    const ruta = issue.path.map(String).join('.');
    const campo = esquemaRaiz ? etiquetaDeRuta(issue.path, esquemaRaiz) : ruta;
    return { ruta, campo: campo || 'Registro', mensaje: issue.message };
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
