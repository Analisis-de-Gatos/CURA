/**
 * Cliente de Wikidata vía Wikibase Action API (`wbeditentity`).
 * - Convierte las declaraciones neutras del esquema al formato JSON exacto de Wikibase.
 * - Busca duplicados previos por número de inventario (P217) para actualizar en lugar de duplicar.
 */
import type { Declaracion, ValorWikidata } from '../schema/index.ts';
import {
  ENTORNOS_WIKIMEDIA,
  type EntradaPublicacionWikidata,
  type ResultadoPublicacionWikidata,
  type SesionWikimedia,
} from './tipos.ts';

interface SnakWikibase {
  snaktype: 'value';
  property: string;
  datavalue: {
    type: string;
    value: unknown;
  };
}

interface ClaimWikibase {
  mainsnak: SnakWikibase;
  type: 'statement';
  rank: 'normal';
  qualifiers?: Record<string, SnakWikibase[]>;
}

const PRECISION_FECHA = { anio: 9, mes: 10, dia: 11 } as const;

function formatearTiempoWikibase(valor: string, precision: 'anio' | 'mes' | 'dia'): string {
  if (precision === 'anio') return `+${valor.slice(0, 4)}-00-00T00:00:00Z`;
  if (precision === 'mes') return `+${valor.slice(0, 7)}-00T00:00:00Z`;
  return `+${valor.slice(0, 10)}T00:00:00Z`;
}

/** Convierte un ValorWikidata del esquema a un Snak JSON de Wikibase; devuelve null si está pendiente. */
export function valorASnakWikibase(propiedad: string, valor: ValorWikidata): SnakWikibase | null {
  switch (valor.tipo) {
    case 'pendiente':
      return null;
    case 'item': {
      const numericId = Number(valor.qid.replace(/^Q/i, ''));
      if (!Number.isInteger(numericId) || numericId <= 0) return null;
      return {
        snaktype: 'value',
        property: propiedad,
        datavalue: {
          type: 'wikibase-entityid',
          value: { 'entity-type': 'item', 'numeric-id': numericId, id: `Q${numericId}` },
        },
      };
    }
    case 'texto':
      return {
        snaktype: 'value',
        property: propiedad,
        datavalue: { type: 'string', value: valor.valor },
      };
    case 'commons':
      return {
        snaktype: 'value',
        property: propiedad,
        datavalue: { type: 'string', value: valor.archivo },
      };
    case 'monolingue':
      return {
        snaktype: 'value',
        property: propiedad,
        datavalue: { type: 'monolingualtext', value: { text: valor.texto, language: valor.idioma } },
      };
    case 'fecha':
      return {
        snaktype: 'value',
        property: propiedad,
        datavalue: {
          type: 'time',
          value: {
            time: formatearTiempoWikibase(valor.valor, valor.precision),
            timezone: 0,
            before: 0,
            after: 0,
            precision: PRECISION_FECHA[valor.precision],
            calendarmodel: 'http://www.wikidata.org/entity/Q1985727',
          },
        },
      };
    case 'cantidad':
      return {
        snaktype: 'value',
        property: propiedad,
        datavalue: {
          type: 'quantity',
          value: {
            amount: valor.cantidad >= 0 ? `+${valor.cantidad}` : `${valor.cantidad}`,
            unit: `http://www.wikidata.org/entity/${valor.unidadQid}`,
          },
        },
      };
    case 'coordenadas':
      return {
        snaktype: 'value',
        property: propiedad,
        datavalue: {
          type: 'globecoordinate',
          value: {
            latitude: valor.latitud,
            longitude: valor.longitud,
            altitude: null,
            precision: 0.0001,
            globe: 'http://www.wikidata.org/entity/Q2',
          },
        },
      };
  }
}

