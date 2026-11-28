# Puente OAuth 2.0 sin estado para Wikimedia (`proxy-wikimedia/`)

Micro-servicio gratuito (**$0** en Cloudflare Workers, capa gratuita de 100.000 peticiones/día) que permite a la app estática en GitHub Pages publicar directamente en **Wikimedia Commons** y **Wikidata** sin exponer secretos en el navegador.

## Garantías de seguridad

- **Cero almacenamiento:** no usa KV, D1 ni cookies; no guarda tokens ni imágenes.
- **CORS estricto:** solo acepta peticiones desde `ALLOWED_ORIGINS`.
- **Lista blanca anti-SSRF:** únicamente reenvía tráfico hacia:
  - `test.commons.wikimedia.org` / `commons.wikimedia.org`
  - `test.wikidata.org` / `www.wikidata.org`
- **OAuth 2.0 + PKCE:** el navegador genera `code_verifier` y `state` anti-CSRF; el Worker solo aporta el `client_secret` al intercambiar el código con Meta-Wiki.

## Paso 1 · Registrar la app OAuth 2.0 en Wikimedia Meta-Wiki

1. Inicia sesión con tu cuenta de Wikimedia y abre:  
   `https://meta.wikimedia.org/wiki/Special:OAuthConsumerRegistration/propose/oauth2`
2. Completa el formulario:
   - **OAuth "callback" URL:** la URL exacta de tu app (sin `#`), p. ej. `https://analisis-de-gatos.github.io/del-cajon-del-museo-a-los-datos-abiertos/` (o `http://localhost:5173/` para desarrollo).
   - **Applicable project:** `*` (todos los proyectos, así cubre `test.commons`, `test.wikidata`, Commons y Wikidata).
   - **Permisos (mínimo privilegio):**
     - `Edit existing pages`
     - `Create, edit, and move pages`
     - `Upload new files`
     - *(No marcar permisos de borrado ni administración.)*
3. Copia el **Client ID** y el **Client Secret** generados.  
   *(Nota: Wikimedia aprueba los consumidores de pruebas en poco tiempo; mientras está pendiente puedes probar con tu propia cuenta creadora).*

## Paso 2 · Desplegar gratis en Cloudflare Workers

```bash
cd proxy-wikimedia
npx wrangler login
npx wrangler secret put WIKIMEDIA_CLIENT_ID
npx wrangler secret put WIKIMEDIA_CLIENT_SECRET
npx wrangler deploy
```

## Paso 3 · Conectar con la aplicación web

En el despliegue (por ejemplo en GitHub Actions / `.env.production`) o directamente en la pantalla **Exportar → Subida directa a Wikimedia → Configurar puente OAuth**:

```env
VITE_WIKIMEDIA_PROXY_URL=https://puente-wikimedia-cajon-abierto.<tu-subdominio>.workers.dev
VITE_WIKIMEDIA_CLIENT_ID=<tu-client-id-de-meta-wiki>
```
