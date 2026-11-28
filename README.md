# Del cajón del museo a los datos abiertos

> **Reto 06 · CLISI — CoAfina 2026**  
> *Patrimonio científico y cultural venezolano en Wikimedia y GBIF*  
> 🌐 **[Abrir aplicación en vivo (PWA Offline-First)](https://analisis-de-gatos.github.io/del-cajon-del-museo-a-los-datos-abiertos/)**

[![Tests](https://img.shields.io/badge/tests-178%20pasando-2e7d32)]()
[![Offline-First](https://img.shields.io/badge/PWA-100%25%20Offline--First-1b4332)]()
[![Licencia](https://img.shields.io/badge/licencia-MIT-blue)](LICENSE)

Herramienta interna **gratuita ($0)**, de **software libre** y **100 % offline-first** diseñada para museos pequeños, herbarios y colecciones científicas o patrimoniales en Venezuela y Latinoamérica. Convierte fichas en papel y fotografías de especímenes u obras en registros estructurados, validados legalmente y listos para publicar en **GBIF**, **Wikimedia Commons** y **Wikidata**.

---

## ¿Qué problema resuelve?

En los depósitos de museos, herbarios universitarios y archivos locales se conservan millones de especímenes biológicos, fósiles y obras patrimoniales que permanecen invisibles fuera de sus gavetas por tres barreras reales:

1. **Conectividad nula o inestable** dentro de los depósitos y salas de resguardo.
2. **Incertidumbre legal** sobre derechos de autor al fotografiar piezas, fichas manuscritas u obras de arte.
3. **Complejidad técnica** de los esquemas internacionales (Darwin Core, Dublin Core, OpenRefine, QuickStatements).

Esta aplicación —con identidad visual de **Herbario de Gabinete**— actúa como un **puente humano y sin conexión** que traduce el trabajo cotidiano del curador a estándares abiertos internacionales, sin necesidad de servidores, suscripciones ni formación técnica especializada.

---

## Características principales

- **100 % Offline-First y portable (PWA + IndexedDB):** Funciona sin internet desde cualquier teléfono o computadora. Incluye **respaldo portátil en `.zip`** (datos + fotografías originales) para mover trabajo entre dispositivos sin depender de la nube.
- **Equilibrio entre ciencias naturales y patrimonio cultural:** Soporta perfiles especializados para **especímenes biológicos, paleontológicos y geológicos** (Darwin Core) y **obras de arte 2D / patrimonio cultural** (Dublin Core), con muestras curadas reales de **GBIF Venezuela** y la **Galería de Arte Nacional (GAN)**.
- **Semáforo legal de 2 capas por archivo:** Asistente guiado adaptado a la legislación de **Venezuela** (60 años *post mortem*) y **México** (100 años *post mortem*). Evalúa cada fotografía por separado (`CC0`, `CC BY 4.0`, `CC BY-SA 4.0`, `Dominio Público` o `Restringido / No exportar`) y **bloquea automáticamente** los archivos restringidos para que nunca entren al paquete `.zip` público.
- **Accesibilidad e inclusión:** Soporte para **descripción accesible (texto alternativo)** por cada imagen cargada, navegación completa por teclado, alto contraste y visor de ficha física con zoom para transcripción cómoda.
- **Exportación lista para publicar (`.zip`):** Genera en el navegador un paquete validado con:
  - `darwin-core/occurrence.csv` listo para **GBIF**.
  - `commons/commons.csv`, wikitexto e imágenes aptas renombradas por `catalogNumber` para **OpenRefine / Wikimedia Commons**.
  - `wikidata/quickstatements.txt` con declaraciones y QIDs enlazados (`P18`, taxonomía, colecciones).
  - `LEEME.txt` con instrucciones paso a paso para personal no técnico.

---

## Flujo de trabajo en 5 pasos

```
1. Fotos  →  2. Ficha (literal)  →  3. Datos (normalizados)  →  4. Derechos  →  5. Revisar y exportar
```

1. **Fotos:** Captura la pieza/obra y su ficha en papel por separado, conservando los binarios originales con hash `SHA-256`, miniaturas locales y texto alternativo accesible.
2. **Ficha:** Transcripción literal tal cual aparece en el papel (*verbatim*) con visor de imagen con zoom para no perder la fuente histórica.
3. **Datos:** Normalización guiada a **Darwin Core** o **Dublin Core** con validación en vivo mediante **Zod** y autocompletado con diccionarios de Wikidata.
4. **Derechos:** Evaluación legal archivo por archivo con veredicto claro (**Apto** en verde vs. **Restringido · No ZIP** en terracota).
5. **Revisar y exportar:** Control de calidad (Borrador → En revisión → Aprobado) y generación del paquete `.zip` final.

---

## Arquitectura y estructura del proyecto

| Carpeta | Propósito |
| --- | --- |
| `src/schema/` | Contratos de datos (Darwin Core, Dublin Core, procedencia), validaciones Zod, diccionarios Wikidata y motor legal de derechos. |
| `src/db/` | Capa de persistencia offline en IndexedDB (`Dexie.js`), cálculo de integridad `SHA-256`, miniaturas y respaldo portátil `.zip`. |
| `src/export/` | Generación del paquete `.zip` final (`occurrence.csv`, `commons.csv`, `quickstatements.txt`, wikitexto y `LEEME.txt`). |
| `src/ui/` | Interfaz *Herbario de Gabinete* en React: editor de 5 pasos, visor con zoom, filtros de estado y gestión del museo. |
| `src/evaluacion/` | Motor de comparación automática contra registros de referencia para medir precisión y tiempos en pruebas de uso. |
| `data/` | Muestras reales de GBIF Venezuela (12 especímenes), Galería de Arte Nacional (6 obras), diccionario Wikidata y set de prueba. |
| `docs/` | Esquemas JSON Schema generados, guía legal (`licencias.md`), protocolo de prueba de uso (`guia-de-prueba.md`) y documentación técnica. |

---

## Stack tecnológico

- **Frontend y UI:** React 19 + TypeScript + Vite + CSS modular (*Herbario de Gabinete*)
- **Offline / PWA:** `vite-plugin-pwa` (Service Worker) + Dexie.js (IndexedDB)
- **Esquemas y Validación:** Zod + JSON Schema
- **Exportación y Empaquetado:** PapaParse + JSZip + Web Crypto API (`SHA-256`)
- **Testing y Calidad:** Vitest (178 pruebas unitarias y de integración)
- **Despliegue:** GitHub Pages + GitHub Actions

---

## Instalación, desarrollo y evaluación

Requisito: [Node.js](https://nodejs.org) y [pnpm](https://pnpm.io).

```bash
pnpm install              # Instalar dependencias
pnpm dev                  # Levantar servidor de desarrollo local
pnpm test                 # Ejecutar la suite completa (178 tests en verde)
pnpm build                # Compilar versión de producción PWA en dist/
pnpm evaluar              # Evaluar resultados de la prueba de uso frente a referencia
```

> **Modo rápido de demostración:** En la pantalla inicial, selecciona **«Museo de ejemplo»** y carga las muestras reales de **GBIF Venezuela** y la **Galería de Arte Nacional** para explorar el flujo completo en segundos.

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