/** Construye el payload `data` para `action=wbeditentity` omitiendo declaraciones pendientes. */
export function construirPayloadWbeditentity(entrada: Pick<EntradaPublicacionWikidata, 'etiquetas' | 'descripciones' | 'declaraciones'>): {
  labels: Record<string, { language: string; value: string }>;
  descriptions: Record<string, { language: string; value: string }>;
  claims: ClaimWikibase[];
} {
  const labels: Record<string, { language: string; value: string }> = {};
  for (const [lang, value] of Object.entries(entrada.etiquetas)) {
    if (value.trim()) labels[lang] = { language: lang, value: value.trim() };
  }

  const descriptions: Record<string, { language: string; value: string }> = {};
  for (const [lang, value] of Object.entries(entrada.descripciones)) {
    if (value.trim()) descriptions[lang] = { language: lang, value: value.trim() };
  }

  const claims: ClaimWikibase[] = [];
  for (const dec of entrada.declaraciones) {
    const mainsnak = valorASnakWikibase(dec.propiedad, dec.valor);
    if (!mainsnak) continue;
    const claim: ClaimWikibase = { mainsnak, type: 'statement', rank: 'normal' };

    if (dec.calificadores?.length) {
      const qualifiers: Record<string, SnakWikibase[]> = {};
      for (const cal of dec.calificadores) {
        const snak = valorASnakWikibase(cal.propiedad, cal.valor);
        if (!snak) continue;
        (qualifiers[cal.propiedad] ??= []).push(snak);
      }
      if (Object.keys(qualifiers).length > 0) claim.qualifiers = qualifiers;
    }

    claims.push(claim);
  }

  return { labels, descriptions, claims };
}

async function llamarWikidata(
  sesion: SesionWikimedia,
  params: URLSearchParams,
  fetchFn: typeof fetch,
): Promise<unknown> {
  const apiUrl = `${ENTORNOS_WIKIMEDIA[sesion.entorno].wikidataApiUrl}?crossorigin=`;
  const resp = await fetchFn(apiUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${sesion.accessToken}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params.toString(),
  });
  const json = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const msg = (json as { error?: { info?: string }; message?: string }).error?.info
      ?? (json as { message?: string }).message
      ?? `Error HTTP ${resp.status} al consultar Wikidata.`;
    throw new Error(msg);
  }
  return json;
}

interface ErrorWikibaseApi {
  code?: string;
  info?: string;
  captcha?: { type?: string; key?: string; error?: string };
  messages?: Array<{
    name?: string;
    parameters?: unknown[];
    html?: { '*'?: string } | string;
  }>;
}

/**
 * Error específico cuando MediaWiki ConfirmEdit exige resolver hCaptcha humano
 * (activo vía API en test.wikidata.org para cuentas nuevas sin permiso `skipcaptcha`).
 */
export class ErrorCaptchaWikidata extends Error {
  readonly urlCreacionManual: string;
  readonly host: string;

  constructor(mensaje: string, urlCreacionManual: string, host: string) {
    super(mensaje);
    this.name = 'ErrorCaptchaWikidata';
    this.urlCreacionManual = urlCreacionManual;
    this.host = host;
  }
}

/** Construye un enlace directo a Special:NewItem con idioma, etiqueta y descripción prellenadas. */
export function construirUrlNuevoElementoWikidata(
  entorno: Exclude<SesionWikimedia['entorno'], never>,
  etiquetas: Record<string, string>,
  descripciones: Record<string, string>,
): string {
  const wikiBase = ENTORNOS_WIKIMEDIA[entorno].wikidataWikiUrl;
  const idioma = etiquetas.es ? 'es' : Object.keys(etiquetas)[0] || 'es';
  const label = (etiquetas[idioma] ?? '').trim();
  const description = (descripciones[idioma] ?? descripciones.es ?? '').trim();
  const qs = new URLSearchParams({ lang: idioma });
  if (label) qs.set('label', label);
  if (description) qs.set('description', description);
  return `${wikiBase}Special:NewItem?${qs.toString()}`;
}

