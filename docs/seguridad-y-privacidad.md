# Política de Seguridad y Privacidad — Publicación Directa en Wikimedia

> **Ámbito:** Conector de publicación directa hacia **Wikimedia Commons** y **Wikidata** de la aplicación *Del cajón del museo a los datos abiertos* (Reto 06 · CLISI · CoAfina 2026).  
> **Última actualización:** noviembre de 2026.

---

## 1. Principio rector: tus credenciales y tus datos siguen siendo tuyos

Esta herramienta es de **software libre (MIT)**, **costo $0** y arquitectura **offline-first**. Cuando decides conectar tu cuenta personal o institucional de Wikimedia para subir fotos a Wikimedia Commons y crear o actualizar elementos en Wikidata, aplicamos seis garantías verificables en el código fuente:

1. **Nunca vemos ni pedimos tu contraseña.** El inicio de sesión ocurre directamente en los servidores oficiales de la Fundación Wikimedia (`meta.wikimedia.org`) mediante **OAuth 2.0 con PKCE (SHA-256)**.
2. **Mínimo privilegio.** Solo solicitamos los permisos estrictamente necesarios para el flujo curatorial:
   - Subir archivos multimedia nuevos a Wikimedia Commons (`uploadfile`).
   - Crear y editar páginas/elementos de descripción y declaraciones en Commons y Wikidata (`editpage`, `createeditmovepage`).
   - **Nunca** solicitamos permisos de borrado, bloqueo, administración, lectura de correo electrónico ni cambios en la configuración de tu cuenta.
3. **Tokens efímeros (solo en la pestaña activa).** El token OAuth recibido se guarda únicamente en `sessionStorage` del navegador actual:
   - Se destruye automáticamente al pulsar **«Cerrar sesión»** o al cerrar la pestaña.
   - **Nunca** se guarda en `IndexedDB`, ni en `localStorage`, ni en los respaldos portátiles `.zip`.
4. **Puente OAuth sin estado (*stateless*).** El micro-conector (`proxy-wikimedia/`) existe únicamente para proteger el `client_secret` de OAuth 2.0 y cumplir con las políticas CORS y de `User-Agent` de Wikimedia:
   - No tiene base de datos ni almacenamiento persistente.
   - No registra (*loggea*) tokens, cabeceras `Authorization`, ni el contenido de las fotos.
   - Solo acepta peticiones desde el origen autorizado de la app (`ALLOWED_ORIGINS`) y únicamente reenvía tráfico hacia dominios oficiales en lista blanca (`commons.wikimedia.org`, `test.commons.wikimedia.org`, `www.wikidata.org`, `test.wikidata.org`) para impedir SSRF.
5. **Confirmación humana obligatoria antes de publicar.** Nada se sube en segundo plano sin tu autorización explícita. Antes de iniciar cada lote ves exactamente:
   - qué fotos tienen licencia apta y van a Commons;
   - qué fotos quedan **excluidas automáticamente** por ser restringidas o por sensibilidad;
   - qué piezas crearán o actualizarán un elemento en Wikidata (con opción de desmarcar cualquier pieza que no cumpla criterios de notabilidad).
6. **Revocación inmediata en un clic.** Puedes retirar el acceso de la aplicación en cualquier momento desde el panel oficial de Wikimedia:  
   `https://meta.wikimedia.org/wiki/Special:OAuthManageMyGrants`

---

## 2. Qué datos salen de tu dispositivo (y cuáles se quedan siempre en local)

| Dato | ¿Sale del navegador? | Destino y trato |
| :--- | :---: | :--- |
| **Contraseña de Wikimedia** | **No** | Se introduce solo en `meta.wikimedia.org`. La app nunca la recibe. |
| **Token OAuth 2.0** | Solo en cabecera HTTPS hacia el puente / Wikimedia | Efímero en `sessionStorage`. Nunca se persiste en disco ni en respaldos `.zip`. |
| **Fotos con licencia restringida** | **No** | Bloqueadas por el motor de derechos (`evaluarPublicacion`). Permanecen solo en `IndexedDB`. |
| **Restos humanos / patrimonio sin consentimiento** | **No** | Bloqueados por el filtro de sensibilidad antes de entrar a la cola. |
| **Ubicación exacta de especies amenazadas** | **No** | Se omiten localidad y coordenadas al construir el wikitexto de Commons y las declaraciones de Wikidata. |
| **Notas internas (`notasInternas`)** | **No** | Uso exclusivo interno del museo; nunca se mapean a Commons ni Wikidata. |
| **Fotos aprobadas con licencia libre** | **Sí (al confirmar el lote)** | Se suben a Wikimedia Commons (o `test.commons`) con su licencia individual y wikitexto. |
| **Metadatos estructurados aprobados** | **Sí (al confirmar el lote)** | Se publican bajo **CC0** en Wikidata (o `test.wikidata`), citando el museo y la colección. |

---

## 3. Protección contra errores, duplicados y cortes de conexión

- **Modo Simulación local por defecto:** permite probar toda la cola de subida paso a paso **sin internet ni cuenta Wikimedia**, sin modificar registros reales.
- **Entorno de pruebas oficial (`test.commons` / `test.wikidata`):** disponible antes de pasar a producción.
- **Deduplicación previa automática:**
  - En **Commons**, se calcula la huella **SHA-1** de cada foto antes de subirla y se consulta si ya existe en el servidor; si existe, se reutiliza sin duplicarla.
  - En **Wikidata**, se verifica primero si la pieza ya tiene un `wikidataQid` o si existe un elemento con el mismo número de inventario (`P217`) y colección (`P195`) para actualizarlo en lugar de duplicarlo.
- **Cola reanudable (*Outbox*):** el progreso de cada foto y cada pieza se guarda paso a paso en `IndexedDB`. Si se corta la luz o internet a mitad de un lote, al volver la conexión la cola continúa exactamente desde el archivo pendiente.
- **Trazabilidad en el historial curatorial:** cada publicación real queda registrada en el historial de la pieza con usuario de Wikimedia, fecha, enlace de Commons y QID de Wikidata.

---

## 4. Responsabilidad compartida y buenas prácticas para museos

- **Naturaleza pública de Wikimedia:** todo lo subido a `commons.wikimedia.org` y `wikidata.org` es público y permanente (su borrado depende de administradores de la comunidad). Revisa siempre la previsualización del lote y las licencias antes de confirmar.
- **Cuentas recomendadas:** Wikimedia solicita cuentas **autoconfirmadas** (unos días de antigüedad y algunas ediciones previas) para usar la API de subida sin bloqueos anti-spam. Para lotes masivos (decenas o cientos de piezas), coordina previamente con la comunidad local de Wikimedia (por ejemplo, Wikimedia Venezuela / capítulo local) o solicita una cuenta de bot.
- **Equipos compartidos:** si usas la aplicación en una computadora compartida del museo, pulsa siempre **«Cerrar sesión»** al terminar tu jornada.
