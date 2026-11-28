/**
 * Orquestador de publicación reanudable (Outbox Pattern):
 *   1) Prepara el plan verificando validación estricta, licencias individuales y diccionario Wikidata.
 *   2) Sube primero las fotos aptas a Wikimedia Commons (guardando progreso foto a foto).
 *   3) Luego crea/actualiza el ítem en Wikidata enlazando P18 a la foto recién subida.
 *   4) En entornos reales (pruebas/producción) guarda URLs y QID en IndexedDB y marca la pieza como Exportada.
 *      En modo simulación nunca altera el registro real del museo.
 */
import {
  ETIQUETAS_ROL_ARCHIVO,
  LICENCIAS,
  aElementoWikidata,
  aPaginaCommons,
  aptitudDeLicencia,
  enlazarConWikidata,
  evaluarPublicacion,
  puedeTransicionar,
  transicionar,
  validarParaExportar,
  type DiccionarioWikidata,
  type Registro,
} from '../schema/index.ts';
import {
  guardarRegistro,
  guardarTrabajoPublicacion,
  obtenerOriginal,
  obtenerRegistro,
} from '../db/database.ts';
import { tituloRegistro } from '../ui/utilidades.ts';
import { subirArchivoACommons } from './commons-api.ts';
import {
  ENTORNOS_WIKIMEDIA,
  LIMITE_SUBIDAS_POR_LOTE,
  PAUSA_PRODUCCION_MS,
  PAUSA_PRUEBAS_MS,
  type ArchivoPublicacion,
  type ClientePublicacionWikimedia,
  type EntornoWikimedia,
  type SesionWikimedia,
  type TrabajoPublicacion,
} from './tipos.ts';
import { ErrorCaptchaWikidata, publicarEnWikidata } from './wikidata-api.ts';

const esperar = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Valida que el lote directo tenga menos de 50 subidas (fotos a Commons + fichas en Wikidata),
 * evitando ráfagas masivas que incumplan la política de bots de Wikimedia.
 */
export function validarLimiteLote(totalSubidas: number): { ok: boolean; maxPermitido: number; mensaje?: string } {
  if (totalSubidas > LIMITE_SUBIDAS_POR_LOTE) {
    return {
      ok: false,
      maxPermitido: LIMITE_SUBIDAS_POR_LOTE,
      mensaje: `El lote tiene ${totalSubidas} subidas (entre fotos y fichas de Wikidata). Por normas de uso responsable de Wikimedia, cada tanda directa debe tener menos de 50 subidas (máximo ${LIMITE_SUBIDAS_POR_LOTE}). Desmarca algunas piezas y súbelas en dos tandas, o descarga el paquete para cargas grandes.`,
    };
  }
  return { ok: true, maxPermitido: LIMITE_SUBIDAS_POR_LOTE };
}

export interface OpcionesPrepararTrabajo {
  entorno: EntornoWikimedia;
  incluirWikidata: boolean;
  diccionario?: DiccionarioWikidata;
}

/**
 * Construye un TrabajoPublicacion con el detalle exacto de qué archivos suben,
 * cuáles se excluyen por licencia/sensibilidad y si Wikidata aplica.
 */
