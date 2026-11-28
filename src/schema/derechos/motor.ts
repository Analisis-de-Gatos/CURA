/**
 * Motor de derechos: decide qué licencias se pueden asignar a UN archivo y a qué
 * destinos puede ir. Es una función pura (sin red), así funciona offline y su
 * resultado se puede guardar junto al archivo como prueba de cómo se decidió.
 *
 * Cada archivo tiene dos capas de derechos:
 *   1. La TOMA: la foto o el escaneo. Una foto de un objeto 3D es una obra del fotógrafo.
 *      Un escaneo o reproducción fiel de algo plano NO crea derechos nuevos
 *      (criterio de Wikimedia Commons, plantilla PD-Art).
 *   2. El CONTENIDO: lo que se ve. Un espécimen natural (animal, planta, fósil, mineral)
 *      no tiene autor. Una ficha manuscrita, una ilustración o una escultura sí.
 * Para publicar hacen falta permisos en las dos capas.
 */
import { z } from 'zod';
import { agente, anio } from '../comun/primitivos.ts';
import {
  CODIGOS_JURISDICCION,
  JURISDICCIONES,
  anioLimiteDominioPublicoEEUU,
  type PlazoProteccion,
  type ReglaJurisdiccion,
  type ReglaObra,
} from './jurisdicciones.ts';
import { LICENCIAS, licenciaId, type LicenciaId } from './licencias.ts';
import { motivosBloqueo, type Sensibilidad } from './sensibilidad.ts';

export const VERSION_MOTOR = '0.1.0';

// ---------------------------------------------------------------------------
// Entrada: lo que el asistente de derechos pregunta al personal.
// Se guarda dentro de cada archivo (ver nucleo/archivo.ts).
// ---------------------------------------------------------------------------

export const autoria = z.enum(['personal_museo', 'voluntario', 'tercero', 'desconocida']);

export const tipoToma = z.enum(['fotografia', 'reproduccion_plana']).meta({
  title: 'Tipo de imagen',
  description:
    '"Reproducción plana" = escaneo o foto frontal fiel de algo plano (ficha, etiqueta, ilustración). ' +
    'Cualquier foto de un objeto con volumen es "fotografía".',
});

export const tipoContenido = z.enum(['natural', 'documento', 'obra_2d', 'objeto_3d']).meta({
  title: 'Qué se ve en la imagen',
  description:
    'natural: espécimen, fósil o mineral. documento: ficha, etiqueta, libro. ' +
    'obra_2d: ilustración, pintura, foto antigua. objeto_3d: objeto hecho por personas.',
});

export const autorContenido = z
  .object({
    tipo: z.enum(['persona', 'institucional', 'gobierno', 'desconocido']).meta({
      title: 'Autoría del contenido',
      description: 'persona: autor conocido. institucional: entidad privada (p. ej. el propio museo). gobierno: organismo público. desconocido: anónimo.',
    }),
    nombre: z.string().trim().optional().meta({ title: 'Nombre del autor' }),
    anioFallecimiento: anio.optional().meta({ title: 'Año de fallecimiento del autor' }),
    anioCreacion: anio.optional().meta({ title: 'Año de creación' }),
    anioPublicacion: anio.optional().meta({ title: 'Año de publicación' }),
    esFotografia: z.boolean().default(false).meta({ title: 'El contenido es una fotografía antigua' }),
  })
  .meta({ title: 'Autor del contenido' });

export const entradaDerechos = z
  .object({
    jurisdiccion: z.enum(CODIGOS_JURISDICCION).default('VE').meta({ title: 'País cuya ley aplica' }),
    tipoToma,
    autoriaToma: autoria.meta({ title: '¿Quién tomó la foto o el escaneo?' }),
    autorToma: agente.optional().meta({ title: 'Autor de la foto o escaneo' }),
    cesionToma: z.boolean().default(false).meta({
      title: 'Autorización del autor de la foto',
      description: 'El autor aceptó por escrito publicarla con licencia libre (o es personal con cesión institucional).',
    }),
    contenido: tipoContenido,
    autorContenido: autorContenido.optional(),
    autorizacionContenido: z.boolean().default(false).meta({
      title: 'Autorización del titular del contenido',
      description: 'Solo si lo que aparece (ficha, ilustración, objeto) aún tiene derechos y su titular autorizó.',
    }),
    personasIdentificables: z.boolean().default(false).meta({ title: 'Aparecen personas reconocibles' }),
    consentimientoPersonas: z.boolean().default(false).meta({ title: 'Las personas dieron su consentimiento' }),
    licenciaPreferida: licenciaId.optional().meta({ title: 'Licencia que prefiere el autor o el museo' }),
  })
  .meta({ title: 'Datos para evaluar derechos' });

