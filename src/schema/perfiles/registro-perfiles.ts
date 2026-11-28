/**
 * Punto de entrada de los perfiles: uniones discriminadas por `perfil`,
 * validación en dos niveles y decisión de a qué destinos puede ir un registro.
 *
 * Para añadir un tipo de pieza nuevo: crear `perfiles/<nuevo>.ts` siguiendo el
 * patrón (borrador, publicable, REQUISITOS, RECOMENDADOS), añadirlo a PERFILES
 * en vocabularios.ts y registrarlo aquí.
 */
import { z } from 'zod';
import { formatearErrores, type ErrorCampo } from '../comun/errores.ts';
import { ETIQUETAS_PERFIL, type Perfil } from '../comun/vocabularios.ts';
import { aptitudDeLicencia } from '../derechos/motor.ts';
import { motivosBloqueo } from '../derechos/sensibilidad.ts';
import { requisitosIncumplidos, type Requisito } from '../nucleo/registro.ts';
import * as biologico from './biologico.ts';
import * as cultural from './cultural.ts';
import * as geologico from './geologico.ts';
import * as paleontologico from './paleontologico.ts';

export type Destino = 'gbif' | 'wikidata' | 'commons';

export interface InfoPerfil {
  perfil: Perfil;
  etiqueta: string;
  /** Cómo se guardan los datos en la app. */
  captura: string;
  /** Estándares en los que se exporta. Dublin Core aplica a todos los perfiles. */
  exportacion: string[];
  destinos: Destino[];
  requisitos: readonly Requisito[];
  recomendados: readonly Requisito[];
}

export const PERFILES_INFO: Record<Perfil, InfoPerfil> = {
  biologico: {
    perfil: 'biologico',
    etiqueta: ETIQUETAS_PERFIL.biologico,
    captura: 'Términos Darwin Core',
    exportacion: ['Darwin Core', 'Dublin Core'],
    destinos: ['gbif', 'wikidata', 'commons'],
    requisitos: biologico.REQUISITOS,
    recomendados: biologico.RECOMENDADOS,
  },
  paleontologico: {
    perfil: 'paleontologico',
    etiqueta: ETIQUETAS_PERFIL.paleontologico,
    captura: 'Términos Darwin Core (FossilSpecimen + GeologicalContext)',
    exportacion: ['Darwin Core', 'Dublin Core'],
    destinos: ['gbif', 'wikidata', 'commons'],
    requisitos: paleontologico.REQUISITOS,
    recomendados: paleontologico.RECOMENDADOS,
  },
  geologico: {
    perfil: 'geologico',
    etiqueta: ETIQUETAS_PERFIL.geologico,
    captura: 'Términos Darwin Core de lugar, colecta y contexto geológico + campos propios (Mindat)',
    exportacion: ['Dublin Core'],
    destinos: ['wikidata', 'commons'],
    requisitos: geologico.REQUISITOS,
    recomendados: geologico.RECOMENDADOS,
  },
  cultural: {
    perfil: 'cultural',
    etiqueta: ETIQUETAS_PERFIL.cultural,
    captura: 'Términos Dublin Core + campos propios (inspirados en LIDO y Spectrum)',
    exportacion: ['Dublin Core'],
    destinos: ['wikidata', 'commons'],
    requisitos: cultural.REQUISITOS,
    recomendados: cultural.RECOMENDADOS,
  },
};

export const registroBorrador = z.discriminatedUnion('perfil', [
  biologico.borrador,
  paleontologico.borrador,
  geologico.borrador,
  cultural.borrador,
]);

export const registroPublicable = z.discriminatedUnion('perfil', [
  biologico.publicable,
  paleontologico.publicable,
  geologico.publicable,
  cultural.publicable,
]);

export type Registro = z.infer<typeof registroBorrador>;
/** Lo que acepta el esquema (antes de aplicar valores por defecto). */
export type RegistroEntrada = z.input<typeof registroBorrador>;

export const ESQUEMAS_POR_PERFIL = {
  biologico,
  paleontologico,
  geologico,
  cultural,
} as const;

