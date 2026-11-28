/**
 * Reglas de derecho de autor por país, como DATOS: para adaptar la herramienta a
 * otro país latinoamericano basta con añadir una entrada (y revisarla con alguien
 * que conozca la ley local). El motor (`motor.ts`) no cambia.
 *
 * Fuente principal: páginas "Copyright rules by territory" de Wikimedia Commons,
 * que resumen la ley de cada país tal como Commons la aplica (consultadas nov. 2026).
 */

export interface PlazoProteccion {
  anios: number;
  /** Desde qué hecho se cuenta el plazo. */
  desde: 'muerte_autor' | 'publicacion' | 'creacion';
}

/** Cómo se trata un tipo de obra: con un plazo, libre desde el origen, o libre mientras siga anónima. */
export type ReglaObra =
  | { tipo: 'plazo'; plazo: PlazoProteccion }
  | { tipo: 'dominio_publico'; motivo: string }
  | { tipo: 'libre_mientras_anonima'; motivo: string };

export interface ReglaJurisdiccion {
  codigo: string;
  nombre: string;
  ley: string;
  /** Obras de autor conocido (fichas, ilustraciones, objetos). */
  general: PlazoProteccion & {
    /**
     * Regla transitoria: las ampliaciones del plazo no fueron retroactivas, así que
     * es libre la obra de un autor fallecido antes de este año, aunque el plazo actual diga otra cosa.
     */
    libreSiFallecioAntesDe?: number;
  };
  fotografias: ReglaObra;
  anonimas: ReglaObra;
  /** Obras de organismos públicos (nacionales, estatales, municipales). */
  gobierno: ReglaObra;
  /** Obras de entidades privadas (p. ej. fichas hechas por un museo privado). */
  colectivas: ReglaObra;
  /** Los plazos cuentan desde el 1 de enero del año siguiente al hecho. */
  computoDesdeAnioSiguiente: boolean;
  plantillasCommons: { general?: string; gobierno?: string };
  /** Qué está confirmado y qué falta revisar. */
  notas: string[];
  fuentes: string[];
}

const plazo = (anios: number, desde: PlazoProteccion['desde']): ReglaObra => ({ tipo: 'plazo', plazo: { anios, desde } });

export const JURISDICCIONES = {
  VE: {
    codigo: 'VE',
    nombre: 'Venezuela',
    ley: 'Ley sobre el Derecho de Autor (1993)',
    general: { anios: 60, desde: 'muerte_autor' }, // art. 25
    fotografias: plazo(60, 'publicacion'), // art. 38
    anonimas: plazo(60, 'publicacion'), // art. 27
    gobierno: {
      tipo: 'dominio_publico',
      motivo: 'Las obras de organismos públicos venezolanos son de dominio público (Ley del Trabajo art. 325 y Ley de Derecho de Autor art. 59).',
    },
    colectivas: plazo(60, 'publicacion'),
    computoDesdeAnioSiguiente: true,
    plantillasCommons: { general: 'PD-Venezuela', gobierno: 'PD-VenezuelaGov' },
    notas: [
      'Confirmado (Commons): general 60 años post mortem, fotografías y obras anónimas 60 años desde su publicación, obras del Estado en dominio público.',
      'Sin regla específica: obras de entidades privadas. Se aplica, por prudencia, 60 años desde la publicación.',
    ],
    fuentes: [
      'https://commons.wikimedia.org/wiki/Commons:Copyright_rules_by_territory/Venezuela',
      'https://commons.wikimedia.org/wiki/Template:PD-Venezuela',
    ],
  },
  MX: {
    codigo: 'MX',
    nombre: 'México',
    ley: 'Ley Federal del Derecho de Autor (1996, reformada en 2003)',
    general: { anios: 100, desde: 'muerte_autor', libreSiFallecioAntesDe: 1952 }, // art. 29
    fotografias: plazo(100, 'muerte_autor'), // obras fotográficas: vida + 100
    anonimas: {
      tipo: 'libre_mientras_anonima',
      motivo: 'En México la obra anónima es de uso libre mientras no se identifique a su autor o titular (art. 153).',
    },
    gobierno: plazo(100, 'publicacion'), // art. 29 II
    colectivas: plazo(100, 'publicacion'),
    computoDesdeAnioSiguiente: true,
    plantillasCommons: { general: 'PD-Mexico' },
    notas: [
      'Confirmado (Commons): vida + 100 años; la ampliación de 2003 no es retroactiva, así que es libre la obra de autores fallecidos antes de 1952.',
      'Confirmado (Commons): fotografías vida + 100; obras anónimas libres mientras el autor no se identifique; obras de gobierno 100 años desde su publicación.',
      'Sin regla específica: obras de entidades privadas. Se aplica, por prudencia, 100 años desde la publicación.',
    ],
    fuentes: [
      'https://commons.wikimedia.org/wiki/Commons:Copyright_rules_by_territory/Mexico',
      'https://commons.wikimedia.org/wiki/Template:PD-Mexico',
    ],
  },
} as const satisfies Record<string, ReglaJurisdiccion>;

export type CodigoJurisdiccion = keyof typeof JURISDICCIONES;
export const CODIGOS_JURISDICCION = Object.keys(JURISDICCIONES) as [CodigoJurisdiccion, ...CodigoJurisdiccion[]];

/**
 * Commons exige que la obra también sea de dominio público en EE. UU.
 * Regla simplificada: lo publicado hace más de 95 años lo es.
 */
export function anioLimiteDominioPublicoEEUU(anioActual: number): number {
  return anioActual - 95;
}
