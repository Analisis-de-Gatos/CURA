/**
 * Campos comunes a todo registro, sea cual sea el tipo de pieza, y las reglas
 * de publicación que comparten todos los perfiles.
 *
 * Convención de validación en dos niveles:
 *  - BORRADOR: casi todo opcional; solo se comprueba el formato de lo que hay.
 *    Permite guardar sin conexión un formulario a medias.
 *  - PUBLICABLE: el borrador + campos obligatorios + reglas cruzadas (superRefine).
 */
import { z } from 'zod';
import { marcaTiempo, qid, texto, uuid } from '../comun/primitivos.ts';
import { LICENCIAS } from '../derechos/licencias.ts';
import { evaluarDerechos } from '../derechos/motor.ts';
import { sensibilidad, type Sensibilidad } from '../derechos/sensibilidad.ts';
import { archivo } from './archivo.ts';
import { ingreso, otroNumero, procedencia } from './procedencia.ts';
import { revision } from './revision.ts';

export const VERSION_ESQUEMA = '0.1.0';

export const institucion = z
  .object({
    nombre: texto().meta({ title: 'Nombre de la institución' }),
    codigo: z.string().trim().optional().meta({
      title: 'Código de la institución',
      description: 'Siglas usadas en GBIF (dwc:institutionCode), p. ej. "MHNLS".',
    }),
    wikidataQid: qid.optional().meta({ title: 'Institución en Wikidata' }),
  })
  .meta({ title: 'Institución' });

export const coleccion = z
  .object({
    nombre: texto().meta({ title: 'Nombre de la colección' }),
    codigo: z.string().trim().optional().meta({ title: 'Código de la colección (dwc:collectionCode)' }),
    wikidataQid: qid.optional().meta({ title: 'Colección en Wikidata' }),
  })
  .meta({ title: 'Colección' });

export const enlaces = z
  .object({
    wikidataQid: qid.optional().meta({ title: 'Elemento de esta pieza en Wikidata' }),
    commonsCategoria: z.string().trim().optional().meta({ title: 'Categoría en Commons' }),
    gbifOccurrenceKey: z.string().trim().optional().meta({ title: 'Registro en GBIF' }),
    otros: z.array(z.url()).default([]).meta({ title: 'Otros enlaces' }),
  })
  .meta({ title: 'Enlaces externos' });

/** Forma común; cada perfil la extiende con `perfil` y su bloque propio. */
export const camposBase = {
  id: uuid.meta({ title: 'Identificador interno' }),
  esquema: z.string().default(VERSION_ESQUEMA).meta({ title: 'Versión del esquema' }),
  institucion: institucion.optional(),
  coleccion: coleccion.optional(),
  numeroCatalogo: z.string().trim().min(1).optional().meta({
    title: 'Número de catálogo',
    description: 'Número que identifica la pieza en el museo (dwc:catalogNumber, Wikidata P217).',
  }),
  otrosNumeros: z.array(otroNumero).default([]).meta({ title: 'Otros números' }),
  archivos: z.array(archivo).default([]).meta({ title: 'Fotos y escaneos' }),
  procedencia: procedencia.optional(),
  ingreso: ingreso.optional(),
  sensibilidad: sensibilidad.prefault({}),
  revision: revision.prefault({}),
  enlaces: enlaces.prefault({}),
  notasInternas: z.string().trim().optional().meta({ title: 'Notas internas (no se publican)' }),
  creado: marcaTiempo.meta({ title: 'Creado' }),
  modificado: marcaTiempo.meta({ title: 'Modificado' }),
};

// ---------------------------------------------------------------------------
// Utilidades para reglas de publicación
// ---------------------------------------------------------------------------

type Ctx = z.RefinementCtx;

export function obtenerRuta(valor: unknown, ruta: readonly string[]): unknown {
  let actual: unknown = valor;
  for (const clave of ruta) {
    if (actual === null || typeof actual !== 'object') return undefined;
    actual = (actual as Record<string, unknown>)[clave];
  }
  return actual;
}