export type ResultadoValidacion =
  | { ok: true; datos: Registro; errores: []; advertencias: string[] }
  | { ok: false; datos?: undefined; errores: ErrorCampo[]; advertencias: string[] };

function esquemaParaErrores(datos: unknown, nivel: 'borrador' | 'publicable'): z.ZodType {
  const p = (datos as { perfil?: unknown } | null)?.perfil;
  if (typeof p === 'string' && p in ESQUEMAS_POR_PERFIL) {
    return ESQUEMAS_POR_PERFIL[p as Perfil][nivel];
  }
  return nivel === 'borrador' ? registroBorrador : registroPublicable;
}

function validar(esquema: z.ZodType<Registro>, nivel: 'borrador' | 'publicable', datos: unknown): ResultadoValidacion {
  const r = esquema.safeParse(datos);
  if (!r.success) {
    return { ok: false, errores: formatearErrores(r.error, esquemaParaErrores(datos, nivel)), advertencias: [] };
  }
  const advertencias = requisitosIncumplidos(r.data, PERFILES_INFO[r.data.perfil].recomendados);
  return { ok: true, datos: r.data, errores: [], advertencias };
}

/** Para guardar: solo comprueba el formato de lo que ya está escrito. */
export function validarBorrador(datos: unknown): ResultadoValidacion {
  return validar(registroBorrador, 'borrador', datos);
}

/** Para aprobar o exportar: exige campos obligatorios y licencias confirmadas. */
export function validarParaExportar(datos: unknown): ResultadoValidacion {
  return validar(registroPublicable, 'publicable', datos);
}

// ---------------------------------------------------------------------------
// ¿A dónde puede ir este registro?
// ---------------------------------------------------------------------------

export interface DecisionDestino {
  apto: boolean;
  /** Por qué NO es apto (vacío si lo es). */
  motivos: string[];
  /** Avisos que no impiden publicar. */
  notas: string[];
}

export interface EvaluacionPublicacion {
  /** Motivos que impiden publicar en cualquier destino. */
  bloqueos: string[];
  destinos: Record<Destino, DecisionDestino>;
  archivos: { id: string; aptoPara: Record<Destino, boolean> }[];
}

export function evaluarPublicacion(registro: Registro): EvaluacionPublicacion {
  const info = PERFILES_INFO[registro.perfil];
  const bloqueos = [...motivosBloqueo(registro.sensibilidad)];
  const validacion = validarParaExportar(registro);
  if (!validacion.ok) bloqueos.push('El registro tiene campos obligatorios sin completar o con errores.');
  if (registro.revision.estado !== 'aprobado' && registro.revision.estado !== 'exportado') {
    bloqueos.push('El registro aún no ha sido aprobado por una persona revisora.');
  }

  const archivos = registro.archivos.map((a) => ({
    id: a.id,
    aptoPara: a.licencia ? aptitudDeLicencia(a.licencia.id) : { commons: false, wikidata: false, gbif: false },
  }));

  const decision = (destino: Destino): DecisionDestino => {
    const motivos = [...bloqueos];
    if (!info.destinos.includes(destino)) {
      motivos.push(`Este tipo de pieza (${info.etiqueta.toLowerCase()}) no se publica en ${destino.toUpperCase()}.`);
    }
    if (destino === 'commons' && !archivos.some((a) => a.aptoPara.commons)) {
      motivos.push('Ninguna imagen tiene una licencia aceptada por Wikimedia Commons.');
    }
    return { apto: motivos.length === 0, motivos, notas: [] };
  };

  const destinos: Record<Destino, DecisionDestino> = {
    gbif: decision('gbif'),
    wikidata: decision('wikidata'),
    commons: decision('commons'),
  };
  if (registro.sensibilidad.especieAmenazada) {
    const nota = 'Especie sensible: la ubicación se publicará generalizada.';
    destinos.gbif.notas.push(nota);
    destinos.wikidata.notas.push(nota);
  }
  return { bloqueos, destinos, archivos };
}
