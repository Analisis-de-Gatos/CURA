<div align="center">

<img src="./public/icono.svg" alt="Ícono de CURA — Cultura y Registro Abierto" width="84" height="84" />

# CURA — Cultura y Registro Abierto

### *Del cajón del museo a los datos abiertos · Patrimonio visual, cultural y científico en Wikimedia y GBIF*

**Reto 06 GLAM · CLISI — CoAfina 2026**

[![Abrir PWA en vivo](https://img.shields.io/badge/PWA_en_vivo-analisis--de--gatos.github.io%2FCURA-142d35?style=for-the-badge)](https://analisis-de-gatos.github.io/CURA/)
[![Tests](https://img.shields.io/badge/tests-222%20pasando%20(20%20suites)-1f6e5c?style=for-the-badge)](.github/workflows/ci.yml)
[![Offline-First](https://img.shields.io/badge/Offline--First-100%25%20Local%20%2B%20%240-b45309?style=for-the-badge)](https://analisis-de-gatos.github.io/CURA/)
[![Licencia MIT](https://img.shields.io/badge/Licencia-MIT-2563eb?style=for-the-badge)](LICENSE)
[![Licencia CC-BY 4.0](https://img.shields.io/badge/Licencia-CC--BY%204.0-2563eb?style=for-the-badge)](LICENSE%20CC-BY%204.0)

🌐 **[Abrir aplicación en vivo (PWA sin instalación)](https://analisis-de-gatos.github.io/CURA/)** · 🎬 **[Ver video de presentación](#video-de-presentación)** · 🚀 **[Probar en 30 segundos](#probar-en-30-segundos-sin-instalar-nada)**

</div>

---

## Video de presentación

<!-- EDICIÓN RÁPIDA: Reemplaza https://youtu.be/TU_VIDEO_AQUI con el enlace final de YouTube (licencia CC-BY, < 5 min) -->

> 🎬 **Video del proyecto en YouTube (CC-BY · < 5 min):** [**Ver presentación y demo de CURA en YouTube ↗**](https://youtu.be/mt8_bDyuF30?si=ZgT8nqtEgSRM4KQ6)  
> *Si prefieres probar la herramienta mientras ves el video, ábrela aquí:* **https://analisis-de-gatos.github.io/CURA/**

---

## ¿Qué es CURA y qué problema resuelve?

En el marco **GLAM** (*Galerías, Bibliotecas, Archivos y Museos*), **CURA** apunta directamente a la **«M» de Museo**. Así como los escáneres abiertos de bajo costo acercaron las bibliotecas a la web, CURA convierte cualquier teléfono o computadora del museo en un puente sencillo, **gratuito (\$0)**, de **software libre** y **100 % offline-first** para digitalizar **patrimonio visual 2D** (pinturas, esculturas fotografiadas, piezas históricas) y **colecciones de historia natural** (zoología, botánica, paleontología y geología) bajo el flujo natural de **«foto + ficha»**.

Hoy, millones de piezas bien conservadas en depósitos latinoamericanos siguen invisibles o inutilizables por cuatro barreras concretas:

1. **Fotos huérfanas en Wikimedia Commons sin datos en Wikidata (dolor #1 de CLISI):** subir fotografías sueltas sin estructura ni identificadores impide que investigadores, educadores o Wikipedias puedan encontrarlas y reutilizarlas.
2. **Accesibilidad incompleta en dos sentidos:**
   * *Infraestructura:* sitios institucionales propios requieren mantenimiento, se caen, dependen de presupuestos o imponen horarios y barreras; publicar en **Wikimedia Commons, Wikidata y GBIF** garantiza disponibilidad abierta **24/7 sin muros de pago**.
   * *Inclusión:* el patrimonio digital rara vez contempla a personas con discapacidad visual o baja visión.
3. **Conectividad nula o inestable y equipos modestos:** dentro de depósitos, herbarios y salas de resguardo no hay internet confiable, y el personal suele trabajar en teléfonos básicos o computadoras antiguas.
4. **Incertidumbre legal y complejidad técnica:** el personal curatorial no tiene por qué dominar Darwin Core, Dublin Core, QuickStatements, OpenRefine ni interpretar leyes de derecho de autor foto por foto.

**CURA** —diseñada con identidad editorial **Herbario de Gabinete** y en español llano— traduce el trabajo cotidiano de **curadores, museólogos, registradores, biólogos y bibliotecarios** en datos abiertos validados, con licencias verificadas archivo por archivo y listos para publicar.

---

## Cumplimiento del Reto CLISI (GLAM)

| Lo que pidió CLISI | Cómo lo resuelve **CURA** hoy |
| :--- | :--- |
| **Enfoque «M» de Museo: 2D (foto + ficha) para arte y ciencias** | 4 perfiles completos: **Cultural / Arte 2D** (Dublin Core + `{{Artwork}}`) y **Biológico, Paleontológico y Geológico** (Darwin Core), con **6 pinturas reales de la Galería de Arte Nacional** y **12 especímenes reales de GBIF Venezuela** incluidos offline. |
| **Resolver fotos huérfanas (Commons ↔ Wikidata)** | Nunca sube fotos sueltas: empareja foto + ficha + QIDs verificados (diccionario offline) y enlaza automáticamente **`P18` (imagen) en Wikidata** al subir directo (OAuth 2.0) o al exportar el `.zip`. |
| **Personal sin formación técnica, en español y \$0** | Flujo guiado en 5 pasos en lenguaje llano, mensajes de error humanizados, visor de ficha lado a lado con zoom (`250 %`), software libre **MIT** y despliegue estático a costo **\$0**. |
| **Funcionar con conectividad limitada** | **PWA 100 % offline-first** con almacenamiento en `IndexedDB` (`Dexie.js`), buscador/filtros offline, asistente OCR 100 % local opcional y **respaldo portátil `.zip`** (registros + fotos originales). |
| **Procedencia y licencias por archivo** | Transcripción literal (*verbatim*) separada de los datos normalizados + **semáforo legal de 2 capas** por fotografía que bloquea automáticamente archivos restringidos o sensibles. |
| **Accesibilidad (24/7 + personas con discapacidad)** | Salida a repositorios abiertos 24/7 (Wikimedia / GBIF) + **texto alternativo (`alt`)** por cada foto, escala tipográfica **`A−` / `A+`** (6 niveles, `85 %–136 %`), alto contraste y navegación por teclado. |
| **Reutilizable en toda Latinoamérica (2027+)** | Motor legal modular por país definido como tabla de datos (**Venezuela** y **México** incluidos; sumar **Chile**, Colombia o Argentina no cambia el motor) + convenciones OCR editables por museo. |
| **Prueba de uso por personal de museo** | Protocolo completo en lenguaje llano ([docs/guia-de-prueba.md](docs/guia-de-prueba.md)) + evaluador automático campo por campo (`pnpm evaluar`) que mide precisión y detecta campos problemáticos. |

---

## Probar en 30 segundos (sin instalar nada)

1. Abre **[https://analisis-de-gatos.github.io/CURA/](https://analisis-de-gatos.github.io/CURA/)** desde tu computadora o teléfono.
2. Acepta el aviso único de privacidad local y pulsa **«Museo de ejemplo»** (`VE` o `MX`).
3. Carga con un clic la **Muestra rápida real**, los **12 especímenes de GBIF Venezuela** o las **6 pinturas de la Galería de Arte Nacional (Arturo Michelena y Cristóbal Rojas)** —todas con fotografías locales y QIDs verificados— para recorrer el flujo completo, probar el modo sin conexión, el OCR beta o generar el paquete `.zip`.

---

## Flujo de trabajo en 5 pasos (para personal de museo)

```text
0. Preparar gabinete (1 sola vez)
        ↓
1. Fotos  →  2. Ficha (literal + OCR beta)  →  3. Datos (normalizados)  →  4. Derechos (por foto)  →  5. Revisar, exportar o publicar
```

0. **Configuración única del gabinete (o modo demostración):** Al primer ingreso se revisan los términos de privacidad local y se configuran los datos del museo (nombre, siglas, país `VE`/`MX`, licencia preferida para fotos y colecciones). También se puede restaurar un respaldo `.zip` previo.
1. **Paso 1 · Fotos:** Desde la cámara del teléfono o arrastrando archivos a cualquier parte de la pantalla, se fotografían la pieza (obra o espécimen) y su ficha física por separado. Cada imagen conserva su binario original en `IndexedDB` con huella **`SHA-256`**, miniatura local, tipo de vista (`especimen`, `ficha`, `etiqueta`, `libro_catalogo`, `detalle`, `contexto`) y **descripción accesible (`alt`)**.
2. **Paso 2 · Ficha (transcripción literal + asistente OCR beta):** Con la fotografía de la ficha fija a la izquierda (y visor modal con zoom **`100 % / 175 % / 250 %`**), se transcribe el papel **tal cual está escrito** (*verbatim*) para conservar intacta la fuente histórica y su procedencia. Opcionalmente, puede abrirse el **Asistente OCR offline (`Beta · Opcional`)**, recortar las 4 esquinas si la foto salió torcida, aplicar convenciones del museo, editar la lectura y aceptar solo los campos verificados sin sobrescribir trabajo manual.
3. **Paso 3 · Datos (normalización guiada):** Manteniendo la foto de la ficha siempre visible, se completan los campos estándar **Darwin Core** (taxonomía adaptativa según el rango elegido, colector, fecha ISO, localidad, **coordenadas unificadas en `DD`, `DMM`, `DMS` o `UTM`**, altitud, formación/periodo) o **Dublin Core** (título, autor, técnica, dimensiones, inscripciones), con validación en vivo (**Zod**) y enlazado offline de **QIDs de Wikidata** (con desambiguación geográfica).
4. **Paso 4 · Derechos (semáforo legal de 2 capas por archivo):** Responde preguntas breves sobre **la toma** (foto vs. reproducción plana / `PD-Art`) y **el contenido** (espécimen natural, documento, obra de arte o personas) aplicando la ley del país del museo. El veredicto es inmediato: **Apto · Entra al ZIP** (verde) vs. **Restringido · Excluido** (terracota).
5. **Paso 5 · Revisar, aprobar y publicar / exportar:** Diagnóstico de requisitos pendientes con salto directo al paso correspondiente, matriz de destinos (**Commons / Wikidata / GBIF**) y flujo de revisión curatorial con trazabilidad (`Borrador → En revisión → Devuelto con comentario → Aprobado → Exportado`). Desde **Exportar** se puede **subir directo a Wikimedia Commons y Wikidata** (con entorno de pruebas oficial o publicación real) o descargar el **paquete `.zip` seleccionable** para GBIF, OpenRefine, QuickStatements, Omeka S, Tainacan y DSpace.

---

## Capacidades clave del sistema

### 1. Puente directo Wikimedia Commons ↔ Wikidata (cero fotos huérfanas)
* **Publicación directa 1-clic (opcional, con conexión):** Autenticación oficial **OAuth 2.0 + PKCE** mediante micro-puente *stateless* (`proxy-wikimedia/` en Cloudflare Workers a \$0). Nunca pide ni ve contraseñas, usa permisos mínimos (`uploadfile`, `editpage`, `createeditmovepage`), guarda el token solo en `sessionStorage` (se borra al cerrar la pestaña) y ofrece revocación en 1 clic ([docs/seguridad-y-privacidad.md](docs/seguridad-y-privacidad.md)).
* **Entorno oficial de pruebas + Producción protegida:** Permite ensayar en `test.wikipedia` / `test.wikidata` (con ajuste automático `< 95 KB` para cuentas nuevas y guía en caso de captcha) antes de publicar en `commons.wikimedia.org` y `www.wikidata.org` con confirmación humana explícita.
* **Anti-duplicados y resiliencia:** Verifica huella **`SHA-1`** en Commons y duplicidad por inventario/colección (`P217` + `P195`) en Wikidata antes de crear, gestiona activación inicial SUL en cuentas nuevas y usa una **cola reanudable (*Outbox*)** en `IndexedDB` ante cortes de luz o internet.
* **Enlace automático `P18` y diccionario offline:** Vincula primero el archivo en Commons y luego crea o actualiza el ítem de Wikidata con su imagen (`P18`) y QIDs verificados (`data/wikidata/diccionario.json`).

### 2. Semáforo legal de 2 capas + Protección ética y de datos sensibles
* **Legislación modular por país:** Implementa **Venezuela** (Ley 1993: 60 años *post mortem*, dominio público estatal `{{PD-VenezuelaGov}}`, `{{PD-Venezuela}}`) y **México** (LFDA: 100 años *post mortem*, regla transitoria pre-1952, obras anónimas art. 153, `{{PD-Mexico}}`), más verificación del umbral de dominio público en EE. UU. (95 años) exigido por Commons.
* **Compatibilidad exacta por destino:** Bloquea licencias `ND` siempre; excluye `CC BY-NC` de Commons/Wikidata (admitiéndola solo en GBIF) y excluye `CC BY-SA` de GBIF; re-valida todo antes de exportar.
* **Datos sensibles (buenas prácticas GBIF + Principios CARE):**
  * Para **especies amenazadas o de interés para el tráfico (UICN / Libro Rojo)**, generaliza automáticamente las coordenadas (`0.1° ≈ 11 km`, `0.5° ≈ 55 km`, `1° ≈ 110 km`) y omite la localidad exacta en Commons, Wikidata y GBIF.
  * **Bloquea automáticamente** la publicación de **restos humanos**, **patrimonio indígena/comunitario sin consentimiento documentado** y fotografías con personas reconocibles sin autorización. Las `notasInternas` jamás salen del dispositivo.

### 3. Asistente OCR liviano 100 % offline (`Beta · Opcional`)
* **Diseñado para teléfonos de bajos recursos (1–2 GB RAM):** Carga **100 % diferida (`0 KB` en el bundle inicial)**; usa el modelo compacto **`tessdata_fast`** en español servido localmente (`public/tesseract/spa.traineddata.gz`, 1.1 MB), preprocesamiento en `<canvas>` con limpieza explícita de memoria y cierre estricto del worker WASM (`worker.terminate()`) al terminar o cancelar.
* **Recorte de 4 esquinas con rectificación de perspectiva 3×3:** Implementado en TypeScript puro (`src/ocr/perspectiva.ts`, sin OpenCV) para enderezar fichas fotografiadas en ángulo, más rotación de 90°.
* **Convenciones editables por museo (diccionario):** Menú local (`localStorage`) donde cada institución define sus propios prefijos de catálogo/campos, equivalencias de localidades o abreviaturas (ej. `Acapulco → Guerrero`) y membretes a ignorar, con re-análisis instantáneo del texto editado.
* **Extractor determinista seguro:** Reconoce los 24 estados de Venezuela, 32 estados de México, fechas, **coordenadas en múltiples formatos (`DD`, `DMM`, `DMS` y `UTM`)**, altitud, autorías científicas y campos culturales; muestra vista previa editable + checklist con confianza, **nunca sobrescribe campos ya llenos** y guarda trazabilidad en `procedencia` (`ocr_revisado`).

### 4. Exportación multiformato en un solo `.zip` (100 % offline)
Desde **Exportar → Descargar .zip**, el navegador genera localmente un paquete seleccionable pieza por pieza (válido antes o después de subir a Wikimedia):

```text
exportacion_<museo>_<fecha>.zip
├── LEEME.txt                      Instrucciones en lenguaje llano paso a paso
├── informe.json                   Auditoría: qué entró a cada destino, qué se excluyó y por qué
├── darwin-core/
│   ├── occurrence.csv             GBIF (validador de datos e IPT)
│   └── multimedia.csv             Extensión Simple Multimedia de GBIF
├── commons/
│   ├── commons.csv                Tabla lista para carga masiva con OpenRefine
│   └── paginas/*.txt              Wikitexto completo ({{Information}} / {{Artwork}} + licencias)
├── wikidata/
│   └── quickstatements.txt        Comandos V1 (creación o actualización + enlace P18)
├── dublin-core/
│   ├── piezas.csv                 Importación CSV para Omeka S y Tainacan
│   ├── imagenes.csv               Metadatos de imágenes para catálogos
│   └── oai_dc/*.xml               Registros XML para repositorios OAI-PMH / DSpace
└── imagenes/*                     Solo fotografías con licencia apta, renombradas para Commons
```

### 5. Catálogo offline, accesibilidad e identidad *Herbario de Gabinete*
* **Búsqueda y filtros combinables 100 % offline:** Búsqueda instantánea tolerante a tildes y mayúsculas (atajo de teclado `/`), filtros por estado, perfil, colección y calidad/derechos/destino, más 4 modos de ordenamiento.
* **Gestión segura de colecciones:** Agrupación clara de las colecciones del museo, creación rápida desde *Piezas* y retiro controlado desde *Museo* eligiendo si conservar o eliminar las piezas asociadas.
* **Respaldo portátil completo (`.zip`):** Copia y restauración integral de la base de datos local + originales fotográficos para cambiar de equipo o archivar la jornada en USB.
* **Inclusión y ergonomía:** Controles **`A−` / `A+`** (6 escalas de `85 %` a `136 %`), texto alternativo (`alt`) por imagen, navegación por teclado, alto contraste, diseño responsive (móvil, tableta y escritorio) y modal único de privacidad/términos consultable en cualquier momento desde *Guía*.

---

## Escalabilidad latinoamericana y Fase 2 (3D)

* **Listo para CLISI GLAM 2027 y capítulos hermanos:** La PWA ya corre en producción a \$0 y su arquitectura de jurisdicciones como datos (`src/schema/derechos/jurisdicciones.ts`) permite habilitar rápidamente países como **Chile, Colombia, Argentina o Perú** (en articulación con capítulos como Wikimedia Chile) añadiendo su tabla legal sin reescribir el núcleo.
* **Hoja de ruta — Fase 2 (Digitalización 3D):** Siguiendo la visión de CLISI, esta primera entrega consolida al 100 % el estándar **2D («foto + ficha»)** para pinturas, esculturas fotografiadas y especímenes. Sobre la misma base de metadatos, derechos de 2 capas y enlace `Commons ↔ Wikidata`, la Fase 2 incorporará captura y empaquetado de modelos **3D** (fotogrametría ligera y formatos abiertos compatibles con Wikimedia Commons).

---

## Arquitectura y stack tecnológico

| Carpeta | Propósito |
| :--- | :--- |
| `src/schema/` | Contratos Zod para los 4 perfiles (Darwin Core, Dublin Core, procedencia, sensibilidad), mapeos Commons/Wikidata, diccionario offline y motor legal modular (`VE` / `MX`). |
| `src/db/` | Persistencia offline en `IndexedDB` (`Dexie.js`), integridad `SHA-256`, miniaturas, cola reanudable (*Outbox*) y respaldo portátil `.zip`. |
| `src/export/` | Generador CSV RFC 4180 sin dependencias, QuickStatements, wikitexto, XML `oai_dc`, informe de auditoría y empaquetador `.zip` en navegador. |
| `src/ocr/` | Módulo aislado y 100 % lazy de lectura offline: preproceso `<canvas>`, homografía 3×3 (`perspectiva.ts`), recorte de 4 esquinas, convenciones locales, motor Tesseract y extractor determinista. |
| `src/wikimedia/` | Cliente OAuth 2.0 + PKCE, subida directa a Wikimedia Commons y creación/actualización en Wikidata con deduplicación y orquestador reanudable. |
| `proxy-wikimedia/` | Micro-puente OAuth 2.0 sin estado (*stateless*) en Cloudflare Workers (\$0, lista blanca anti-SSRF, cero almacenamiento). |
| `src/ui/` | Interfaz *Herbario de Gabinete* en React: editor en 5 pasos, visor con zoom, buscador/filtros offline, accesibilidad (`A−`/`A+`), colecciones, guía y respaldos. |
| `src/evaluacion/` | Comparador automático campo por campo contra registros de referencia para medir precisión en pruebas de uso. |
| `public/` | Ícono CURA, manifiesto PWA, fotografías locales de muestras reales y modelo `tesseract/spa.traineddata.gz` (`tessdata_fast`, 1.1 MB). |
| `data/` | 12 especímenes reales de GBIF Venezuela, 6 pinturas de la Galería de Arte Nacional (GAN), diccionario Wikidata verificado y set de prueba de uso. |
| `docs/` | Esquemas JSON Schema, marco legal (`licencias.md`), seguridad OAuth (`seguridad-y-privacidad.md`), exportación y protocolo de prueba (`guia-de-prueba.md`). |

### Stack verificado
* **Frontend y UI:** React 19 + TypeScript + Vite + Tailwind CSS v4 (*Herbario de Gabinete*)
* **Offline / PWA:** `vite-plugin-pwa` (Service Worker) + Dexie.js (`IndexedDB`)
* **OCR Offline (Lazy):** `tesseract.js` + `tessdata_fast` local (`spa.traineddata.gz`) + homografía 3×3 en TypeScript puro
* **Esquemas y Validación:** Zod 4 + JSON Schema (`ajv`)
* **Exportación y Publicación:** Generador CSV RFC 4180 en TypeScript puro (cero dependencias) + JSZip + Web Crypto API (`SHA-256`) + Wikimedia Commons / Wikidata API (OAuth 2.0 + PKCE)
* **Calidad y CI/CD:** Vitest (**20 suites · 222 tests pasando**) + `tsc --noEmit` + GitHub Actions + GitHub Pages

---

## Instalación, desarrollo y prueba de uso

Requisitos: [Node.js](https://nodejs.org) y [pnpm](https://pnpm.io).

```bash
pnpm install                # Instalar dependencias
pnpm dev                    # Servidor de desarrollo local
pnpm typecheck              # Verificación estricta de tipos (0 errores)
pnpm test                   # Suite completa (20 suites · 222 tests en verde)
pnpm build                  # Build de producción PWA en dist/ (con chunks OCR lazy)
pnpm exportar:ejemplos      # Genera salida/exportacion/ y salida/exportacion.zip de prueba
pnpm evaluar data/prueba-uso/referencia data/prueba-uso/participante-ejemplo
```

---

## Documentación adicional

* [Guía de esquemas de datos y 4 perfiles](docs/esquema-de-datos.md)
* [Marco legal y semáforo de licencias por país (`VE` / `MX`)](docs/licencias.md)
* [Exportación hacia GBIF, Wikimedia Commons, Wikidata y Dublin Core](docs/exportacion-y-evaluacion.md)
* [Política de seguridad y privacidad (OAuth 2.0 y publicación directa)](docs/seguridad-y-privacidad.md)
* [Protocolo de prueba de uso con personal de museo](docs/guia-de-prueba.md)
* [Despliegue del micro-puente OAuth en Cloudflare Workers (\$0)](proxy-wikimedia/README.md)

---

## Licencia, comunidad y equipo

* **Código fuente:** distribuido bajo [licencia MIT](LICENSE).
* **Video y divulgación del proyecto:** Creative Commons Attribution (**CC-BY**).
* **Muestras reales:** registros abiertos de [GBIF Venezuela](https://www.gbif.org/country/VE) (`CC0` / `CC BY 4.0`) y obras en dominio público de la Galería de Arte Nacional (Wikimedia Commons / Wikidata).
* **Comunidad:** desarrollado para el reto de [Wikimedistas CLISI GLAM Venezuela](https://meta.wikimedia.org/wiki/Wikimedistas_CLISI_GLAM_Venezuela) en **CoAfina 2026**.

**Organización:** [Analisis-de-Gatos](https://github.com/Analisis-de-Gatos)  
**Equipo:** [Juan Mendoza (`Jcosmic`)](https://github.com/Jcosmic) · [Eugenia Ramírez](https://github.com/eunight) · [Daniel Mendoza](https://github.com/Vzkey0) · [Angel Contreras](https://github.com/aangcontreras)
licencia: ccby