export function prepararTrabajoPublicacion(
  registroBase: Registro,
  opciones: OpcionesPrepararTrabajo,
): TrabajoPublicacion {
  const validacion = validarParaExportar(registroBase);
  if (!validacion.ok) {
    throw new Error(`La pieza «${tituloRegistro(registroBase)}» no cumple requisitos para publicar.`);
  }

  const enlazado = opciones.diccionario
    ? enlazarConWikidata(registroBase, opciones.diccionario).registro
    : registroBase;
  const pub = evaluarPublicacion(enlazado);
  const ahora = new Date().toISOString();

  const archivos: ArchivoPublicacion[] = enlazado.archivos.map((a) => {
    const pagina = aPaginaCommons(enlazado, a);
    const licenciaNombre = a.licencia ? LICENCIAS[a.licencia.id].nombre : undefined;
    const aptoCommons = Boolean(a.licencia && aptitudDeLicencia(a.licencia.id).commons && pub.destinos.commons.apto);

    if (!aptoCommons) {
      const motivo = !pub.destinos.commons.apto
        ? pub.destinos.commons.motivos[0] ?? 'Bloqueado por sensibilidad o requisitos.'
        : !a.licencia
          ? 'Sin licencia confirmada.'
          : `Licencia «${LICENCIAS[a.licencia.id].nombre}» excluida de Wikimedia Commons.`;
      return {
        archivoId: a.id,
        rol: ETIQUETAS_ROL_ARCHIVO[a.rol],
        nombreOriginal: a.nombreOriginal,
        nombreCommonsSugerido: pagina.nombreArchivo,
        ...(licenciaNombre ? { licenciaNombre } : {}),
        estado: 'excluido',
        motivoExclusion: motivo,
      };
    }

    const hostDestino = ENTORNOS_WIKIMEDIA[opciones.entorno].commonsHost;
    const yaEnEsteDestino =
      Boolean(a.nombreCommons && a.urlCommons) &&
      opciones.entorno !== 'simulacion' &&
      (a.urlCommons!.includes(hostDestino) ||
        (opciones.entorno === 'pruebas' && a.urlCommons!.includes('commons.wikimedia.org')));

    if (yaEnEsteDestino) {
      return {
        archivoId: a.id,
        rol: ETIQUETAS_ROL_ARCHIVO[a.rol],
        nombreOriginal: a.nombreOriginal,
        nombreCommonsSugerido: pagina.nombreArchivo,
        ...(licenciaNombre ? { licenciaNombre } : {}),
        estado: 'duplicado_reutilizado',
        nombreCommonsFinal: a.nombreCommons,
        urlCommons: a.urlCommons,
      };
    }

    return {
      archivoId: a.id,
      rol: ETIQUETAS_ROL_ARCHIVO[a.rol],
      nombreOriginal: a.nombreOriginal,
      nombreCommonsSugerido: pagina.nombreArchivo,
      ...(licenciaNombre ? { licenciaNombre } : {}),
      estado: 'pendiente',
    };
  });

  const wikidataApto = opciones.incluirWikidata && pub.destinos.wikidata.apto;
  const elem = wikidataApto ? aElementoWikidata(enlazado) : undefined;

  return {
    id: crypto.randomUUID(),
    registroId: enlazado.id,
    ...(enlazado.numeroCatalogo ? { numeroCatalogo: enlazado.numeroCatalogo } : {}),
    titulo: tituloRegistro(enlazado),
    entorno: opciones.entorno,
    incluirWikidata: wikidataApto,
    estado: 'en_cola',
    archivos,
    wikidata: wikidataApto
      ? {
          estado: 'pendiente',
          ...(enlazado.enlaces.wikidataQid && opciones.entorno === 'produccion'
            ? { qid: enlazado.enlaces.wikidataQid }
            : {}),
          advertencias: elem?.advertencias ?? [],
        }
      : {
          estado: 'omitido',
          advertencias: opciones.incluirWikidata ? pub.destinos.wikidata.motivos : ['Omitido por elección curatorial.'],
        },
    creadoEn: ahora,
    actualizadoEn: ahora,
  };
}

/** Cliente simulado 100 % offline para demostración y verificación sin tocar Wikimedia. */
export function crearClienteSimulado(pausaMs = 260): ClientePublicacionWikimedia {
  let secuenciaQid = 900100;
  return {
    usuario: 'Simulador local (sin subir)',
    async subirArchivoCommons(entrada) {
      if (pausaMs > 0) await esperar(pausaMs);
      const limpio = entrada.nombreArchivo.replace(/_/g, ' ');
      return {
        estado: 'subido',
        nombreCommons: limpio,
        urlCommons: `${ENTORNOS_WIKIMEDIA.simulacion.commonsWikiUrl}File:${encodeURIComponent(limpio.replace(/ /g, '_'))}`,
      };
    },
    async publicarElementoWikidata(entrada) {
      if (pausaMs > 0) await esperar(pausaMs);
      const qid = entrada.qidExistente || `Q${secuenciaQid++}`;
      return {
        estado: entrada.qidExistente ? 'actualizado' : 'creado',
        qid,
        url: `${ENTORNOS_WIKIMEDIA.simulacion.wikidataWikiUrl}${qid}`,
      };
    },
  };
}

