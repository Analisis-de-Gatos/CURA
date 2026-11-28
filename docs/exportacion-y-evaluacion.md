# Exportación, enlaces a Wikidata y evaluación de la prueba de uso

Este documento explica las tres piezas que convierten los registros en un entregable verificable:

1. **Diccionario de Wikidata:** enlaza las piezas sin necesidad de conexión.
2. **Paquete de exportación:** genera los archivos que se suben a cada destino.
3. **Evaluación de la prueba de uso:** mide la calidad de lo que registra el personal.

```bash
pnpm exportar:ejemplos                     # genera salida/exportacion/ y salida/exportacion.zip
pnpm evaluar <referencia> <participante>   # informe de la prueba de uso
```

---

## 1. Diccionario de Wikidata (`data/wikidata/diccionario.json`)

La herramienta no busca en Wikidata en línea. Usa un **diccionario preparado de antemano** que asocia nombres con sus códigos de Wikidata. Así la exportación no deja «pendientes» los datos más comunes (taxón, estado, material, tipo de objeto), aunque no haya conexión.

```json
{ "tipo": "lugar", "etiqueta": "Mérida", "qid": "Q165582", "nivel": "estado", "verificado": "2026-11-27" }
```

- **Tipos de entrada:** `taxon`, `lugar`, `material`, `tipoObjeto`, `persona`, `institucion`, `coleccion`.
- **Lugares con nivel** (`pais`, `estado`, `municipio`, `ciudad`, `region`, `sitio`), para no confundir el **estado** Mérida (Q165582) con la **ciudad** de Mérida (Q23551). Si un nombre es ambiguo, no se enlaza.
- **Coincidencia sin importar mayúsculas, acentos ni signos.** Los nombres científicos se comparan sin el autor: «Didelphis marsupialis Linnaeus, 1758» se busca como «Didelphis marsupialis».
- **Nunca sobrescribe** un código que una persona ya escribió.
- **Informa lo que no encontró** (`sinEnlace`), para ir completando el diccionario.
- **Para un museo nuevo:** añadir sus taxones, lugares y materiales frecuentes. Cada código debe comprobarse en wikidata.org y anotarse la fecha en `verificado`.

Todos los códigos del diccionario actual se verificaron en wikidata.org el 27/11/2026.

Función: `enlazarConWikidata(registro, diccionario)` en `src/schema/enlazado/diccionario.ts`.

---

## 2. Paquete de exportación (`src/export/`)

`generarPaquete(registros, configuracionMuseo, { diccionario, imagenes })` revisa cada registro y produce todos los archivos. `comprimirZip(archivos)` los empaqueta en un ZIP.

```
exportacion/
├── LEEME.txt                      qué es cada archivo y cómo usarlo, en lenguaje llano
├── informe.json                   qué se incluyó en cada destino, qué no y por qué
├── darwin-core/occurrence.csv     GBIF: una fila por espécimen
├── darwin-core/multimedia.csv     GBIF: extensión de imágenes
├── wikidata/quickstatements.txt   Wikidata: comandos para QuickStatements
├── commons/commons.csv            Commons: una fila por imagen (para OpenRefine)
├── commons/paginas/*.txt          Commons: texto de la página de cada imagen (subida manual)
├── dublin-core/piezas.csv         catálogos (Omeka S, Tainacan)
├── dublin-core/imagenes.csv
├── dublin-core/oai_dc/*.xml       repositorios OAI-PMH / DSpace
└── imagenes/*                     las fotos con su nombre para Commons (si se entregan)
```

### Qué entra en cada destino

| Destino | Entra si… |
| --- | --- |
| Todos | El registro es válido para exportar y está **aprobado** |
| GBIF | Es un ser vivo o un fósil. Las especies sensibles salen con la ubicación generalizada |
| Commons | La imagen tiene una licencia aceptada por Commons. Cada imagen se evalúa por separado |
| Wikidata | No hay bloqueos por sensibilidad. Las declaraciones sin código de Wikidata se omiten y se listan en el informe |
| Dublin Core | No hay bloqueos por sensibilidad. Las imágenes restringidas no se incluyen |

### Detalles de QuickStatements

