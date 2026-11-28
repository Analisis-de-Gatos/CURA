/**
 * Cliente de Wikimedia Commons vía MediaWiki Action API (a través del puente sin estado).
 * - Calcula huella SHA-1 del archivo para detectar duplicados antes de subir.
 * - Solicita token CSRF fresco y sube con `action=upload` incluyendo wikitexto y licencias.
 */
import { ENTORNOS_WIKIMEDIA, type EntradaSubidaCommons, type ResultadoSubidaCommons, type SesionWikimedia } from './tipos.ts';

export async function calcularSha1Hex(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const hash = await crypto.subtle.digest('SHA-1', buffer);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

interface RespuestaAllImages {
  query?: {
    allimages?: Array<{
      name: string;
      descriptionurl?: string;
      url?: string;
    }>;
  };
  error?: { code?: string; info?: string };
}

interface RespuestaTokens {
  query?: {
    tokens?: { csrftoken?: string };
    userinfo?: { anon?: boolean; name?: string };
  };
  error?: { code?: string; info?: string };
}

interface RespuestaUpload {
  upload?: {
    result: 'Success' | 'Warning' | 'Continue';
    filename?: string;
    imageinfo?: { descriptionurl?: string; url?: string };
    warnings?: {
      duplicate?: string[];
      exists?: string;
      wasdeleted?: string;
      [k: string]: unknown;
    };
  };
  error?: { code?: string; info?: string };
}

async function llamarCommonsForm(
  sesion: SesionWikimedia,
  params: URLSearchParams,
  fetchFn: typeof fetch,
): Promise<unknown> {
  const apiUrl = `${ENTORNOS_WIKIMEDIA[sesion.entorno].commonsApiUrl}?crossorigin=`;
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
      ?? `Error HTTP ${resp.status} al consultar Wikimedia Commons.`;
    throw new Error(msg);
  }
  return json;
}

/** Busca en Commons si ya existe un archivo idéntico por su huella SHA-1. */
export async function buscarDuplicadoCommonsPorSha1(
  sesion: SesionWikimedia,
  sha1Hex: string,
  fetchFn: typeof fetch = fetch,
): Promise<ResultadoSubidaCommons | null> {
  const params = new URLSearchParams({
    action: 'query',
    list: 'allimages',
    aisha1: sha1Hex,
    aiprop: 'url|sha1',
    ailimit: '1',
    format: 'json',
    formatversion: '2',
  });
  const data = (await llamarCommonsForm(sesion, params, fetchFn)) as RespuestaAllImages;
  if (data.error) throw new Error(data.error.info || 'Error al comprobar duplicados en Commons.');
  const existente = data.query?.allimages?.[0];
  if (!existente?.name) return null;
  const wikiBase = ENTORNOS_WIKIMEDIA[sesion.entorno].commonsWikiUrl;
  return {
    estado: 'duplicado_reutilizado',
    nombreCommons: existente.name.replace(/_/g, ' '),
    urlCommons: existente.descriptionurl || `${wikiBase}File:${encodeURIComponent(existente.name)}`,
  };
}

async function obtenerCsrfTokenCommons(sesion: SesionWikimedia, fetchFn: typeof fetch): Promise<string> {
  const params = new URLSearchParams({
    action: 'query',
    meta: 'tokens|userinfo',
    type: 'csrf',
    format: 'json',
    formatversion: '2',
  });
  const data = (await llamarCommonsForm(sesion, params, fetchFn)) as RespuestaTokens;
  const host = ENTORNOS_WIKIMEDIA[sesion.entorno].commonsHost;
  const token = data.query?.tokens?.csrftoken;
  if (data.query?.userinfo?.anon || token === '+\\') {
    throw new Error(
      `Tu cuenta (${sesion.usuario}) todavía no está activada en ${host}. Abre https://${host}/wiki/Special:UserLogin una sola vez con tu cuenta de Wikimedia y luego pulsa «Continuar subida».`,
    );
  }
  if (!token) throw new Error(data.error?.info || 'No se pudo obtener el token CSRF de Wikimedia.');
  return token;
}

/**
 * Sube una imagen a Wikimedia Commons con verificación previa por SHA-1.
 * Si Commons indica que el archivo ya existe con idéntico contenido, lo reutiliza sin fallar.
 */
export async function subirArchivoACommons(
  sesion: SesionWikimedia,
  entrada: EntradaSubidaCommons,
  fetchFn: typeof fetch = fetch,
): Promise<ResultadoSubidaCommons> {
  // 1. Deduplicación previa por huella SHA-1
  const sha1 = await calcularSha1Hex(entrada.blob);
  const duplicado = await buscarDuplicadoCommonsPorSha1(sesion, sha1, fetchFn);
  if (duplicado) return duplicado;

  // 2. Token CSRF fresco
  const csrf = await obtenerCsrfTokenCommons(sesion, fetchFn);

  // 3. Subida multipart vía MediaWiki Action API
  const form = new FormData();
  form.append('action', 'upload');
  form.append('format', 'json');
  form.append('formatversion', '2');
  form.append('maxlag', '5');
  form.append('filename', entrada.nombreArchivo);
  form.append('text', entrada.wikitexto);
  form.append('comment', entrada.resumen);
  form.append('token', csrf);
  form.append('file', entrada.blob, entrada.nombreArchivo);

  const apiUrl = `${ENTORNOS_WIKIMEDIA[sesion.entorno].commonsApiUrl}?crossorigin=`;
  const resp = await fetchFn(apiUrl, {
    method: 'POST',
    headers: { Authorization: `Bearer ${sesion.accessToken}` },
    body: form,
  });

  const data = (await resp.json().catch(() => ({}))) as RespuestaUpload;
  if (!resp.ok || data.error) {
    throw new Error(data.error?.info || `Wikimedia Commons rechazó la subida (HTTP ${resp.status}).`);
  }

  const wikiBase = ENTORNOS_WIKIMEDIA[sesion.entorno].commonsWikiUrl;
  const upload = data.upload;
  if (!upload) throw new Error('Respuesta inesperada de Wikimedia Commons al subir el archivo.');

  if (upload.result === 'Success' && upload.filename) {
    const limpio = upload.filename.replace(/_/g, ' ');
    return {
      estado: 'subido',
      nombreCommons: limpio,
      urlCommons: upload.imageinfo?.descriptionurl || `${wikiBase}File:${encodeURIComponent(limpio.replace(/ /g, '_'))}`,
    };
  }

  if (upload.result === 'Warning' && upload.warnings?.duplicate?.length) {
    const nombreDup = upload.warnings.duplicate[0]!.replace(/_/g, ' ');
    return {
      estado: 'duplicado_reutilizado',
      nombreCommons: nombreDup,
      urlCommons: `${wikiBase}File:${encodeURIComponent(nombreDup.replace(/ /g, '_'))}`,
    };
  }

  if (upload.result === 'Warning' && upload.warnings?.exists) {
    throw new Error(
      `Ya existe un archivo llamado «${upload.warnings.exists}» en Commons con otro contenido. Cambia el número de catálogo o nombre sugerido.`,
    );
  }

  const detalles = upload.warnings ? Object.keys(upload.warnings).join(', ') : upload.result;
  throw new Error(`Wikimedia Commons devolvió una advertencia antes de guardar (${detalles}).`);
}