/** Cliente real conectado al puente sin estado OAuth 2.0. */
export function crearClienteWikimediaReal(
  sesion: SesionWikimedia,
  fetchFn: typeof fetch = fetch,
): ClientePublicacionWikimedia {
  return {
    usuario: sesion.usuario,
    subirArchivoCommons(entrada) {
      return subirArchivoACommons(sesion, entrada, fetchFn);
    },
    publicarElementoWikidata(entrada) {
      return publicarEnWikidata(sesion, entrada, fetchFn);
    },
  };
}

export interface OpcionesEjecucion {
  diccionario?: DiccionarioWikidata;
  /** Pausa entre peticiones para respetar los límites de tasa de Wikimedia (por defecto 450 ms). */
  pausaEntrePeticionesMs?: number;
  onProgreso?: (trabajo: TrabajoPublicacion) => void;
}

/**
 * Ejecuta o reanuda un trabajo de publicación.
 * Guarda cada avance en IndexedDB para soportar cortes de luz o internet sin duplicar pasos.
 */
export async function ejecutarTrabajoPublicacion(
  trabajoInicial: TrabajoPublicacion,
  cliente: ClientePublicacionWikimedia,
  opciones: OpcionesEjecucion = {},
): Promise<TrabajoPublicacion> {
  const pausa =
    opciones.pausaEntrePeticionesMs ??
    (trabajoInicial.entorno === 'produccion'
      ? PAUSA_PRODUCCION_MS
      : trabajoInicial.entorno === 'pruebas'
        ? PAUSA_PRUEBAS_MS
        : 120);
  const persistir = async (t: TrabajoPublicacion): Promise<TrabajoPublicacion> => {
    const actualizado = { ...t, actualizadoEn: new Date().toISOString() };
    await guardarTrabajoPublicacion(actualizado);
    opciones.onProgreso?.(actualizado);
    return actualizado;
  };

  let trabajo: TrabajoPublicacion = await persistir({
    ...trabajoInicial,
    estado: 'publicando',
    ultimoError: undefined,
  });

  const registroOriginal = await obtenerRegistro(trabajo.registroId);
  if (!registroOriginal) {
    return persistir({
      ...trabajo,
      estado: 'error',
      ultimoError: 'La pieza ya no existe en este dispositivo.',
    });
  }

  let registroEnMemoria: Registro = opciones.diccionario
    ? enlazarConWikidata(registroOriginal, opciones.diccionario).registro
    : structuredClone(registroOriginal);

  let huboError = false;

  // --- PASO 1: Wikimedia Commons (siempre primero) ---
  for (let i = 0; i < trabajo.archivos.length; i++) {
    const item = trabajo.archivos[i]!;
    if (item.estado === 'excluido' || item.estado === 'subido' || item.estado === 'duplicado_reutilizado') {
      // Si ya tenía resultado previo, reflejarlo en el registro en memoria para Wikidata P18
      if (item.nombreCommonsFinal) {
        registroEnMemoria = asignarCommonsAArchivo(registroEnMemoria, item.archivoId, item.nombreCommonsFinal, item.urlCommons);
      }
      continue;
    }

    trabajo = await persistir(actualizarArchivoEnTrabajo(trabajo, i, { estado: 'subiendo', error: undefined }));

    const archivoRegistro = registroEnMemoria.archivos.find((a) => a.id === item.archivoId);
    if (!archivoRegistro) {
      huboError = true;
      trabajo = await persistir(
        actualizarArchivoEnTrabajo(trabajo, i, {
          estado: 'error',
          error: 'No se encontró la metadata del archivo en el registro.',
        }),
      );
      continue;
    }

    const blob = await obtenerOriginal(item.archivoId);
    if (!blob && trabajo.entorno !== 'simulacion') {
      huboError = true;
      trabajo = await persistir(
        actualizarArchivoEnTrabajo(trabajo, i, {
          estado: 'error',
          error: 'Esta pieza de ejemplo no tiene archivo binario local. Adjunta la foto real en el paso «Fotos».',
        }),
      );
      continue;
    }

    try {
      const pagina = aPaginaCommons(registroEnMemoria, archivoRegistro);
      const blobEfectivo = blob ?? new Blob(['simulacion'], { type: archivoRegistro.mime });
      const res = await cliente.subirArchivoCommons({
        nombreArchivo: pagina.nombreArchivo,
        wikitexto: pagina.wikitexto,
        resumen: `Publicación desde Del cajón al dato abierto (${registroEnMemoria.numeroCatalogo ?? registroEnMemoria.id})`,
        blob: blobEfectivo,
        mime: archivoRegistro.mime,
        entorno: trabajo.entorno,
      });

      registroEnMemoria = asignarCommonsAArchivo(registroEnMemoria, item.archivoId, res.nombreCommons, res.urlCommons);

      // En entornos reales persistimos la URL de Commons inmediatamente para no perderla ante un corte.
      if (trabajo.entorno !== 'simulacion') {
        await guardarRegistro(registroEnMemoria);
      }

      trabajo = await persistir(
        actualizarArchivoEnTrabajo(trabajo, i, {
          estado: res.estado,
          nombreCommonsFinal: res.nombreCommons,
          urlCommons: res.urlCommons,
          error: undefined,
        }),
      );

      if (pausa > 0) await esperar(pausa);
    } catch (e) {
      huboError = true;
      const mensaje = e instanceof Error ? e.message : 'Error desconocido al subir a Wikimedia Commons.';
      trabajo = await persistir(
        actualizarArchivoEnTrabajo(trabajo, i, {
          estado: 'error',
          error: mensaje,
        }),
      );
    }
  }

  // Si falló algún archivo de Commons, detenemos antes de Wikidata para que P18 no apunte al vacío.
  if (huboError) {
    return persistir({
      ...trabajo,
      estado: 'error',
      ultimoError: 'Una o más fotos no se pudieron subir a Wikimedia Commons. Revisa el detalle y pulsa «Reintentar».',
    });
  }

  // --- PASO 2: Wikidata (enlazando P18 con la foto ya en Commons) ---
  if (trabajo.incluirWikidata && trabajo.wikidata.estado !== 'creado' && trabajo.wikidata.estado !== 'actualizado') {
    trabajo = await persistir({
      ...trabajo,
      wikidata: { ...trabajo.wikidata, estado: 'subiendo', error: undefined },
    });

    try {
      const elemento = aElementoWikidata(registroEnMemoria);
      const coleccionQid = registroEnMemoria.coleccion?.wikidataQid ?? registroEnMemoria.institucion?.wikidataQid;
      const resWd = await cliente.publicarElementoWikidata({
        ...(registroEnMemoria.enlaces.wikidataQid && trabajo.entorno === 'produccion'
          ? { qidExistente: registroEnMemoria.enlaces.wikidataQid }
          : {}),
        ...(registroEnMemoria.numeroCatalogo ? { numeroCatalogo: registroEnMemoria.numeroCatalogo } : {}),
        ...(coleccionQid ? { coleccionQid } : {}),
        etiquetas: elemento.etiquetas,
        descripciones: elemento.descripciones,
        declaraciones: elemento.declaraciones,
        resumen: `Publicación desde Del cajón al dato abierto (${registroEnMemoria.numeroCatalogo ?? registroEnMemoria.id})`,
        entorno: trabajo.entorno,
      });

      const qidAnterior = registroEnMemoria.enlaces.wikidataQid;
      registroEnMemoria = {
        ...registroEnMemoria,
        enlaces: {
          ...registroEnMemoria.enlaces,
          wikidataQid: trabajo.entorno === 'produccion' || !qidAnterior ? resWd.qid : qidAnterior,
        },
      };

      trabajo = await persistir({
        ...trabajo,
        wikidata: {
          ...trabajo.wikidata,
          estado: resWd.estado,
          qid: resWd.qid,
          url: resWd.url,
          urlManual: undefined,
          advertencias: elemento.advertencias,
          error: undefined,
        },
      });
    } catch (e) {
      if (e instanceof ErrorCaptchaWikidata) {
        return persistir({
          ...trabajo,
          estado: 'error',
          ultimoError: e.message,
          wikidata: {
            ...trabajo.wikidata,
            estado: 'requiere_captcha',
            urlManual: e.urlCreacionManual,
            error: e.message,
          },
        });
      }
      const mensaje = e instanceof Error ? e.message : 'Error desconocido al publicar en Wikidata.';
      return persistir({
        ...trabajo,
        estado: 'error',
        ultimoError: mensaje,
        wikidata: { ...trabajo.wikidata, estado: 'error', error: mensaje },
      });
    }
  }

  // --- PASO 3: Cerrar ciclo en el registro real (solo fuera de simulación) ---
  if (trabajo.entorno !== 'simulacion') {
    let revisionFinal = registroEnMemoria.revision;
    if (puedeTransicionar(revisionFinal.estado, 'exportado')) {
      const nota = trabajo.wikidata.qid
        ? `Publicado en Wikimedia (${trabajo.entorno}) · ${trabajo.wikidata.qid}`
        : `Publicado en Wikimedia Commons (${trabajo.entorno})`;
      revisionFinal = transicionar(revisionFinal, 'exportado', cliente.usuario, nota);
    }
    await guardarRegistro({ ...registroEnMemoria, revision: revisionFinal });
  }

  return persistir({
    ...trabajo,
    estado: 'completado',
    ultimoError: undefined,
    completadoEn: new Date().toISOString(),
  });
}