/** Comprueba si ya existe un elemento con ese número de inventario (P217) y colección (P195). */
export async function buscarExistenteWikidata(
  sesion: SesionWikimedia,
  numeroCatalogo?: string,
  coleccionQid?: string,
  fetchFn: typeof fetch = fetch,
): Promise<string | null> {
  if (!numeroCatalogo) return null;
  const limpio = numeroCatalogo.trim();
  const valorP217 = /\s/.test(limpio) ? `"${limpio.replace(/"/g, '')}"` : limpio;
  const filtroP217 = `haswbstatement:P217=${valorP217}`;
  const srsearch = coleccionQid ? `${filtroP217} haswbstatement:P195=${coleccionQid}` : filtroP217;

  const params = new URLSearchParams({
    action: 'query',
    list: 'search',
    srnamespace: '0',
    srlimit: '1',
    srsearch,
    format: 'json',
    formatversion: '2',
  });
  const data = (await llamarWikidata(sesion, params, fetchFn)) as {
    query?: { search?: Array<{ title?: string }> };
  };
  const candidato = data.query?.search?.[0]?.title;
  return candidato && /^Q\d+$/.test(candidato) ? candidato : null;
}

/**
 * Busca un elemento por coincidencia exacta de etiqueta:
 * 1) Revisa primero las contribuciones recientes del usuario en espacio de nombres 0 (SQL inmediato, sin demora de índice).
 * 2) Como respaldo consulta `wbsearchentities`.
 */
export async function buscarPorEtiquetaWikidata(
  sesion: SesionWikimedia,
  etiqueta: string,
  idioma = 'es',
  fetchFn: typeof fetch = fetch,
): Promise<ResultadoPublicacionWikidata | null> {
  const buscada = etiqueta.trim();
  if (!buscada) return null;
  const objetivo = buscada.toLowerCase();
  const wikiBase = ENTORNOS_WIKIMEDIA[sesion.entorno].wikidataWikiUrl;

  // 1. Consulta directa a contribuciones recientes del usuario + wbgetentities (instantánea, sin espera de CirrusSearch).
  if (sesion.usuario && sesion.usuario !== 'Usuario Wikimedia') {
    try {
      const ucParams = new URLSearchParams({
        action: 'query',
        list: 'usercontribs',
        ucuser: sesion.usuario,
        ucnamespace: '0',
        uclimit: '25',
        ucprop: 'title',
        format: 'json',
        formatversion: '2',
      });
      const ucData = (await llamarWikidata(sesion, ucParams, fetchFn)) as {
        query?: { usercontribs?: Array<{ title?: string }> };
      };
      const qids = Array.from(
        new Set(
          (ucData.query?.usercontribs ?? [])
            .map((c) => c.title)
            .filter((t): t is string => Boolean(t && /^Q\d+$/.test(t))),
        ),
      );
      if (qids.length > 0) {
        const entParams = new URLSearchParams({
          action: 'wbgetentities',
          ids: qids.join('|'),
          props: 'labels',
          languages: idioma,
          format: 'json',
          formatversion: '2',
        });
        const entData = (await llamarWikidata(sesion, entParams, fetchFn)) as {
          entities?: Record<string, { id?: string; labels?: Record<string, { value?: string }> }>;
        };
        for (const qid of qids) {
          const val = entData.entities?.[qid]?.labels?.[idioma]?.value?.trim().toLowerCase();
          if (val === objetivo) {
            return { estado: 'creado', qid, url: `${wikiBase}${qid}` };
          }
        }
      }
    } catch {
      // Continuar al respaldo con wbsearchentities.
    }
  }

  // 2. Respaldo por índice de búsqueda de Wikibase.
  try {
    const params = new URLSearchParams({
      action: 'wbsearchentities',
      search: buscada,
      language: idioma,
      strictlanguage: '1',
      type: 'item',
      limit: '5',
      format: 'json',
      formatversion: '2',
    });
    const data = (await llamarWikidata(sesion, params, fetchFn)) as {
      search?: Array<{ id?: string; label?: string; match?: { text?: string } }>;
    };
    const match = (data.search ?? []).find(
      (item) =>
        item.id &&
        /^Q\d+$/.test(item.id) &&
        ((item.label ?? '').trim().toLowerCase() === objetivo ||
          (item.match?.text ?? '').trim().toLowerCase() === objetivo),
    );
    if (!match?.id) return null;
    return {
      estado: 'creado',
      qid: match.id,
      url: `${wikiBase}${match.id}`,
    };
  } catch {
    return null;
  }
}

/**
 * Extrae el QID existente cuando Wikibase informa `wikibase-validator-label-with-description-conflict`
 * (p. ej. `Item Q255107 already has label "..." associated with language code es, using the same description text.`).
 */