export type EntradaDerechos = z.input<typeof entradaDerechos>;

// ---------------------------------------------------------------------------
// Resultado
// ---------------------------------------------------------------------------

export type EstadoCapa = 'sin_derechos' | 'dominio_publico' | 'protegido' | 'indeterminado';

export interface ResultadoDerechos {
  versionMotor: string;
  estadoToma: EstadoCapa;
  estadoContenido: EstadoCapa;
  /** Licencias que el personal puede elegir. Siempre incluye 'restringido'. */
  licenciasPermitidas: LicenciaId[];
  /** Licencia sugerida (la preferida si es válida). */
  recomendada: LicenciaId;
  /** Plantillas de licencia para la página del archivo en Commons (sin llaves). */
  plantillasCommons: string[];
  aptoPara: { commons: boolean; wikidata: boolean; gbif: boolean };
  /** Por qué se decidió así, en lenguaje llano. */
  motivos: string[];
  /** Cosas que una persona debe revisar antes de publicar. */
  alertas: string[];
}

export interface OpcionesMotor {
  /** Para pruebas reproducibles. Por defecto, el año actual. */
  anioActual?: number;
  sensibilidad?: Sensibilidad;
}

const LIBRES: LicenciaId[] = ['cc0-1.0', 'cc-by-4.0', 'cc-by-sa-4.0', 'cc-by-nc-4.0'];

function vencido(plazo: PlazoProteccion, anioHecho: number, regla: ReglaJurisdiccion, anioActual: number) {
  const libreDesde = anioHecho + plazo.anios + (regla.computoDesdeAnioSiguiente ? 1 : 0);
  return { vencido: anioActual >= libreDesde, libreDesde };
}

interface EvaluacionContenido {
  estado: EstadoCapa;
  /** Plantilla de dominio público de Commons que corresponde, si aplica. */
  plantillaPD?: string;
}

const TEXTO_DESDE = { muerte_autor: 'la muerte del autor', publicacion: 'su publicación', creacion: 'su creación' };

