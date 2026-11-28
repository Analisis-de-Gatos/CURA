# Esquema de datos (`src/schema`)

Contrato de datos común para UI, almacenamiento offline y exportación. Está escrito con **Zod 4**; de él salen los tipos TypeScript, las validaciones con mensajes en español y el JSON Schema de `docs/json-schema/`, que pueden usar herramientas que no estén en TypeScript.

```ts
import { validarBorrador, validarParaExportar, evaluarDerechos, evaluarPublicacion } from './src/schema/index.ts';
```

## Idea general

```
Registro = campos comunes (núcleo) + bloque propio del perfil
           ├─ archivos[]       cada foto/escaneo con su licencia y la evaluación de derechos
           ├─ procedencia      de dónde sale cada dato (ficha, etiqueta…) y su texto original
           ├─ ingreso          cómo entró la pieza al museo (donación, colecta…)
           ├─ sensibilidad     especie amenazada, restos humanos, patrimonio comunitario
           └─ revision         borrador → en_revision → aprobado → exportado (con historial)
```

### Perfiles (tipos de pieza)

| Perfil | Cómo se capturan los datos | Bloque | Estándares de exportación |
| --- | --- | --- | --- |
| `biologico` | Términos Darwin Core (Occurrence, Event, Location, Taxon, Identification) | `dwc` | Darwin Core (GBIF), Dublin Core, Wikidata, Commons |
| `paleontologico` | Términos Darwin Core (`FossilSpecimen` + GeologicalContext) | `dwc` | Darwin Core (GBIF), Dublin Core, Wikidata, Commons |
| `geologico` | Términos DwC de lugar, colecta y contexto geológico + campos propios (Mindat) | `muestra`, `dwc` | Dublin Core, Wikidata, Commons |
| `cultural` | Términos Dublin Core + campos propios (inspirados en LIDO y Spectrum) | `dc` | Dublin Core, Wikidata, Commons |

En resumen: **Darwin Core** es el estándar de los seres vivos y los fósiles, y **Dublin Core** el de todas las piezas (y el único para minerales y objetos culturales). Esta información también está en `PERFILES_INFO[perfil].captura` y `.exportacion`.

Dentro de `dwc` las claves son **exactamente** los términos Darwin Core (`scientificName`, `eventDate`…), así que el mapeo a GBIF es directo. Hay tres excepciones: `recordedBy` e `identifiedBy` son listas de personas (al exportar se unen con ` | `), y los campos `*WikidataQid` son enlaces propios.

Lo mismo pasa con el bloque `dc` del perfil cultural:
- **Claves en inglés:** son términos Dublin Core exactos (`type`, `title`, `description`, `creator`, `created`, `spatial`, `medium`, `extent`, `subject`).
- **Claves en español:** son campos propios que Dublin Core no tiene (`fechaVerbatim`, `tecnicas`, `inscripciones`, `estadoConservacion`, `tipoWikidataQid`). Al exportar, su contenido va dentro de algún término Dublin Core; por ejemplo, las inscripciones van en `description`.

Una prueba automática comprueba que se cumpla esta regla.

**Para añadir un perfil**: crear `perfiles/<nuevo>.ts` con `borrador`, `publicable`, `REQUISITOS` y `RECOMENDADOS` (copiar la estructura de `geologico.ts`), añadir la clave a `PERFILES` en `comun/vocabularios.ts` y registrarlo en `perfiles/registro-perfiles.ts`.

## Configuración del museo

Son los datos que se escriben **una sola vez**, al instalar la app, y que luego se aplican solos a cada pieza y a cada foto (`src/schema/nucleo/museo.ts`). Hay ejemplos ficticios de un museo venezolano y uno mexicano en `data/configuracion/`.

| Dato | Para qué sirve |
| --- | --- |
| Institución (nombre, siglas, Wikidata) | Se copia en cada pieza nueva. Las siglas son `dwc:institutionCode`. |
| **País del museo** (`jurisdiccion`) | Decide qué ley de derechos de autor se aplica a todas las fotos y documentos. |
| Colecciones (nombre, siglas, tipo de pieza habitual) | Al elegir «Mamíferos», la pieza nueva ya es de tipo biológico y lleva `collectionCode = MAM`. |
| Licencia preferida para fotos | Se propone por defecto; el asistente de derechos la cambia si no es posible. |
| Licencia del conjunto de datos en GBIF | Solo se admite CC0, CC BY o CC BY-NC. |
| Formato del crédito | P. ej. `Foto: {autor} / {museo}`. |
| Cesión de derechos del personal | Si hay un documento firmado, no hace falta pedir autorización foto por foto al personal. Hay que indicar qué documento es. |
| Publicación (web, categoría de Commons, idioma) | Se usa al exportar. |
| Personas de contacto | Las pide GBIF para publicar el conjunto de datos. |