function extraerQidDeConflictoEtiqueta(error: ErrorWikibaseApi): string | null {
  const conflicto = error.messages?.find((m) => m.name === 'wikibase-validator-label-with-description-conflict');
  if (conflicto) {
    const params = Array.isArray(conflicto.parameters) ? conflicto.parameters : [];
    for (const p of params) {
      const match = String(p).match(/\b(Q\d+)\b/);
      if (match?.[1]) return match[1];
    }
    const html = typeof conflicto.html === 'string' ? conflicto.html : conflicto.html?.['*'] ?? '';
    const matchHtml = html.match(/\b(Q\d+)\b/);
    if (matchHtml?.[1]) return matchHtml[1];
  }
  const texto = describirErrorWikidata(error);
  const matchTexto = texto.match(/Item\s+(Q\d+)\s+already has label/i);
  return matchTexto?.[1] ?? null;
}

async function obtenerCsrfTokenWikidata(
  sesion: SesionWikimedia,
  fetchFn: typeof fetch,
): Promise<{ token: string; puedeSaltarCaptcha: boolean }> {
  const params = new URLSearchParams({
    action: 'query',
    meta: 'tokens|userinfo',
    uiprop: 'rights',
    type: 'csrf',
    format: 'json',
    formatversion: '2',
  });
  const data = (await llamarWikidata(sesion, params, fetchFn)) as {
    query?: {
      tokens?: { csrftoken?: string };
      userinfo?: { anon?: boolean; name?: string; rights?: string[] };
    };
    error?: { info?: string };
  };
  const host = ENTORNOS_WIKIMEDIA[sesion.entorno].wikidataHost;
  const token = data.query?.tokens?.csrftoken;
  if (data.query?.userinfo?.anon || token === '+\\') {
    throw new Error(
      `Tu cuenta (${sesion.usuario}) todavía no está activada en ${host}. Abre https://${host}/wiki/Special:UserLogin una sola vez con tu cuenta de Wikimedia y luego pulsa «Continuar subida».`,
    );
  }
  if (!token) throw new Error(data.error?.info || 'No se pudo obtener el token CSRF de Wikidata.');
  const rights = data.query?.userinfo?.rights ?? [];
  return { token, puedeSaltarCaptcha: rights.includes('skipcaptcha') };
}

function esErrorDeCaptcha(error: ErrorWikibaseApi, esPruebas: boolean, puedeSaltarCaptcha: boolean): boolean {
  if (error.captcha) return true;
  if (error.messages?.some((m) => /captcha|confirmedit/i.test(m.name ?? ''))) return true;
  // En test.wikidata.org (T440845), wmgEnableHCaptchaForAllAPIEdits bloquea wbeditentity para cuentas
  // sin `skipcaptcha` devolviendo `failed-save` («The save has failed.»).
  if (esPruebas && !puedeSaltarCaptcha && error.code === 'failed-save') return true;
  return false;
}

function describirErrorWikidata(error: ErrorWikibaseApi): string {
  if (error.code === 'ratelimited') {
    return 'Wikimedia pidió hacer una pausa breve (límite de cuentas nuevas: ~5 ediciones por minuto). Espera 60 segundos y pulsa «Continuar subida».';
  }
  if (error.code === 'maxlag') {
    return 'Los servidores de Wikidata están ocupados temporalmente. Espera unos segundos y pulsa «Continuar subida».';
  }
  if (error.code === 'mwoauth-invalid-authorization') {
    return 'Tu sesión de Wikimedia venció. Pulsa «Cerrar sesión», vuelve a conectar tu cuenta y reintenta.';
  }
  const primerDetalle = error.messages?.find((m) => m.name && m.name !== 'wikibase-api-failed-save');
  if (primerDetalle) {
    const html = typeof primerDetalle.html === 'string' ? primerDetalle.html : primerDetalle.html?.['*'];
    const limpio = html?.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    if (limpio) return limpio;
    if (primerDetalle.name) return `${error.info ?? 'No se pudo guardar en Wikidata.'} (${primerDetalle.name})`;
  }
  return error.info || 'Wikidata no devolvió un identificador QID al guardar.';
}

