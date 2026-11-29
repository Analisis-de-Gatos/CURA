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
    userinfo?: { anon?: boolean; name?: string; editcount?: number };
  };
  error?: { code?: string; info?: string };
}

interface RespuestaImageInfo {
  query?: {
    pages?: Array<{
      title?: string;
      imageinfo?: Array<{ user?: string; descriptionurl?: string }>;
    }>;
  };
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

/** Tope de AbuseFilter #162 («0 copyvios») en test.wikipedia.org para cuentas con < 10 ediciones. */
const LIMITE_PRUEBAS_BYTES = 95_000;
const OBJETIVO_PRUEBAS_BYTES = 88_000;

/**
 * Reduce una imagen en memoria (sin alterar el original en IndexedDB) para cumplir el filtro
 * anti-copyvio de 100 KB que test.wikipedia.org aplica a cuentas nuevas (< 10 ediciones).
 * Nunca se invoca en publicación real (commons.wikimedia.org).
 */
export async function optimizarImagenParaPruebas(blob: Blob, limiteBytes = OBJETIVO_PRUEBAS_BYTES): Promise<Blob> {
  if (blob.size <= limiteBytes || !blob.type.startsWith('image/')) return blob;
  if (typeof document === 'undefined' || typeof createImageBitmap !== 'function') return blob;

  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await createImageBitmap(blob);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return blob;

    const escalas = [1200, 900, 720, 560, 420, 320];
    const calidades = [0.8, 0.68, 0.56, 0.44, 0.34];
    let mejor: Blob = blob;

    for (const ladoMax of escalas) {
      const factor = Math.min(1, ladoMax / Math.max(bitmap.width, bitmap.height, 1));
      const ancho = Math.max(1, Math.round(bitmap.width * factor));
      const alto = Math.max(1, Math.round(bitmap.height * factor));
      canvas.width = ancho;
      canvas.height = alto;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, ancho, alto);
      ctx.drawImage(bitmap, 0, 0, ancho, alto);

      for (const calidad of calidades) {
        const candidato = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), 'image/jpeg', calidad),
        );
        if (!candidato) continue;
        if (candidato.size < mejor.size) mejor = candidato;
        if (candidato.size <= limiteBytes) return candidato;
      }
    }

    return mejor;
  } catch {
    return blob;
  } finally {
    bitmap?.close();
  }
}