Funciones:
- `nuevoRegistro(config, { coleccion: 'MAM' })`: crea un borrador ya rellenado con el museo, la colección y el tipo de pieza.
- `entradaDerechosPredeterminada(config, datos)`: añade al asistente de derechos el país, la licencia preferida y la cesión del personal.
- `creditoFoto(config, autor)` y `titularDerechos(config)`: crédito y titular de cada foto.
- `opcionesExportacion(config)`: licencias e idioma para los mapeos de exportación.
- `revisarCoherenciaConMuseo(registro, config)`: avisa si una pieza dice ser de otro museo, de una colección desconocida o tiene fotos evaluadas con la ley de otro país (útil al importar datos).

## Validación en dos niveles

| Función | Uso | Qué exige |
| --- | --- | --- |
| `validarBorrador(datos)` | Guardar (incluso sin conexión) | Solo que lo escrito tenga un formato válido (fechas, coordenadas, QIDs…) y sea coherente (lat/long juntas, identificación posterior a la colecta). |
| `validarParaExportar(datos)` | Aprobar y exportar | Lo anterior, más los campos obligatorios del perfil y las licencias de los archivos confirmadas y permitidas por el motor de derechos. |

Las dos devuelven `{ ok, datos, errores, advertencias }`:
- `errores[]`: `{ ruta, campo, mensaje }`, donde `campo` es el nombre legible (p. ej. `Fotos y escaneos › n.º 1 › Licencia`).
- `advertencias[]`: campos **recomendados** que faltan. No impiden exportar.

### Campos obligatorios para publicar

- **Todos los perfiles**: institución (nombre y siglas), número de catálogo, procedencia de los datos y al menos un archivo. Cada archivo necesita el asistente de derechos completo, la licencia confirmada por una persona y, si la licencia lo exige, el crédito.
- **Biológico**: `scientificName`, `kingdom`, `countryCode`.
- **Paleontológico**: `scientificName`, `countryCode`.
- **Geológico**: `muestra.tipo`, `muestra.nombre`.
- **Cultural**: `dc.type` (qué es el objeto), `dc.description`.

La lista viva está en `PERFILES_INFO[perfil].requisitos` y `.recomendados`, que la UI puede usar para marcar los campos mínimos.

## Fechas

Las fechas siguen ISO 8601 parcial, como `dwc:eventDate`: `1987`, `1987-05`, `1987-05-14` o un intervalo `1950/1959`. Lo que aparezca en la ficha y no encaje en ese formato (por ejemplo «ca. 1950» o «marzo 48») se guarda en el campo *verbatim* correspondiente (`verbatimEventDate`, `fechaProduccion.verbatim`…). Ningún dato original se pierde.

## Procedencia por campo

`procedencia.porCampo` guarda, para cada ruta (p. ej. `"dwc.eventDate"`), el texto original, la imagen de la que se transcribió y el nivel de confianza. Con eso la persona revisora puede comparar el valor normalizado con lo que decía la ficha.

## Datos sensibles

Si `sensibilidad.especieAmenazada` está marcado:
- **GBIF**: las coordenadas se redondean a `generalizarCoordenadasA` (0.1° por defecto), no se exportan ni la localidad ni las coordenadas verbatim, y se rellenan `dataGeneralizations` e `informationWithheld`.
- **Wikidata y Commons**: no se publican ni el lugar ni las coordenadas.
- **Archivos**: el motor avisa de que hay que quitar el GPS (EXIF) de las fotos.

Los **restos humanos** y el **patrimonio indígena o comunitario** sin consentimiento documentado bloquean la publicación en todos los destinos.

## Mapeos (lo que consume `src/export/`)