function estaVacio(v: unknown): boolean {
  return v === undefined || v === null || (typeof v === 'string' && v.trim() === '') || (Array.isArray(v) && v.length === 0);
}

/** Requisito declarativo: se usa para validar, para la UI ("campos mínimos") y para la documentación. */
export interface Requisito {
  /** Rutas alternativas: basta con que una tenga valor. */
  rutas: readonly (readonly string[])[];
  mensaje: string;
}

export function verificarRequisitos(valor: unknown, requisitos: readonly Requisito[], ctx: Ctx): void {
  for (const r of requisitos) {
    if (r.rutas.every((ruta) => estaVacio(obtenerRuta(valor, ruta)))) {
      ctx.addIssue({ code: 'custom', message: r.mensaje, path: [...(r.rutas[0] ?? [])], input: valor });
    }
  }
}

/** Devuelve los mensajes de los requisitos que no se cumplen (para advertencias). */
export function requisitosIncumplidos(valor: unknown, requisitos: readonly Requisito[]): string[] {
  return requisitos
    .filter((r) => r.rutas.every((ruta) => estaVacio(obtenerRuta(valor, ruta))))
    .map((r) => r.mensaje);
}

export const REQUISITOS_BASE: readonly Requisito[] = [
  { rutas: [['institucion']], mensaje: 'Indique la institución que custodia la pieza.' },
  { rutas: [['institucion', 'codigo']], mensaje: 'Indique las siglas de la institución.' },
  { rutas: [['numeroCatalogo']], mensaje: 'Falta el número de catálogo de la pieza.' },
  { rutas: [['procedencia']], mensaje: 'Indique de dónde salen los datos (ficha, etiqueta, libro…).' },
  { rutas: [['archivos']], mensaje: 'Añada al menos una foto o escaneo.' },
];

export const RECOMENDADOS_BASE: readonly Requisito[] = [
  { rutas: [['coleccion']], mensaje: 'Recomendado: indique la colección.' },
  { rutas: [['ingreso']], mensaje: 'Recomendado: indique cómo ingresó la pieza al museo.' },
  { rutas: [['institucion', 'wikidataQid']], mensaje: 'Recomendado: enlace la institución con Wikidata.' },
];

interface ArchivoMinimo {
  derechos?: Parameters<typeof evaluarDerechos>[0] | undefined;
  licencia?: { id: keyof typeof LICENCIAS; atribucion?: string | undefined } | undefined;
}

/** Reglas de publicación comunes a todos los perfiles. */
export function reglasPublicacionBase(
  registro: { archivos: ArchivoMinimo[]; sensibilidad: Sensibilidad; numeroCatalogo?: string | undefined },
  ctx: Ctx,
): void {
  verificarRequisitos(registro, REQUISITOS_BASE, ctx);

  registro.archivos.forEach((a, i) => {
    if (!a.derechos) {
      ctx.addIssue({
        code: 'custom',
        message: 'Complete el asistente de derechos de esta imagen.',
        path: ['archivos', i, 'derechos'],
        input: a,
      });
      return;
    }
    if (!a.licencia) {
      ctx.addIssue({
        code: 'custom',
        message: 'Una persona debe confirmar la licencia de esta imagen.',
        path: ['archivos', i, 'licencia'],
        input: a,
      });
      return;
    }
    const evaluacion = evaluarDerechos(a.derechos, { sensibilidad: registro.sensibilidad });
    if (!evaluacion.licenciasPermitidas.includes(a.licencia.id)) {
      ctx.addIssue({
        code: 'custom',
        message: `La licencia "${LICENCIAS[a.licencia.id].nombre}" no es posible para esta imagen. ${evaluacion.motivos.join(' ')}`,
        path: ['archivos', i, 'licencia', 'id'],
        input: a.licencia.id,
      });
    }
    if (LICENCIAS[a.licencia.id].requiereAtribucion && !a.licencia.atribucion?.trim()) {
      ctx.addIssue({
        code: 'custom',
        message: 'Esta licencia exige citar la autoría: escriba el crédito de la imagen.',
        path: ['archivos', i, 'licencia', 'atribucion'],
        input: a.licencia,
      });
    }
  });
}
