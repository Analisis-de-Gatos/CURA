# CURA — Del cajón del museo a los datos abiertos

> **Reto 06 · CLISI — CoAfina 2026**  
> *Cultura y Registro Abierto · Patrimonio científico y cultural en Wikimedia y GBIF*  
> 🌐 **[Abrir aplicación en vivo (PWA Offline-First)](https://analisis-de-gatos.github.io/del-cajon-del-museo-a-los-datos-abiertos/)**

[![Tests](https://img.shields.io/badge/tests-210%20pasando-2e7d32)]()
[![Offline-First](https://img.shields.io/badge/PWA-100%25%20Offline--First-1b4332)]()
[![Licencia](https://img.shields.io/badge/licencia-MIT-blue)](LICENSE)

Herramienta interna **gratuita ($0)**, de **software libre** y **100 % offline-first** diseñada para museos pequeños, herbarios y colecciones científicas o patrimoniales en Venezuela, México y Latinoamérica. Convierte fichas en papel y fotografías de especímenes u obras en registros estructurados, validados legalmente y listos para publicar en **GBIF**, **Wikimedia Commons** y **Wikidata**.

---

## ¿Qué problema resuelve?

En los depósitos de museos, herbarios universitarios y archivos locales se conservan millones de especímenes biológicos, fósiles y obras patrimoniales que permanecen invisibles fuera de sus gavetas por tres barreras reales:

1. **Conectividad nula o inestable** dentro de los depósitos y salas de resguardo.
2. **Incertidumbre legal** sobre derechos de autor al fotografiar piezas, fichas manuscritas u obras de arte.
3. **Complejidad técnica** de los esquemas internacionales (Darwin Core, Dublin Core, OpenRefine, QuickStatements).

**CURA** —con identidad visual de **Herbario de Gabinete**— actúa como un **puente humano y sin conexión** que traduce el trabajo cotidiano del biólogo o curador a estándares abiertos internacionales, sin necesidad de servidores costosos, suscripciones ni formación técnica especializada.

---

## Características principales

- **100 % Offline-First y portable (PWA + IndexedDB):** Funciona sin internet desde cualquier teléfono o computadora. Incluye **respaldo portátil en `.zip`** (registros + fotografías originales), buscador/filtros combinables por colección, estado y perfil 100 % offline, e indicador discreto de conectividad en cabecera (punto verde parpadeante *En línea* / punto ámbar *Desconectado*).
- **Equilibrio entre ciencias naturales y patrimonio cultural:** Soporta perfiles especializados para **especímenes biológicos, paleontológicos y geológicos** (Darwin Core) y **obras de arte 2D / patrimonio cultural** (Dublin Core), gestión flexible de colecciones (crear desde *Piezas* o quitar desde *Museo* sin borrar piezas registradas) y muestras reales curadas de **GBIF Venezuela** y la **Galería de Arte Nacional (GAN)** con imágenes locales offline.
- **Asistente OCR liviano 100 % offline (Beta · rama dedicada `feat/lectura-ficha-ocr`):** Módulo aislado y opcional que extrae texto de fotos de fichas en papel directamente en el dispositivo con Tesseract (`tessdata_fast`, 1.1 MB en local, carga diferida con `0 KB` en el bundle inicial) para teléfonos modestos (1–2 GB RAM). Incluye:
  - **Recorte interactivo de 4 esquinas** con corrección de perspectiva 3×3 para fichas fotografiadas en ángulo.
  - **Menú local de convenciones del museo** (guardado en el navegador) para definir prefijos propios de catálogo/campos, equivalencias de localidades/abreviaturas (ej. `Acapulco → Guerrero`) y membretes institucionales a ignorar.
  - **Vista previa editable + checklist con confianza** que nunca sobrescribe trabajo manual y registra trazabilidad en `procedencia`.
- **Semáforo legal de 2 capas por archivo:** Asistente guiado adaptado a la legislación de **Venezuela** (60 años *post mortem*) y **México** (100 años *post mortem*), más modal único de términos y privacidad al primer ingreso. Evalúa cada fotografía por separado (`CC0`, `CC BY 4.0`, `CC BY-SA 4.0`, `Dominio Público` o `Restringido / No exportar`) y **bloquea automáticamente** los archivos restringidos para que nunca entren al paquete `.zip` ni a subidas públicas.
- **Accesibilidad e inclusión:** Controles compactos **`A−` / `A+`** con límites controlados para escalar la tipografía de toda la interfaz, **descripción accesible (texto alternativo)** por cada fotografía, navegación completa por teclado, alto contraste y visor modal de ficha física con zoom (`100 % / 175 % / 250 %`).
- **Exportación `.zip` y publicación directa a Wikimedia:**
  - Genera en el navegador un paquete `.zip` seleccionable y validado con `darwin-core/occurrence.csv` (**GBIF**), `commons/commons.csv` + wikitexto + imágenes aptas renombradas por `catalogNumber` (**Wikimedia Commons / OpenRefine**), `wikidata/quickstatements.txt` con QIDs enlazados (**Wikidata**) y `LEEME.txt` en lenguaje claro.
  - Incluye **subida directa opcional a Wikimedia Commons y Wikidata** mediante OAuth en entorno público (con cierre automático de sesión al cerrar la pestaña y cola reanudable).

---

## Paso a paso: flujo de trabajo del biólogo / catalogador

```text
0. Preparar museo (1 sola vez)
        ↓
1. Fotos  →  2. Ficha (literal + OCR beta)  →  3. Datos (normalizados)  →  4. Derechos  →  5. Revisar, exportar o publicar
```

0. **Configuración única del gabinete (o modo demostración):** Al entrar por primera vez, se aceptan los términos de privacidad local y se registran los datos del museo (nombre, siglas, país `VE`/`MX`, licencia preferida para fotos y secciones/colecciones). También se puede cargar un **Museo de ejemplo** o restaurar un respaldo `.zip`.
1. **Fotos:** En el depósito (aun sin internet), el biólogo crea una pieza en su colección y fotografía el espécimen/obra y su ficha física por separado. Cada imagen guarda su binario original con huella `SHA-256`, miniatura local y texto alternativo accesible.
2. **Ficha (transcripción literal + asistente OCR opcional):** Con la foto de la ficha fija a la vista (y visor modal con zoom hasta `250 %`), transcribe el papel **tal cual está escrito** (*verbatim*). De forma opcional, puede pulsar el **Asistente OCR offline (`Beta · Opcional`)**, recortar las 4 esquinas si la foto salió torcida, ajustar sus **Convenciones** locales (prefijos o abreviaturas propias), leer el texto en el dispositivo, editar la vista previa y aplicar solo los campos verificados sin sobrescribir lo escrito manualmente.
3. **Datos (normalización guiada):** Traduce la ficha literal a campos estructurados **Darwin Core** (taxonomía, colector, fecha ISO, localidad, coordenadas, altitud, formación/periodo) o **Dublin Core** (título, autor, técnica, dimensiones, inscripciones), con validación en vivo mediante **Zod**, sugerencias de Wikidata y la foto de la ficha siempre consultable.
4. **Derechos (semáforo legal por archivo):** Responde preguntas breves sobre autoría y permisos por cada foto. El motor legal asigna automáticamente la licencia correcta y muestra un veredicto claro (**Apto** en verde vs. **Restringido · No ZIP** en terracota).
5. **Revisar, exportar o publicar + respaldo:** Marca la pieza como *En revisión* o *Aprobada*. Desde **Exportar** puede descargar el `.zip` completo (o solo las piezas seleccionadas) para GBIF/Commons/Wikidata, o publicar directamente en **Wikimedia Commons y Wikidata** cuando tenga conexión. Al final de la jornada, descarga una **copia de seguridad portátil (`.zip`)** desde **Museo**.

---

## Arquitectura y estructura del proyecto

| Carpeta | Propósito |
| --- | --- |
| `src/schema/` | Contratos de datos (Darwin Core, Dublin Core, procedencia), validaciones Zod, diccionarios Wikidata y motor legal de derechos (`VE` / `MX`). |
| `src/db/` | Capa de persistencia offline en IndexedDB (`Dexie.js`), cálculo de integridad `SHA-256`, miniaturas, cola de publicación y respaldo portátil `.zip`. |
| `src/export/` | Generación del paquete `.zip` final (`occurrence.csv`, `commons.csv`, `quickstatements.txt`, wikitexto y `LEEME.txt`). |
| `src/ocr/` | *(Rama `feat/lectura-ficha-ocr`)* Módulo aislado y 100 % lazy de lectura de fichas offline: preprocesamiento `<canvas>`, homografía 3×3 (`perspectiva.ts`), recorte de 4 esquinas, convenciones locales del museo, motor Tesseract y extractor determinista por perfil. |
| `src/wikimedia/` | Cliente OAuth, subida directa a Wikimedia Commons y creación/enlace de ítems en Wikidata con orquestador reanudable. |
| `src/ui/` | Interfaz *Herbario de Gabinete* en React: editor de 5 pasos, visor con zoom, buscador/filtros offline, accesibilidad (`A−`/`A+`), gestión de colecciones y respaldos. |
| `src/evaluacion/` | Motor de comparación automática contra registros de referencia para medir precisión y tiempos en pruebas de uso. |
| `public/` | Ícono de marca CURA, manifiesto PWA, imágenes locales de muestras reales y modelo `tesseract/spa.traineddata.gz` (`tessdata_fast`, 1.1 MB). |
| `data/` | Muestras reales de GBIF Venezuela (12 especímenes), Galería de Arte Nacional (6 obras), diccionario Wikidata y set de prueba. |
| `docs/` | Esquemas JSON Schema generados, guía legal (`licencias.md`), protocolo de prueba de uso (`guia-de-prueba.md`) y documentación técnica. |

---

## Stack tecnológico

- **Frontend y UI:** React 19 + TypeScript + Vite + Tailwind CSS (*Herbario de Gabinete*)
- **Offline / PWA:** `vite-plugin-pwa` (Service Worker) + Dexie.js (IndexedDB)
- **OCR Offline (Lazy):** `tesseract.js` + `tessdata_fast` local (`spa.traineddata.gz`) + homografía proyectiva 3×3 en TypeScript puro
- **Esquemas y Validación:** Zod + JSON Schema
- **Exportación y Publicación:** PapaParse + JSZip + Web Crypto API (`SHA-256`) + Wikimedia Commons / Wikidata API (OAuth)
- **Testing y Calidad:** Vitest (**19 suites, 210 pruebas** unitarias y de integración) + `tsc --noEmit`
- **Despliegue:** GitHub Pages + GitHub Actions

---

## Instalación, desarrollo y evaluación

Requisito: [Node.js](https://nodejs.org) y [pnpm](https://pnpm.io).

```bash
pnpm install              # Instalar dependencias
pnpm dev                  # Levantar servidor de desarrollo local
pnpm typecheck            # Verificar tipos con TypeScript (0 errores)
pnpm test                 # Ejecutar la suite completa (19 suites · 210 tests en verde)
pnpm build                # Compilar versión de producción PWA en dist/ (chunks OCR lazy)
pnpm evaluar              # Evaluar resultados de la prueba de uso frente a referencia
```

> **Modo rápido de demostración:** En la pantalla inicial, selecciona **«Museo de ejemplo»** (`VE` o `MX`) y carga la **muestra rápida real**, los especímenes de **GBIF Venezuela** o las pinturas de la **Galería de Arte Nacional** para explorar el flujo completo —con fotos incluidas— en segundos y sin internet.

---

## Documentación adicional

- [Guía de esquemas de datos](docs/esquema-de-datos.md)
- [Marco legal y licencias por país](docs/licencias.md)
- [Exportación hacia GBIF, Commons y Wikidata](docs/exportacion-y-evaluacion.md)
- [Protocolo de prueba de uso con curadores y biólogos](docs/guia-de-prueba.md)

---

## Licencia y equipo

El código fuente se distribuye bajo la [licencia MIT](LICENSE). Los datos de ejemplo sintéticos se encuentran en `data/ejemplos/` y las muestras reales provienen de registros abiertos de GBIF y patrimonio en dominio público.

- **Organización:** [Analisis-de-Gatos](https://github.com/Analisis-de-Gatos)
- **Equipo de desarrollo:** Juan, Eugenia Ramírez, Daniel y Angel.