/**
 * Permite cerrar un trabajo en Sitio de pruebas cuando todas sus fotos ya subieron a test.wikipedia.org
 * pero el usuario decide omitir la creación manual con captcha en test.wikidata.org.
 */
export async function completarPruebaSoloFotos(trabajo: TrabajoPublicacion): Promise<TrabajoPublicacion> {
  const ahora = new Date().toISOString();
  const actualizado: TrabajoPublicacion = {
    ...trabajo,
    estado: 'completado',
    ultimoError: undefined,
    completadoEn: ahora,
    actualizadoEn: ahora,
    wikidata: {
      ...trabajo.wikidata,
      estado: 'omitido',
      urlManual: undefined,
      error: undefined,
      advertencias: ['Ficha omitida en pruebas (test.wikidata.org exigió captcha humano).'],
    },
  };
  await guardarTrabajoPublicacion(actualizado);
  return actualizado;
}

function actualizarArchivoEnTrabajo(
  trabajo: TrabajoPublicacion,
  indice: number,
  cambios: Partial<ArchivoPublicacion>,
): TrabajoPublicacion {
  return {
    ...trabajo,
    archivos: trabajo.archivos.map((a, idx) => (idx === indice ? { ...a, ...cambios } : a)),
  };
}

function asignarCommonsAArchivo(
  registro: Registro,
  archivoId: string,
  nombreCommons: string,
  urlCommons?: string,
): Registro {
  return {
    ...registro,
    archivos: registro.archivos.map((a) =>
      a.id === archivoId ? { ...a, nombreCommons, ...(urlCommons ? { urlCommons } : {}) } : a,
    ),
  };
}