La sintaxis se verificó en la ayuda oficial (*Help:QuickStatements*):
- **Elementos nuevos:** se crean con `CREATE` y `LAST`.
- **Piezas que ya tienen código de Wikidata:** se actualizan en lugar de crear un duplicado.
- **Fechas** con precisión de año, mes o día (`+1948-03-01T00:00:00Z/10`). Los intervalos usan los calificadores «fecha más temprana» y «fecha más tardía».
- **Cantidades** con unidad (`32U174728` son 32 cm) y **coordenadas** con el formato `@lat/lon`.
- **Orden necesario:** primero se suben las fotos a Commons y después se ejecuta QuickStatements. La línea de la imagen (P18) falla si la foto aún no existe en Commons.
- **Cuenta:** QuickStatements requiere una cuenta autoconfirmada en Wikidata.

### Cómo comprobar los archivos con las herramientas oficiales

| Archivo | Herramienta | Qué demuestra |
| --- | --- | --- |
| `darwin-core/occurrence.csv` | [Validador de datos de GBIF](https://www.gbif.org/tools/data-validator) | Que los campos Darwin Core son correctos para GBIF |
| `wikidata/quickstatements.txt` | [QuickStatements](https://quickstatements.toolforge.org) | Que los datos se pueden cargar en Wikidata |
| `commons/paginas/*.txt` | Vista previa de cualquier página de Commons | Que las plantillas de descripción y licencia se ven bien |
| `dublin-core/oai_dc/*.xml` | Un validador XML con el esquema `oai_dc.xsd` | Que el XML es válido para repositorios |

**Sobre `test.wikidata.org`:** sirve para practicar, pero allí los códigos Q son distintos de los de Wikidata real (Q717 no es Venezuela). Las líneas con códigos Q fallarán o apuntarán a otra cosa. Para una prueba real conviene cargar **un solo elemento** en Wikidata y revisarlo.

---

## 3. Evaluación de la prueba de uso (`src/evaluacion/`)

El reto pide una **prueba de uso por personal de museo**. Esta herramienta convierte esa prueba en un resultado medible.

### Cómo se hace

1. El equipo transcribe con cuidado las fichas de la muestra: es la **versión de referencia** (`data/prueba-uso/referencia/`).
2. Cada participante del museo registra las mismas fichas con la herramienta. Sus registros se guardan en `data/prueba-uso/<participante>/`.
3. Se ejecuta `pnpm evaluar data/prueba-uso/referencia data/prueba-uso/<participante>`.

### Qué mide

| Resultado | Significado | ¿Cuenta como acierto? |
| --- | --- | :-: |
| ✅ Correcto | Igual a la referencia | Sí |
| 🟡 Casi | Solo cambian mayúsculas, acentos o signos («merida» y «Mérida») | Sí |
| ❌ Incorrecto | Valor distinto | No |
| ⬜ Faltante | No se llenó | No |
| ➕ Sobrante | Dato extra que no estaba en la referencia | No resta |

- **Qué cuenta:** solo los datos que la persona transcribe. Lo que rellena la configuración del museo (institución, colección) y las casillas sin marcar no entran en la precisión.
- **Licencias:** también se compara la licencia elegida para cada tipo de imagen, lo que evalúa el asistente de derechos.
- **Contenido del informe:** precisión global, precisión por pieza, si cada pieza quedó lista para exportar, campos con más errores y el detalle de cada error.

### Ejemplo

`data/prueba-uso/participante-ejemplo/` es **ficticio**, con errores introducidos a propósito. Su informe muestra, entre otros:

| Pieza | Campo | Referencia | Registrado |
| --- | --- | --- | --- |
| MAM-0104 | Longitud (decimal) | -71.1561 | 71.1561 |
| MAM-0104 | Licencia de: Foto de la pieza | cc-by-4.0 | cc-by-sa-4.0 |
| PAL-0012 | Formación | Urumaco | Urumacco |
| GEO-0450 | Medidas | … peso 240 g | … peso 24 g |

### Lo que el informe no mide

Conviene anotarlo a mano durante la prueba:
- el **tiempo** que tarda cada persona por ficha;
- **dónde duda** o pide ayuda;
- su **opinión**: ¿se entienden las preguntas?, ¿qué cambiaría?