function evaluarContenido(
  e: z.output<typeof entradaDerechos>,
  regla: ReglaJurisdiccion,
  anioActual: number,
  motivos: string[],
  alertas: string[],
): EvaluacionContenido {
  if (e.contenido === 'natural') {
    motivos.push('Lo que se ve es un espécimen natural: no tiene autor ni derechos de autor.');
    return { estado: 'sin_derechos' };
  }
  const a = e.autorContenido;
  if (!a) {
    motivos.push('No se indicó quién creó el contenido (ficha, ilustración u objeto): no se puede saber si es libre.');
    return { estado: 'indeterminado' };
  }

  // Regla transitoria (p. ej. México: autores fallecidos antes de 1952).
  if (a.tipo === 'persona' && a.anioFallecimiento !== undefined && regla.general.libreSiFallecioAntesDe !== undefined
      && a.anioFallecimiento < regla.general.libreSiFallecioAntesDe) {
    motivos.push(
      `El contenido es de dominio público en ${regla.nombre}: el autor murió antes de ${regla.general.libreSiFallecioAntesDe} ` +
        'y las ampliaciones posteriores del plazo no fueron retroactivas.',
    );
    return { estado: 'dominio_publico', plantillaPD: regla.plantillasCommons.general };
  }

  let reglaObra: ReglaObra;
  let plantillaPD = regla.plantillasCommons.general;
  if (a.tipo === 'persona') {
    reglaObra = a.esFotografia ? regla.fotografias : { tipo: 'plazo', plazo: regla.general };
  } else if (a.tipo === 'gobierno') {
    reglaObra = regla.gobierno;
    plantillaPD = regla.plantillasCommons.gobierno ?? plantillaPD;
  } else if (a.tipo === 'institucional') {
    reglaObra = regla.colectivas;
  } else {
    reglaObra = regla.anonimas;
  }

  if (reglaObra.tipo === 'dominio_publico') {
    motivos.push(reglaObra.motivo);
    return { estado: 'dominio_publico', plantillaPD };
  }
  if (reglaObra.tipo === 'libre_mientras_anonima') {
    motivos.push(reglaObra.motivo);
    alertas.push('Si se llega a identificar al autor, hay que volver a evaluar este archivo.');
    return { estado: 'dominio_publico', plantillaPD };
  }

  const plazo = reglaObra.plazo;
  const anioHecho =
    plazo.desde === 'muerte_autor' ? a.anioFallecimiento
    : plazo.desde === 'publicacion' ? (a.anioPublicacion ?? a.anioCreacion)
    : a.anioCreacion;

  if (anioHecho === undefined) {
    const falta =
      plazo.desde === 'muerte_autor' ? 'el año de fallecimiento del autor' : 'el año de publicación o creación';
    motivos.push(`Para saber si el contenido ya es libre falta ${falta}.`);
    return { estado: 'indeterminado' };
  }
  if (plazo.desde === 'publicacion' && a.anioPublicacion === undefined) {
    alertas.push('Se usó el año de creación porque falta el de publicación: confírmelo.');
  }
  const r = vencido(plazo, anioHecho, regla, anioActual);
  const desde = TEXTO_DESDE[plazo.desde];
  if (r.vencido) {
    motivos.push(
      `El contenido es de dominio público en ${regla.nombre}: pasaron más de ${plazo.anios} años desde ${desde} (libre desde ${r.libreDesde}).`,
    );
    return { estado: 'dominio_publico', plantillaPD };
  }
  motivos.push(`El contenido aún tiene derechos en ${regla.nombre} hasta ${r.libreDesde - 1} (${plazo.anios} años desde ${desde}).`);
  return { estado: 'protegido' };
}

