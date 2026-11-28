/**
 * Autenticación OAuth 2.0 + PKCE (SHA-256) con Wikimedia.
 *
 * Garantías de seguridad:
 * - Nunca pide ni ve contraseñas.
 * - El token de acceso se guarda EXCLUSIVAMENTE en sessionStorage (efímero por pestaña).
 * - Valida el parámetro `state` contra CSRF al volver del callback de Meta-Wiki.
 * - El intercambio `code -> access_token` ocurre a través del puente sin estado (`proxy-wikimedia/`)
 *   para que el `client_secret` jamás exista en el navegador.
 */
import { ENTORNOS_WIKIMEDIA, type EntornoWikimedia, type SesionWikimedia } from './tipos.ts';

const CLAVE_SESION = 'wikimedia_oauth_sesion_v1';
const CLAVE_PKCE = 'wikimedia_oauth_pkce_v1';
const CLAVE_CONFIG_PUENTE = 'wikimedia_puente_config_v1';

export interface ConfiguracionPuenteOAuth {
  proxyUrl: string;
  clientId: string;
}

interface EstadoPkcePendiente {
  state: string;
  codeVerifier: string;
  redirectUri: string;
  entorno: Exclude<EntornoWikimedia, 'simulacion'>;
  proxyUrl: string;
  clientId: string;
  creadoEn: number;
}

