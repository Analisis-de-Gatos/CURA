# Del cajón del museo a los datos abiertos

> **Reto 06 · CLISI — CoAfina 2026**  
> *Patrimonio científico venezolano en Wikimedia*  
> *(Nombre del repositorio provisional)*

Herramienta interna **gratuita ($0)**, de **software libre** y **offline-first** pensada para colecciones científicas y museos pequeños en Venezuela y Latinoamérica. Permite convertir fichas en papel y fotografías de especímenes en registros estructurados, revisables y exportables hacia **GBIF**, **Wikimedia Commons** y **Wikidata**.

---

## ¿Qué problema resuelve?

Muchas colecciones de zoología, botánica y museos locales conservan piezas valiosas que siguen invisibles fuera de sus gavetas porque sus fichas están en papel y el personal trabaja sin formación técnica especializada ni conexión estable a internet.

Esta aplicación actúa como un **puente sencillo y sin conexión** (no como otro museo virtual) para preparar los datos en estándares abiertos (**Darwin Core**, procedencia y licencias por archivo) y exportarlos listos para publicar en plataformas globales permanentes.

---

## Flujo de trabajo

```
1. Seleccionar  →  2. Registrar  →  3. Normalizar  →  4. Revisar y exportar
```

- **Offline-first:** funciona sin conexión desde el navegador (PWA + IndexedDB).
- **Licencias por archivo:** cada foto (espécimen, ficha en papel, detalle) lleva su propia licencia (`CC0`, `CC BY 4.0`, `CC BY-SA 4.0`, `Dominio Público` o `Restringido / No exportar`), adaptada al marco venezolano (60 años *post mortem* para obras y regla específica para especímenes naturales).
- **Exportación en lote (ZIP):** imágenes aprobadas renombradas por `catalogNumber`, `darwin_core.csv` (GBIF), CSV para OpenRefine (Wikimedia Commons), comandos QuickStatements (`test.wikidata.org`) y wikitexto.

---

## Estructura de carpetas

| Carpeta | Propósito |
| --- | --- |
| `src/schema/` | Contrato de datos (Darwin Core + procedencia), validaciones y motor de reglas de derechos/licencias. |
| `src/db/` | Almacenamiento local offline (IndexedDB / Dexie.js), gestión de fotos originales y miniaturas. |
| `src/export/` | Generación del paquete ZIP (`darwin_core.csv`, OpenRefine CSV, QuickStatements, wikitexto) y respaldo portátil. |
| `src/ui/` | Interfaz guiada sin jerga técnica (gestión, captura móvil, asistente de derechos, detalle/exportación). |
| `src/wikimedia/` | Plantillas, mapeos y utilidades para OpenRefine, Wikimedia Commons y Wikidata. |
| `data/` | Muestra curada de especímenes reales (GBIF Venezuela), QIDs de Wikidata y diccionarios de autocompletado. |
| `src/evaluacion/` | Comparación de los registros del personal con una versión de referencia (prueba de uso). |
| `docs/` | Guía de licencias (`licencias.md`), prueba de uso con biólogos (`prueba-uso.md`) y documentación del reto. |

---

## Stack previsto

- **Frontend:** React + Vite + TypeScript + Tailwind CSS
- **Offline / PWA:** `vite-plugin-pwa` + Dexie.js (IndexedDB)
- **Validación:** Zod
- **Exportación:** PapaParse + JSZip
- **Publicación:** OpenRefine 3.7+ → Wikimedia Commons / `test.wikidata.org` / GBIF
- **Despliegue:** GitHub Pages

---

## Cómo ejecutar

Requisito: [pnpm](https://pnpm.io). Node se instala solo, con la versión fijada en `package.json`.

```bash
pnpm install          # dependencias
pnpm dev              # la app en modo desarrollo (abre la dirección que indique)
pnpm build            # versión para publicar, en dist/ (funciona sin conexión como PWA)
pnpm test             # pruebas
```

En el primer uso, la app pide los datos del museo. Para probarla rápido: «Museo de ejemplo» y luego «Cargar piezas de ejemplo».

---

## Licencia

El código se publica bajo la [licencia MIT](LICENSE). Los datos de ejemplo de `data/ejemplos/` son ficticios.

---

## Autoría y organización

- **Creador:** `Jcosmic`
- **Organización:** [Analisis-de-Gatos](https://github.com/Analisis-de-Gatos)