/** Evalúa los derechos de un archivo. Nunca lanza: si la entrada es inválida, devuelve 'restringido'. */
export function evaluarDerechos(entrada: EntradaDerechos, opciones: OpcionesMotor = {}): ResultadoDerechos {
  const anioActual = opciones.anioActual ?? new Date().getFullYear();
  const motivos: string[] = [];
  const alertas: string[] = [];
  const bloqueos: string[] = [];

  const parsed = entradaDerechos.safeParse(entrada);
  if (!parsed.success) {
    return {
      versionMotor: VERSION_MOTOR,
      estadoToma: 'indeterminado',
      estadoContenido: 'indeterminado',
      licenciasPermitidas: ['restringido'],
      recomendada: 'restringido',
      plantillasCommons: [],
      aptoPara: { commons: false, wikidata: false, gbif: false },
      motivos: ['Faltan datos para evaluar los derechos del archivo.'],
      alertas: parsed.error.issues.map((i) => i.message),
    };
  }
  const e = parsed.data;
  const regla: ReglaJurisdiccion = JURISDICCIONES[e.jurisdiccion];

  // 1. Contenido
  const contenido = evaluarContenido(e, regla, anioActual, motivos, alertas);
  const estadoContenido = contenido.estado;
  if ((estadoContenido === 'protegido' || estadoContenido === 'indeterminado') && !e.autorizacionContenido) {
    bloqueos.push('El contenido puede tener derechos y no consta autorización de su titular.');
  }
  if (estadoContenido === 'protegido' && e.autorizacionContenido) {
    motivos.push('El titular del contenido autorizó su publicación.');
    alertas.push('Confirme que la autorización del contenido cubre la licencia elegida (por escrito).');
  }

  // 2. Toma
  let estadoToma: EstadoCapa;
  const reproduccionSinDerechos = e.tipoToma === 'reproduccion_plana' && e.contenido !== 'natural' && e.contenido !== 'objeto_3d';
  if (reproduccionSinDerechos) {
    estadoToma = 'sin_derechos';
    motivos.push('Es una reproducción fiel de algo plano: el escaneo no genera derechos nuevos (criterio PD-Art de Commons).');
  } else if (e.autoriaToma === 'desconocida') {
    estadoToma = 'indeterminado';
    bloqueos.push('No se sabe quién tomó la foto: no se puede licenciar.');
  } else {
    estadoToma = 'protegido';
    if (e.cesionToma) {
      motivos.push('El autor de la foto (o el museo, por cesión) autorizó publicarla con licencia libre.');
    } else {
      bloqueos.push('Falta la autorización escrita del autor de la foto.');
    }
    if (e.tipoToma === 'reproduccion_plana' && e.contenido === 'natural') {
      alertas.push('Escaneo de un espécimen (p. ej. pliego de herbario): se trata como fotografía y necesita autorización.');
    }
  }

  // 3. Personas y sensibilidad
  if (e.personasIdentificables && !e.consentimientoPersonas) {
    bloqueos.push('Aparecen personas reconocibles sin consentimiento.');
  }
  bloqueos.push(...motivosBloqueo(opciones.sensibilidad));
  if (opciones.sensibilidad?.especieAmenazada) {
    alertas.push('Especie amenazada: elimine las coordenadas GPS (EXIF) de la imagen antes de publicarla.');
  }

  // 4. Licencias permitidas
  let licenciasPermitidas: LicenciaId[];
  let recomendada: LicenciaId;
  const plantillasCommons: string[] = [];

  if (bloqueos.length) {
    licenciasPermitidas = ['restringido'];
    recomendada = 'restringido';
    motivos.push(...bloqueos);
  } else if (estadoToma === 'sin_derechos' && (estadoContenido === 'dominio_publico' || estadoContenido === 'sin_derechos')) {
    licenciasPermitidas = ['dominio-publico', 'restringido'];
    recomendada = 'dominio-publico';
    if (contenido.plantillaPD) plantillasCommons.push(contenido.plantillaPD);
    const a = e.autorContenido;
    const anioRef = a?.anioPublicacion ?? a?.anioCreacion;
    const limite = anioLimiteDominioPublicoEEUU(anioActual);
    if (anioRef === undefined || anioRef >= limite) {
      alertas.push(
        `Commons exige que también sea de dominio público en EE. UU. (en general, publicado antes de ${limite}). Revise la plantilla adecuada.`,
      );
    }
  } else {
    // Hay al menos una capa con titular que autorizó: puede elegir licencia libre.
    licenciasPermitidas = [...LIBRES, 'restringido'];
    recomendada = 'cc-by-4.0';
  }

  if (e.licenciaPreferida) {
    if (licenciasPermitidas.includes(e.licenciaPreferida)) recomendada = e.licenciaPreferida;
    else alertas.push(`La licencia preferida (${LICENCIAS[e.licenciaPreferida].nombre}) no es posible para este archivo.`);
  }

  const lic = LICENCIAS[recomendada];
  if (lic.plantillaCommons) plantillasCommons.push(lic.plantillaCommons);
  if (recomendada === 'cc-by-nc-4.0') {
    alertas.push('Con CC BY-NC la imagen podrá ir a GBIF pero no a Wikimedia Commons ni Wikidata.');
  }

  const aptoCommons = lic.aptoPara.commons;
  return {
    versionMotor: VERSION_MOTOR,
    estadoToma,
    estadoContenido,
    licenciasPermitidas,
    recomendada,
    plantillasCommons,
    // Wikidata no aloja imágenes: las enlaza desde Commons (P18), así que depende de Commons.
    aptoPara: { commons: aptoCommons, wikidata: aptoCommons, gbif: lic.aptoPara.gbif },
    motivos,
    alertas,
  };
}

/** Aptitud por destino de una licencia concreta (la que finalmente eligió el personal). */
export function aptitudDeLicencia(id: LicenciaId): ResultadoDerechos['aptoPara'] {
  const { commons, gbif } = LICENCIAS[id].aptoPara;
  return { commons, wikidata: commons, gbif };
}
