/**
 * Puente OAuth 2.0 + API proxy SIN ESTADO (stateless) para Cloudflare Workers.
 *
 * Propósito de seguridad:
 * 1. Protege `WIKIMEDIA_CLIENT_SECRET` fuera del navegador al intercambiar el `code` OAuth 2.0 + PKCE.
 * 2. Aplica CORS estricto limitado a `ALLOWED_ORIGINS` (nunca `*`).
 * 3. Lista blanca estricta de destinos Wikimedia (impide SSRF).
 * 4. Cero base de datos, cero almacenamiento y cero logs de tokens o archivos.
 * 5. Envía cabecera `User-Agent` descriptiva exigida por la política de API de Wikimedia.
 */

export interface Env {
  WIKIMEDIA_CLIENT_ID: string;
  WIKIMEDIA_CLIENT_SECRET: string;
  /** Lista separada por comas de orígenes permitidos, ej.: "https://usuario.github.io,http://localhost:5173" */
  ALLOWED_ORIGINS: string;
  /** Cabecera User-Agent conforme a https://foundation.wikimedia.org/wiki/Policy:Wikimedia_Foundation_User-Agent_Policy */
  USER_AGENT?: string;
}

const DESTINOS_PERMITIDOS: Record<string, Record<string, string>> = {
  commons: {
    pruebas: 'https://test.wikipedia.org/w/api.php',
    produccion: 'https://commons.wikimedia.org/w/api.php',
  },
  wikidata: {
    pruebas: 'https://test.wikidata.org/w/api.php',
    produccion: 'https://www.wikidata.org/w/api.php',
  },
};

const WIKIMEDIA_TOKEN_URL = 'https://meta.wikimedia.org/w/rest.php/oauth2/access_token';
const WIKIMEDIA_PROFILE_URL = 'https://meta.wikimedia.org/w/rest.php/oauth2/resource/profile';
const DEFAULT_USER_AGENT = 'DelCajonAlDatoAbierto/0.1 (https://github.com/Analisis-de-Gatos/del-cajon-del-museo-a-los-datos-abiertos)';

function origenPermitido(origin: string | null, env: Env): string | null {
  if (!origin) return null;
  const lista = (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return lista.includes(origin) ? origin : null;
}

function cabecerasCors(origin: string): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
}

function respuestaJson(cuerpo: unknown, status: number, cors: Record<string, string>): Response {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...cors,
    },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('Origin');
    const permitido = origenPermitido(origin, env);

    if (request.method === 'OPTIONS') {
      if (!permitido) return new Response('Origen no autorizado', { status: 403 });
      return new Response(null, { status: 204, headers: cabecerasCors(permitido) });
    }

    if (!permitido) {
      return new Response(JSON.stringify({ error: 'Origen no autorizado por ALLOWED_ORIGINS.' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      });
    }

    const cors = cabecerasCors(permitido);
    const url = new URL(request.url);
    const userAgent = env.USER_AGENT || DEFAULT_USER_AGENT;

    if (request.method === 'GET' && url.pathname === '/health') {
      return respuestaJson({ ok: true, stateless: true }, 200, cors);
    }

    if (request.method !== 'POST') {
      return respuestaJson({ error: 'Método no permitido.' }, 405, cors);
    }

    // 1. Intercambio OAuth 2.0 Authorization Code + PKCE -> access_token (sin persistencia)
    if (url.pathname === '/oauth/token') {
      const body = (await request.json().catch(() => null)) as {
        code?: string;
        code_verifier?: string;
        redirect_uri?: string;
      } | null;

      if (!body?.code || !body?.code_verifier || !body?.redirect_uri) {
        return respuestaJson({ error: 'Faltan parámetros OAuth (code, code_verifier, redirect_uri).' }, 400, cors);
      }

      const form = new URLSearchParams({
        grant_type: 'authorization_code',
        code: body.code,
        code_verifier: body.code_verifier,
        redirect_uri: body.redirect_uri,
        client_id: (env.WIKIMEDIA_CLIENT_ID || '').trim(),
        client_secret: (env.WIKIMEDIA_CLIENT_SECRET || '').trim(),
      });

      const resp = await fetch(WIKIMEDIA_TOKEN_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': userAgent,
        },
        body: form.toString(),
      });

      const data = (await resp.json().catch(() => ({ error: 'Respuesta inválida de Meta-Wiki.' }))) as Record<
        string,
        unknown
      >;

      // Consultar el perfil OAuth 2.0 oficial en Meta-Wiki para devolver el nombre de usuario real.
      if (resp.ok && typeof data.access_token === 'string') {
        try {
          const perfilResp = await fetch(WIKIMEDIA_PROFILE_URL, {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${data.access_token}`,
              'User-Agent': userAgent,
            },
          });
          if (perfilResp.ok) {
            const perfil = (await perfilResp.json().catch(() => ({}))) as { username?: string };
            if (perfil.username) data.username = perfil.username;
          }
        } catch {
          // Si falla el perfil, el cliente puede consultar userinfo como respaldo.
        }
      }

      return respuestaJson(data, resp.status, cors);
    }

    // 2. Proxy estricto en lista blanca para MediaWiki Action API (Commons o Wikidata)
    const match = /^\/proxy\/(commons|wikidata)$/.exec(url.pathname);
    if (match) {
      const portal = match[1]!;
      const envParam = url.searchParams.get('env') === 'produccion' ? 'produccion' : 'pruebas';
      const destino = DESTINOS_PERMITIDOS[portal]?.[envParam];
      if (!destino) return respuestaJson({ error: 'Destino no permitido.' }, 400, cors);

      const auth = request.headers.get('Authorization');
      if (!auth || !auth.startsWith('Bearer ')) {
        return respuestaJson({ error: 'Falta cabecera Authorization Bearer.' }, 401, cors);
      }

      const headersReenvio = new Headers();
      headersReenvio.set('Authorization', auth);
      headersReenvio.set('User-Agent', userAgent);
      const contentType = request.headers.get('Content-Type');
      if (contentType) headersReenvio.set('Content-Type', contentType);

      const cuerpo = await request.arrayBuffer();
      const resp = await fetch(destino, {
        method: 'POST',
        headers: headersReenvio,
        body: cuerpo,
      });

      const texto = await resp.text();
      return new Response(texto, {
        status: resp.status,
        headers: {
          'Content-Type': resp.headers.get('Content-Type') || 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
          ...cors,
        },
      });
    }

    return respuestaJson({ error: 'Ruta no encontrada.' }, 404, cors);
  },
};