function base64Url(bytes: Uint8Array): string {
  let binario = '';
  for (const b of bytes) binario += String.fromCharCode(b);
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function aleatorioSeguro(longitudBytes = 32): string {
  const bytes = new Uint8Array(longitudBytes);
  crypto.getRandomValues(bytes);
  return base64Url(bytes);
}

async function calcularCodeChallenge(verifier: string): Promise<string> {
  const datos = new TextEncoder().encode(verifier);
  const hash = await crypto.subtle.digest('SHA-256', datos);
  return base64Url(new Uint8Array(hash));
}

export function normalizarProxyUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

/** Lee URL del puente y Client ID (valores públicos, nunca secretos ni tokens). */
export function leerConfiguracionPuente(): ConfiguracionPuenteOAuth {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
  const defecto: ConfiguracionPuenteOAuth = {
    proxyUrl: normalizarProxyUrl(env.VITE_WIKIMEDIA_PROXY_URL ?? ''),
    clientId: (env.VITE_WIKIMEDIA_CLIENT_ID ?? '').trim(),
  };
  try {
    const raw = localStorage.getItem(CLAVE_CONFIG_PUENTE);
    if (!raw) return defecto;
    const guardado = JSON.parse(raw) as Partial<ConfiguracionPuenteOAuth>;
    return {
      proxyUrl: normalizarProxyUrl(guardado.proxyUrl ?? defecto.proxyUrl),
      clientId: (guardado.clientId ?? defecto.clientId).trim(),
    };
  } catch {
    return defecto;
  }
}

export function guardarConfiguracionPuente(cfg: ConfiguracionPuenteOAuth): ConfiguracionPuenteOAuth {
  const limpia: ConfiguracionPuenteOAuth = {
    proxyUrl: normalizarProxyUrl(cfg.proxyUrl),
    clientId: cfg.clientId.trim(),
  };
  try {
    localStorage.setItem(CLAVE_CONFIG_PUENTE, JSON.stringify(limpia));
  } catch {
    // Ignorar si el almacenamiento está restringido.
  }
  return limpia;
}

/** Lee la sesión OAuth activa desde sessionStorage; descarta sesiones expiradas. */
export function leerSesionWikimedia(): SesionWikimedia | null {
  try {
    const raw = sessionStorage.getItem(CLAVE_SESION);
    if (!raw) return null;
    const sesion = JSON.parse(raw) as SesionWikimedia;
    if (!sesion?.accessToken || !sesion?.usuario) return null;
    if (sesion.expiraEn && new Date(sesion.expiraEn).getTime() <= Date.now()) {
      sessionStorage.removeItem(CLAVE_SESION);
      return null;
    }
    return sesion;
  } catch {
    return null;
  }
}

export function guardarSesionWikimedia(sesion: SesionWikimedia): void {
  sessionStorage.setItem(CLAVE_SESION, JSON.stringify(sesion));
}

/** Cierra sesión borrando cualquier rastro efímero en esta pestaña. */
export function cerrarSesionWikimedia(): void {
  try {
    sessionStorage.removeItem(CLAVE_SESION);
    sessionStorage.removeItem(CLAVE_PKCE);
  } catch {
    // Ignorar.
  }
}

/** URL de retorno estable (sin query ni hash) para registrar en Meta-Wiki OAuth 2.0. */
export function obtenerRedirectUriOAuth(): string {
  const u = new URL(window.location.href);
  return `${u.origin}${u.pathname}`;
}

/**
 * Inicia el flujo OAuth 2.0 + PKCE construyendo la URL oficial de Meta-Wiki.
 * Guarda `state` y `codeVerifier` temporalmente en sessionStorage.
 */
export async function construirInicioOAuthWikimedia(opciones: {
  entorno: Exclude<EntornoWikimedia, 'simulacion'>;
  proxyUrl: string;
  clientId: string;
}): Promise<string> {
  const proxyUrl = normalizarProxyUrl(opciones.proxyUrl);
  const clientId = opciones.clientId.trim();
  if (!proxyUrl || !/^https?:\/\//i.test(proxyUrl)) {
    throw new Error('Indica la dirección https:// del puente OAuth 2.0 antes de conectar tu cuenta.');
  }
  if (!clientId) {
    throw new Error('Falta el Client ID de la aplicación OAuth 2.0 registrada en Meta-Wiki.');
  }

  const state = aleatorioSeguro(24);
  const codeVerifier = aleatorioSeguro(48);
  const codeChallenge = await calcularCodeChallenge(codeVerifier);
  const redirectUri = obtenerRedirectUriOAuth();

  const pendiente: EstadoPkcePendiente = {
    state,
    codeVerifier,
    redirectUri,
    entorno: opciones.entorno,
    proxyUrl,
    clientId,
    creadoEn: Date.now(),
  };
  sessionStorage.setItem(CLAVE_PKCE, JSON.stringify(pendiente));

  const authUrl = new URL(ENTORNOS_WIKIMEDIA[opciones.entorno].oauthAuthorizeUrl);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('code_challenge', codeChallenge);
  authUrl.searchParams.set('code_challenge_method', 'S256');
  return authUrl.toString();
}

export interface ResultadoCallbackOAuth {
  manejado: boolean;
  sesion?: SesionWikimedia;
  error?: string;
}

/**
 * Procesa el regreso desde Meta-Wiki (`?code=...&state=...`).
 * Limpia la barra de direcciones inmediatamente para no dejar el código visible en historial.
 */
export async function procesarCallbackOAuthSiExiste(
  fetchFn: typeof fetch = fetch,
): Promise<ResultadoCallbackOAuth> {
  const url = new URL(window.location.href);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const oauthError = url.searchParams.get('error');

  if (!code && !oauthError) return { manejado: false };

  // Limpiar los parámetros de OAuth de la URL sin suprimir el evento hashchange para navegar a #/exportar.
  url.searchParams.delete('code');
  url.searchParams.delete('state');
  url.searchParams.delete('error');
  url.searchParams.delete('error_description');
  window.history.replaceState({}, '', `${url.pathname}${url.hash}`);

  if (oauthError) {
    sessionStorage.removeItem(CLAVE_PKCE);
    const desc = url.searchParams.get('error_description');
    return {
      manejado: true,
      error: desc || 'Cancelaste el inicio de sesión o Wikimedia denegó el permiso.',
    };
  }

  let pendiente: EstadoPkcePendiente | null = null;
  try {
    const raw = sessionStorage.getItem(CLAVE_PKCE);
    if (raw) pendiente = JSON.parse(raw) as EstadoPkcePendiente;
  } catch {
    pendiente = null;
  } finally {
    sessionStorage.removeItem(CLAVE_PKCE);
  }

  if (!pendiente || !state || pendiente.state !== state) {
    return {
      manejado: true,
      error: 'La verificación de seguridad (state anti-CSRF) no coincide. Vuelve a pulsar «Conectar cuenta».',
    };
  }

  // Expirar intentos OAuth abandonados tras 15 minutos.
  if (Date.now() - pendiente.creadoEn > 15 * 60 * 1000) {
    return {
      manejado: true,
      error: 'La solicitud de inicio de sesión caducó. Intenta conectar nuevamente.',
    };
  }

  try {
    const resp = await fetchFn(`${pendiente.proxyUrl}/oauth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code,
        code_verifier: pendiente.codeVerifier,
        redirect_uri: pendiente.redirectUri,
      }),
    });

    const data = (await resp.json().catch(() => ({}))) as {
      access_token?: string;
      expires_in?: number;
      username?: string;
      error?: string;
      message?: string;
    };

    if (!resp.ok || !data.access_token) {
      return {
        manejado: true,
        error: data.message || data.error || 'El puente OAuth no pudo completar el intercambio del token.',
      };
    }

    const usuario = data.username || (await consultarUsuarioWikimedia(pendiente.proxyUrl, pendiente.entorno, data.access_token, fetchFn));
    const sesion: SesionWikimedia = {
      usuario,
      accessToken: data.access_token,
      ...(data.expires_in ? { expiraEn: new Date(Date.now() + data.expires_in * 1000).toISOString() } : {}),
      entorno: pendiente.entorno,
      proxyUrl: pendiente.proxyUrl,
      conectadoEn: new Date().toISOString(),
    };
    guardarSesionWikimedia(sesion);
    return { manejado: true, sesion };
  } catch (e) {
    return {
      manejado: true,
      error: e instanceof Error ? e.message : 'No se pudo contactar con el puente OAuth.',
    };
  }
}

async function consultarUsuarioWikimedia(
  proxyUrl: string,
  entorno: Exclude<EntornoWikimedia, 'simulacion'>,
  accessToken: string,
  fetchFn: typeof fetch,
): Promise<string> {
  const params = new URLSearchParams({
    action: 'query',
    meta: 'userinfo',
    format: 'json',
    formatversion: '2',
  });
  const resp = await fetchFn(`${proxyUrl}/proxy/commons?env=${encodeURIComponent(entorno)}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params.toString(),
  });
  if (!resp.ok) return 'Usuario Wikimedia';
  const json = (await resp.json().catch(() => ({}))) as { query?: { userinfo?: { name?: string } } };
  return json.query?.userinfo?.name || 'Usuario Wikimedia';
}