function traducirErrorCommons(error: { code?: string; info?: string } | undefined, status: number): string {
  const code = error?.code ?? '';
  const info = error?.info ?? '';
  if (code === 'ratelimited') {
    return 'Wikimedia pidió hacer una pausa breve (límite de cuentas nuevas: ~5 subidas por minuto). Espera 60 segundos y pulsa «Continuar subida».';
  }
  if (code === 'maxlag') {
    return 'Los servidores de Wikimedia están ocupados en este momento. Espera unos segundos y pulsa «Continuar subida».';
  }
  if (code === 'mwoauth-invalid-authorization' || status === 401) {
    return 'Tu sesión de Wikimedia venció. Pulsa «Cerrar sesión», vuelve a conectar tu cuenta y reintenta.';
  }
  if (code === 'abusefilter-disallowed' && /0 copyvios/i.test(info)) {
    return 'El sitio de pruebas (test.wikipedia.org) rechaza imágenes mayores a 100 KB en cuentas con menos de 10 ediciones. No fue posible reducir más este archivo; en Publicación real (commons.wikimedia.org) no existe este límite.';
  }
  return info || `Wikimedia Commons rechazó la subida (HTTP ${status}).`;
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

async function obtenerCsrfTokenCommons(
  sesion: SesionWikimedia,
  fetchFn: typeof fetch,
): Promise<{ token: string; editcount: number }> {
  const params = new URLSearchParams({
    action: 'query',
    meta: 'tokens|userinfo',
    uiprop: 'editcount',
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
  return { token, editcount: data.query?.userinfo?.editcount ?? 0 };
}

async function archivoExistenteEsDelMismoUsuario(
  sesion: SesionWikimedia,
  nombreArchivo: string,
  fetchFn: typeof fetch,
): Promise<ResultadoSubidaCommons | null> {
  try {
    const params = new URLSearchParams({
      action: 'query',
      titles: `File:${nombreArchivo}`,
      prop: 'imageinfo',
      iiprop: 'user|url',
      format: 'json',
      formatversion: '2',
    });
    const data = (await llamarCommonsForm(sesion, params, fetchFn)) as RespuestaImageInfo;
    const page = data.query?.pages?.[0];
    const info = page?.imageinfo?.[0];
    if (info?.user && info.user.toLowerCase() === sesion.usuario.toLowerCase()) {
      const limpio = nombreArchivo.replace(/_/g, ' ');
      const wikiBase = ENTORNOS_WIKIMEDIA[sesion.entorno].commonsWikiUrl;
      return {
        estado: 'duplicado_reutilizado',
        nombreCommons: limpio,
        urlCommons: info.descriptionurl || `${wikiBase}File:${encodeURIComponent(limpio.replace(/ /g, '_'))}`,
      };
    }
  } catch {
    // Si falla la comprobación auxiliar, dejar que continúe el error informativo.
  }
  return null;
}

/**
 * Sube una imagen a Wikimedia Commons con verificación previa por SHA-1.
 * Si Commons indica que el archivo ya existe con idéntico contenido, lo reutiliza sin fallar.
 * En Sitio de pruebas (test.wikipedia.org), si la cuenta tiene < 10 ediciones y la foto supera 95 KB,
 * genera una copia ligera (< 90 KB) para cumplir el filtro #162 («0 copyvios») de test.wikipedia.org.
 */
export async function subirArchivoACommons(
  sesion: SesionWikimedia,
  entrada: EntradaSubidaCommons,
  fetchFn: typeof fetch = fetch,
): Promise<ResultadoSubidaCommons> {
  // 1. Token CSRF fresco + conteo de ediciones en el wiki destino
  const { token: csrf, editcount } = await obtenerCsrfTokenCommons(sesion, fetchFn);

  // 2. En test.wikipedia.org, las cuentas con < 10 ediciones tienen tope de 100 KB (AbuseFilter #162).
  let blobASubir = entrada.blob;
  if (sesion.entorno === 'pruebas' && editcount < 10 && entrada.blob.size > LIMITE_PRUEBAS_BYTES) {
    blobASubir = await optimizarImagenParaPruebas(entrada.blob, OBJETIVO_PRUEBAS_BYTES);
  }

  // 3. Deduplicación previa por huella SHA-1 (del binario original y del ajustado si aplica)
  const sha1 = await calcularSha1Hex(blobASubir);
  const duplicado = await buscarDuplicadoCommonsPorSha1(sesion, sha1, fetchFn);
  if (duplicado) return duplicado;

  if (blobASubir !== entrada.blob) {
    const sha1Original = await calcularSha1Hex(entrada.blob);
    const dupOriginal = await buscarDuplicadoCommonsPorSha1(sesion, sha1Original, fetchFn);
    if (dupOriginal) return dupOriginal;
  }

  // 4. Subida multipart vía MediaWiki Action API (edición interactiva humana: omitir `maxlag` según Manual:Maxlag_parameter)
  const form = new FormData();
  form.append('action', 'upload');
  form.append('format', 'json');
  form.append('formatversion', '2');
  form.append('filename', entrada.nombreArchivo);
  form.append('text', entrada.wikitexto);
  form.append('comment', entrada.resumen);
  form.append('token', csrf);
  form.append('file', blobASubir, entrada.nombreArchivo);

  const apiUrl = `${ENTORNOS_WIKIMEDIA[sesion.entorno].commonsApiUrl}?crossorigin=`;
  const resp = await fetchFn(apiUrl, {
    method: 'POST',
    headers: { Authorization: `Bearer ${sesion.accessToken}` },
    body: form,
  });

  const data = (await resp.json().catch(() => ({}))) as RespuestaUpload;
  if (!resp.ok || data.error) {
    throw new Error(traducirErrorCommons(data.error, resp.status));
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
    if (sesion.entorno === 'pruebas') {
      const propio = await archivoExistenteEsDelMismoUsuario(sesion, upload.warnings.exists, fetchFn);
      if (propio) return propio;
    }
    throw new Error(
      `Ya existe un archivo llamado «${upload.warnings.exists}» en Commons con otro contenido. Cambia el número de catálogo o nombre sugerido.`,
    );
  }

  const detalles = upload.warnings ? Object.keys(upload.warnings).join(', ') : upload.result;
  throw new Error(`Wikimedia Commons devolvió una advertencia antes de guardar (${detalles}).`);
}
