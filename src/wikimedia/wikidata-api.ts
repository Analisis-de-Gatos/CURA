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

/** Comprueba si ya existe un elemento con ese número de inventario (P217) y colección (P195). */
export async function buscarExistenteWikidata(
  sesion: SesionWikimedia,
  numeroCatalogo?: string,
  coleccionQid?: string,
  fetchFn: typeof fetch = fetch,
): Promise<string | null> {
  if (!numeroCatalogo) return null;
  const filtroP217 = `haswbstatement:P217=${numeroCatalogo.replace(/\s+/g, '')}`;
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

async function obtenerCsrfTokenWikidata(sesion: SesionWikimedia, fetchFn: typeof fetch): Promise<string> {
  const params = new URLSearchParams({
    action: 'query',
    meta: 'tokens|userinfo',
    type: 'csrf',
    format: 'json',
    formatversion: '2',
  });
  const data = (await llamarWikidata(sesion, params, fetchFn)) as {
    query?: {
      tokens?: { csrftoken?: string };
      userinfo?: { anon?: boolean; name?: string };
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
  return token;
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
  const qidPrevio = esPruebas
    ? undefined
    : entrada.qidExistente || (await buscarExistenteWikidata(sesion, entrada.numeroCatalogo, entrada.coleccionQid, fetchFn)) || undefined;

  const csrf = await obtenerCsrfTokenWikidata(sesion, fetchFn);
  const payloadCompleto = construirPayloadWbeditentity(entrada);
  // En test.wikidata.org los identificadores P/Q difieren de Wikidata real (p. ej. P18 es fecha, P31 es URL),
  // por lo que en pruebas publicamos etiquetas y descripciones para validar el flujo real sin choques de esquema.
  const payload = esPruebas
    ? { labels: payloadCompleto.labels, descriptions: payloadCompleto.descriptions }
    : payloadCompleto;

  const params = new URLSearchParams({
    action: 'wbeditentity',
    format: 'json',
    formatversion: '2',
    maxlag: '5',
    summary: entrada.resumen,
    token: csrf,
    data: JSON.stringify(payload),
  });
  if (qidPrevio) params.set('id', qidPrevio);
  else params.set('new', 'item');

  const data = (await llamarWikidata(sesion, params, fetchFn)) as {
    entity?: { id?: string };
    error?: { info?: string };
  };

  if (data.error || !data.entity?.id) {
    throw new Error(data.error?.info || 'Wikidata no devolvió un identificador QID al guardar.');
  }

  const wikiBase = ENTORNOS_WIKIMEDIA[sesion.entorno].wikidataWikiUrl;
  return {
    estado: qidPrevio ? 'actualizado' : 'creado',
    qid: data.entity.id,
    url: `${wikiBase}${data.entity.id}`,
  };
}