| Función | Salida |
| --- | --- |
| `aFilaDarwinCore(registro, { licenciaDatos })` | Fila para `occurrence.txt`/CSV. Columnas y URIs en `TERMINOS_OCURRENCIA`. |
| `aFilasMultimedia(registro)` | Filas para la extensión GBIF Simple Multimedia. Solo incluye imágenes con licencia apta para GBIF. |
| `generarOccurrenceID(registro)` | `urn:catalog:<institución>:<colección>:<número>` si la ficha no trae un identificador propio. |
| `aElementoWikidata(registro)` | Etiquetas, descripciones y declaraciones. Lo que aún no tenga QID queda como `{ tipo: 'pendiente' }` para que una persona lo enlace. |
| `aPaginaCommons(registro, archivo)` | Nombre de archivo sugerido, `{{Information}}` o `{{Artwork}}`, plantillas de licencia y wikitexto. |
| `aDublinCore(registro)` | Descripción Dublin Core (DCMI Terms) de la **pieza** (`type = PhysicalObject`). Sirve para **todos** los perfiles. |
| `aDublinCoreArchivo(registro, archivo)` | Descripción Dublin Core de **cada imagen** (`type = StillImage`) con su propia licencia, enlazada a la pieza (`isFormatOf`). |
| `aXmlOaiDc(dc)` / `aDublinCoreSimple(dc)` | Reducción a los 15 elementos clásicos y XML `oai_dc` (OAI-PMH, DSpace, repositorios de bibliotecas). |
| `aFilaDublinCoreCsv(dc)` | Fila con columnas `dcterms:*` para los importadores CSV de Omeka S y Tainacan. |
| `evaluarPublicacion(registro)` | Para cada destino (GBIF, Wikidata, Commons): si el registro es apto y, si no lo es, por qué. |

### Darwin Core y Dublin Core: para qué sirve cada uno

- **Darwin Core** describe *ocurrencias de organismos* (qué especie, dónde y cuándo se colectó). Es lo que piden GBIF y su IPT. Solo aplica a especímenes biológicos y fósiles.
- **Dublin Core** es el estándar genérico de descripción de recursos que usan bibliotecas, archivos y repositorios. Cualquier pieza (un mineral, un microscopio, una ficha) se puede describir con él. En la app es el formato común para todos los perfiles y la puerta a repositorios institucionales (Omeka S, Tainacan, DSpace) y a agregadores (Europeana, cosechadores OAI-PMH).

### ¿Y Spectrum y LIDO?

No son estándares que la app use; solo sirvieron de referencia para decidir qué campos propios añadir al perfil cultural:

- **LIDO** es el formato de intercambio de los museos para objetos culturales. Sería el equivalente especializado de Darwin Core para esas piezas, y es mucho más detallado que Dublin Core. De LIDO se tomó la idea de registrar técnicas e inscripciones, pero la app **no** genera LIDO; tendría sentido añadirlo solo si se quiere publicar en Europeana o en redes de museos que lo exijan.
- **Spectrum** no es un formato de datos: es un manual de procedimientos para gestionar colecciones (cómo registrar un ingreso, un préstamo, un inventario). De ahí salen ideas como el número de objeto o la forma de ingreso.

Dublin Core se aplica como **mapeo de salida**, no como un perfil más. Los perfiles definen *qué se captura* según el tipo de pieza; Dublin Core es una de las formas de *publicarlo*. Así, ningún dato se captura dos veces.

Propiedades de Wikidata usadas (todas verificadas en noviembre de 2026): P31, P195, P217 (calificada con P195), P276, P10241 (individuo de taxón), P13914 (recolector), P575, P189, P625, P170, P571 (con P1319/P1326 si la fecha es un intervalo), P1071, P186, P1684, P1476, P2048/P2049/P2043/P2386/P2067, P1028, P18 y P373.

**Minerales y rocas en Wikidata.** Wikidata no tiene un elemento consolidado para «muestra mineral». Las piezas individuales que ya existen se tipifican por su material: el Diamante Hope es «instancia de: diamante» y el meteorito de Allende, «instancia de: meteorito». La app sigue esa convención: `P31` toma el valor de `muestra.materialWikidataQid` (por ejemplo, cuarzo). Los meteoritos sin material indicado usan Q60186. Si no hay ninguno de los dos, la declaración queda pendiente para que una persona elija el elemento.

## Archivos

- `src/schema/comun/`: primitivos (fechas, QID, coordenadas), vocabularios y errores en español.
- `src/schema/nucleo/`: registro base, archivo, procedencia y revisión.
- `src/schema/perfiles/`: los cuatro perfiles y su registro.
- `src/schema/derechos/`: licencias, jurisdicciones, sensibilidad y el motor de derechos (ver [licencias.md](licencias.md)).
- `src/schema/mapeos/`: Darwin Core, Wikidata y Commons.
- `data/ejemplos/`: registros **ficticios** de cada perfil, uno de ellos inválido a propósito.
- `docs/json-schema/`: se genera con `pnpm schemas:json`.

## Comandos

```bash
pnpm install        # instala dependencias (y Node, fijado en devEngines)
pnpm typecheck
pnpm test
pnpm schemas:json   # regenera docs/json-schema/
```