/**
 * Crea o actualiza un elemento en Wikidata (o test.wikidata.org) mediante `action=wbeditentity`.
 * Deduplica automáticamente antes de crear uno nuevo.
 */
export async function publicarEnWikidata(
  sesion: SesionWikimedia,
  entrada: EntradaPublicacionWikidata,
  fetchFn: typeof fetch = fetch,
): Promise<ResultadoPublicacionWikidata> {
  const esPruebas = sesion.entorno === 'pruebas';
  const payloadCompleto = construirPayloadWbeditentity(entrada);

  // En pruebas, si la persona ya creó la ficha en Special:NewItem (tras el captcha de test.wikidata.org),
  // la detectamos automáticamente por su etiqueta exacta y devolvemos su QID real.
  if (esPruebas) {
    const etiquetaEs = payloadCompleto.labels.es?.value ?? Object.values(payloadCompleto.labels)[0]?.value;
    if (etiquetaEs) {
      const creadaManualmente = await buscarPorEtiquetaWikidata(sesion, etiquetaEs, 'es', fetchFn);
      if (creadaManualmente) return creadaManualmente;
    }
  }

  const qidPrevio = esPruebas
    ? undefined
    : entrada.qidExistente || (await buscarExistenteWikidata(sesion, entrada.numeroCatalogo, entrada.coleccionQid, fetchFn)) || undefined;

  const { token: csrf, puedeSaltarCaptcha } = await obtenerCsrfTokenWikidata(sesion, fetchFn);
  // En test.wikidata.org los identificadores P/Q difieren de Wikidata real (p. ej. P18 es fecha, P31 es URL),
  // por lo que en pruebas publicamos etiquetas y descripciones para validar el flujo real sin choques de esquema.
  const payload = esPruebas
    ? { labels: payloadCompleto.labels, descriptions: payloadCompleto.descriptions }
    : payloadCompleto;

  // Según Manual:Maxlag_parameter de MediaWiki, las ediciones interactivas iniciadas por una persona
  // en el navegador (no bots desatendidos) deben omitir `maxlag` para no quedar bloqueadas por picos
  // de replicación de WDQS (query-main.wikidata.org) mientras la base principal está operativa.
  const params = new URLSearchParams({
    action: 'wbeditentity',
    format: 'json',
    formatversion: '2',
    summary: entrada.resumen,
    token: csrf,
    data: JSON.stringify(payload),
  });
  if (qidPrevio) params.set('id', qidPrevio);
  else params.set('new', 'item');

  const data = (await llamarWikidata(sesion, params, fetchFn)) as {
    entity?: { id?: string };
    error?: ErrorWikibaseApi;
  };

  if (data.error || !data.entity?.id) {
    const err = data.error ?? {};
    const qidConflicto = extraerQidDeConflictoEtiqueta(err);
    if (qidConflicto && esPruebas) {
      const wikiBase = ENTORNOS_WIKIMEDIA[sesion.entorno].wikidataWikiUrl;
      return {
        estado: 'creado',
        qid: qidConflicto,
        url: `${wikiBase}${qidConflicto}`,
      };
    }
    const host = ENTORNOS_WIKIMEDIA[sesion.entorno].wikidataHost;
    if (esErrorDeCaptcha(err, esPruebas, puedeSaltarCaptcha)) {
      const urlManual = construirUrlNuevoElementoWikidata(sesion.entorno, entrada.etiquetas, entrada.descripciones);
      const mensaje = esPruebas
        ? `${host} exige resolver su captcha humano para crear fichas desde cuentas nuevas (en Wikidata real esto no ocurre). Abre el enlace prellenado, completa el captcha en Wikimedia y luego pulsa «Ya la creé, verificar».`
        : `${host} solicitó una verificación captcha antes de guardar esta ficha. Ábrela en Wikimedia para completarla.`;
      throw new ErrorCaptchaWikidata(mensaje, urlManual, host);
    }
    throw new Error(describirErrorWikidata(err));
  }

  const wikiBase = ENTORNOS_WIKIMEDIA[sesion.entorno].wikidataWikiUrl;
  return {
    estado: qidPrevio ? 'actualizado' : 'creado',
    qid: data.entity.id,
    url: `${wikiBase}${data.entity.id}`,
  };
}
