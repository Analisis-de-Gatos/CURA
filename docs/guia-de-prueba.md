# Guía de prueba: del cajón a internet, con y sin la herramienta

> Esta guía explica **qué hay que hacer, en qué orden y para qué sirve cada paso** para llevar unas pocas fichas de museo hasta internet. Sirve para dos cosas:
>
> 1. **Probar la herramienta** de principio a fin con una muestra pequeña.
> 2. **Comparar** cómo es el mismo trabajo **a mano**, sin la herramienta, y medir la diferencia.
>
> Está escrita para cualquier persona, sin conocimientos técnicos. Las palabras nuevas se explican en el [glosario](#glosario) del final.

---

## Índice

- [Antes de empezar](#antes-de-empezar)
- [Cómo comparar «con» y «sin» la herramienta](#cómo-comparar-con-y-sin-la-herramienta)
- [Paso 1. Elegir la muestra](#paso-1-elegir-la-muestra)
- [Paso 2. Buscar los códigos de Wikidata](#paso-2-buscar-los-códigos-de-wikidata)
- [Paso 3. Registrar las fichas](#paso-3-registrar-las-fichas)
- [Paso 4. Decidir los permisos de cada foto](#paso-4-decidir-los-permisos-de-cada-foto)
- [Paso 5. Preparar los archivos para cada destino](#paso-5-preparar-los-archivos-para-cada-destino)
- [Paso 6. Comprobar antes de publicar](#paso-6-comprobar-antes-de-publicar)
- [Paso 7. Publicar en internet](#paso-7-publicar-en-internet)
- [Paso 8. Medir la calidad del trabajo](#paso-8-medir-la-calidad-del-trabajo)
- [Resumen: con y sin la herramienta](#resumen-con-y-sin-la-herramienta)
- [Hoja para anotar los resultados](#hoja-para-anotar-los-resultados)
- [Cosas que aún hay que confirmar](#cosas-que-aún-hay-que-confirmar)
- [Glosario](#glosario)

---

## Antes de empezar

### Qué es lo que vamos a hacer

Imagina que tienes **5 tarjetas de papel** (fichas) de un museo, cada una con los datos de una pieza: un animal, un fósil, una piedra o un objeto antiguo. Queremos que esas piezas aparezcan en internet:

| Destino | Es como… | Qué recibe |
| --- | --- | --- |
| **Wikimedia Commons** | Un álbum de fotos gigante y libre | Las fotos |
| **Wikidata** | Una enciclopedia para computadoras | La descripción de cada pieza |
| **Catálogo en línea** (Omeka S, Tainacan) | El catálogo digital del museo | Descripción y fotos |
| **GBIF** | Un mapa mundial de los seres vivos | Datos de animales, plantas y fósiles |

### Qué necesitas

| Qué | Para qué | ¿Obligatorio? |
| --- | --- | :-: |
| **5 a 10 fichas** con sus piezas | Es la muestra que vamos a llevar a internet | Sí |
| **Permiso del museo** para usar esas fichas y fotos | Sin permiso no se puede publicar nada | Sí |
| **Un móvil con cámara** | Fotografiar piezas y fichas | Sí |
| **Una computadora con internet** | Buscar códigos, comprobar y publicar | Sí |
| **Una cuenta de Wikimedia** (gratuita), creada **varios días antes** | Subir fotos y datos. Algunas herramientas exigen una cuenta con algunos días de antigüedad | Sí |
| **Una hoja de cálculo** (Excel, LibreOffice, Google Sheets) | Trabajar a mano y anotar resultados | Sí |
| **Un cronómetro** (el del móvil sirve) | Medir cuánto tarda cada paso | Sí, para comparar |
| **Una persona técnica del equipo** | Solo para ejecutar el evaluador automático (`pnpm evaluar`) al final de la prueba | Opcional |
| **Una institución aliada que publique en GBIF** | Solo para llegar a GBIF | No, para esta prueba |

> **Estado de la herramienta (noviembre de 2026):** **CURA** ya cuenta con interfaz web/móvil 100 % offline-first ([analisis-de-gatos.github.io/CURA/](https://analisis-de-gatos.github.io/CURA/)) para todo el flujo de registro, derechos, exportación `.zip` y publicación directa a Wikimedia. Solo el evaluador comparativo del paso 8 (`pnpm evaluar`) se ejecuta por terminal.

---

## Cómo comparar «con» y «sin» la herramienta

Para que la comparación sea justa:

1. **Usa las mismas fichas** en las dos formas de trabajo.
2. **Que lo hagan personas distintas**, o la misma persona con fichas distintas pero parecidas. Si alguien hace primero el trabajo a mano y luego repite las mismas fichas con la herramienta, la segunda vez irá más rápido porque ya conoce las fichas, y eso no es mérito de la herramienta.
3. **Mide lo mismo en cada paso:**

| Qué medir | Cómo | Para qué |
| --- | --- | --- |
| ⏱️ **Tiempo** | Cronómetro por paso y por ficha | Saber cuánto trabajo ahorra la herramienta |
| ❌ **Errores** | Comparar con la «versión correcta» (paso 8) | Saber si la herramienta ayuda a equivocarse menos |
| ❓ **Dudas** | Anotar cada vez que la persona no sabe qué hacer o pide ayuda | Encontrar lo que hay que explicar mejor |
| 🔁 **Pasos repetidos** | Anotar cuando hay que volver atrás a corregir | Ver dónde se pierde tiempo |
| 💬 **Opinión** | Preguntar al final: ¿fue fácil?, ¿qué cambiarías? | Mejorar la herramienta |

Al final de la guía hay una [hoja para anotar los resultados](#hoja-para-anotar-los-resultados).

---

## Paso 1. Elegir la muestra

**🎯 Objetivo:** tener unas pocas piezas variadas que se puedan publicar, para probar todos los casos sin perder tiempo en fichas imposibles.

**Qué hacer** (igual con o sin herramienta):

1. Elige **5 a 10 fichas** que se lean bien.
2. Que haya **variedad de tipos**: al menos un ser vivo, un fósil o mineral, y un objeto hecho por personas.
3. Que haya **algún caso difícil a propósito**, para ver cómo se resuelve:
   - una ficha con letra difícil o abreviaturas;
   - una fecha incompleta («ca. 1950», «marzo 48»);
   - una especie en peligro.
4. Averigua, si se puede, **quién escribió cada ficha y en qué año murió**: lo necesitarás en el paso 4.
5. Fotografía cada pieza y cada ficha. Consejos rápidos:
   - Usa luz natural y un fondo liso.
   - Pon una regla al lado de la pieza para mostrar su tamaño.
   - Deja visible el número de catálogo.
   - Si fotografías una especie en peligro, apaga la ubicación GPS del móvil.

**✅ Sale bien si:** tienes las fotos ordenadas en una carpeta y sabes de qué pieza es cada una.

---

## Paso 2. Buscar los códigos de Wikidata

**🎯 Objetivo:** Wikidata no entiende nombres, entiende **códigos**. «Mérida» puede ser un estado de Venezuela, una ciudad de Venezuela o una ciudad de México; cada uno tiene un código distinto («Q» seguido de un número). Hay que encontrar el código correcto de cada especie, lugar y material para que la pieza quede bien conectada.

### Sin la herramienta

1. Entra en **wikidata.org** y escribe el nombre en el buscador.
2. **No elijas el primer resultado sin leer.** Mira la descripción gris de cada opción:

   | Resultado | Descripción | Código |
   | --- | --- | --- |
   | Mérida | estado de Venezuela | Q165582 |
   | Mérida | capital del estado Mérida, Venezuela | Q23551 |

3. Abre el elegido y comprueba que es el correcto:
   - **Si es una especie:** que el «nombre del taxón» sea exactamente el nombre científico.
   - **Si es un lugar:** que el país sea el correcto.
4. Copia el código y anótalo en una tabla:

   | Tipo | Nombre | Código | Nivel | Fecha en que lo comprobaste |
   | --- | --- | --- | --- | --- |
   | especie | Didelphis marsupialis | Q194663 | | 27/11/2026 |
   | lugar | Mérida | Q165582 | estado | 27/11/2026 |

5. Repite para **cada** especie, lugar, material y tipo de objeto de **cada** ficha.

Si no encuentras una especie, búscala primero en **gbif.org/species**: te dice el nombre científico aceptado.

### Con la herramienta

- La tabla anterior se guarda **una sola vez** como «diccionario» (`data/wikidata/diccionario.json`).
- Desde entonces la herramienta **rellena sola** los códigos de todas las fichas que mencionen esos nombres, sin internet.
- Si un nombre es ambiguo («Mérida» sin decir si es estado o ciudad), **prefiere no rellenarlo** antes que equivocarse.
- Te dice qué nombres **no encontró**, para que los busques y los añadas.

> La búsqueda en wikidata.org hay que hacerla igual la primera vez. **La diferencia está en la segunda ficha y las siguientes:** a mano se repite todo; con la herramienta, lo ya buscado se reutiliza.

**⏱️ Qué medir:** tiempo total buscando códigos y cuántos códigos se repitieron entre fichas.

**✅ Sale bien si:** cada especie, lugar y material tiene su código y lo comprobaste abriendo su página.

---

## Paso 3. Registrar las fichas

**🎯 Objetivo:** pasar lo que dice el papel a datos ordenados en casillas, **sin perder lo que decía el original**.

### Sin la herramienta

1. Abre una hoja de cálculo con una columna por dato: número de catálogo, nombre científico, quién lo encontró, fecha, país, estado, localidad, etc.
2. Escribe cada ficha en una fila.
3. Decide tú cómo escribir cada cosa. ¿«marzo 1948», «03/1948» o «1948-03»? Cada persona lo hará distinto si no hay una regla.
4. Si quieres conservar el texto original («cerca del río Albarregas»), necesitas una columna extra para cada dato.
5. Nadie te avisa si escribes una fecha imposible, olvidas un signo menos en una coordenada o dejas vacío un dato obligatorio.

### Con la herramienta

1. Se elige la colección («Mamíferos») y la pieza nueva ya trae el museo, la colección y el tipo de pieza.
2. Se llena un formulario con preguntas en español sencillo.
3. Se puede guardar a medias, incluso sin internet: es un **borrador**.
4. La herramienta:
   - **avisa al momento** de errores imposibles («La fecha no puede estar en el futuro», «Escriba latitud y longitud juntas»);
   - guarda **el texto original** junto al dato ordenado («marzo 1948» → `1948-03`);
   - indica qué falta y qué es recomendable añadir.

**⏱️ Qué medir:** tiempo por ficha, número de dudas y número de veces que hubo que corregir.

**✅ Sale bien si:** todas las fichas están registradas y el texto original se puede consultar.

---

## Paso 4. Decidir los permisos de cada foto

**🎯 Objetivo:** saber, **foto por foto**, si se puede publicar y con qué permiso (licencia). Una foto publicada sin permiso puede tener que retirarse y causar problemas al museo.

Para cada foto hay que responder **dos preguntas**:

1. **¿Quién la tomó?** ¿Dio permiso por escrito?
2. **¿Qué sale en ella?**
   - Un animal, una planta, un fósil o una piedra no tienen dueño de derechos.
   - Una ficha escrita a mano, un dibujo o una foto antigua sí pueden tenerlo, hasta que «vencen».

### Sin la herramienta

1. Para cada foto, averigua quién la tomó y si hay autorización.
2. Si la foto es de una ficha o un dibujo, averigua **quién lo hizo y cuándo murió**.
3. Aplica la ley del país:

   | | Venezuela | México |
   | --- | --- | --- |
   | Autor conocido | Libre 60 años después de su muerte | Libre 100 años después de su muerte, pero si murió antes de 1952 ya es libre |
   | Autor desconocido | Libre 60 años después de publicarse | Libre mientras no se sepa quién fue |

4. Elige una licencia que acepten los destinos. Por ejemplo, «no comercial» no la acepta Commons y «compartir igual» no la acepta GBIF.
5. Escribe el crédito de cada foto («Foto: Ana Pérez / Museo X»).
6. Anota en algún lugar por qué decidiste cada cosa, por si alguien pregunta.

### Con la herramienta

1. Un **asistente** hace las preguntas sencillas.
2. Aplica **sola** la ley del país del museo, configurado una vez.
3. **Propone** una licencia y **explica por qué**, por ejemplo: «El contenido es de dominio público: pasaron más de 60 años desde la muerte del autor».
4. **Bloquea** lo que no se puede publicar: personas sin consentimiento, restos humanos, foto sin autorización.
5. Una persona **confirma** la licencia, y la decisión queda guardada con la foto.

**⏱️ Qué medir:** tiempo por foto y cuántas decisiones fueron distintas entre el método a mano y la herramienta. Si hay diferencias, hay que ver quién tenía razón.

**✅ Sale bien si:** cada foto tiene su licencia y su explicación, y ninguna foto dudosa queda marcada para publicar.

---

## Paso 5. Preparar los archivos para cada destino

**🎯 Objetivo:** cada destino pide los datos en **su propio formato**. Hay que «traducir» lo registrado al idioma de cada uno.

| Destino | Formato que pide | Ejemplo |
| --- | --- | --- |
| GBIF | Una tabla con columnas de nombres fijos en inglés (Darwin Core) | `scientificName`, `eventDate`, `locality` |
| Wikidata | Comandos línea por línea (QuickStatements) | `LAST P31 Q2114846` («es un espécimen zoológico») |
| Commons | Una página de texto por foto, con plantillas | `{{Information \|description=…}}` y `{{Cc-by-4.0}}` |
| Catálogo en línea | Una tabla con columnas Dublin Core | `dcterms:title`, `dcterms:medium` |

### Sin la herramienta

1. **GBIF:** copia la hoja del paso 3 y renombra cada columna con su nombre en inglés. Convierte las fechas al formato `AAAA-MM-DD`. Si hay especies en peligro, **redondea a mano** sus coordenadas y borra su localidad.
2. **Wikidata:** escribe a mano los comandos de cada pieza, cuidando tabuladores, comillas, códigos y formatos de fecha (`+1948-03-01T00:00:00Z/10`).
3. **Commons:** redacta la página de cada foto con su plantilla, su licencia y un nombre de archivo único.
4. **Catálogo:** otra tabla más, con otras columnas.
5. Asegúrate de **no incluir** lo que no se puede publicar en cada destino.

### Con la herramienta

Desde la pestaña **Exportar** de la app (o por terminal), se descarga en un clic un archivo `.zip` con todo:

```
exportacion/
├── LEEME.txt                      qué hacer con cada archivo, en lenguaje llano
├── informe.json                   qué entró a cada destino, qué no y por qué
├── darwin-core/occurrence.csv     para GBIF
├── wikidata/quickstatements.txt   para Wikidata
├── commons/                       una página por foto, más una tabla para subir muchas a la vez
└── dublin-core/                   para el catálogo en línea
```

- Solo incluye piezas **aprobadas** por un revisor.
- En cada destino solo pone **lo que ese destino acepta**.
- Las especies en peligro salen con la ubicación aproximada.

También se puede generar un paquete de ejemplo por terminal con `pnpm exportar:ejemplos`, o subir directamente a Wikimedia Commons y Wikidata desde la pestaña **Exportar → Subir directo a Wikimedia**.

**⏱️ Qué medir:** tiempo total para tener los cuatro tipos de archivo, y cuántos errores aparecen en el paso 6.

**✅ Sale bien si:** tienes los archivos de cada destino y sabes qué piezas quedaron fuera y por qué.

---

## Paso 6. Comprobar antes de publicar

**🎯 Objetivo:** encontrar los errores **antes** de que estén en internet, donde corregirlos es más trabajo y todo el mundo los ve.

| Qué comprobar | Cómo | Por qué |
| --- | --- | --- |
| **Que la tabla para GBIF esté bien** | Sube `occurrence.csv` a **gbif.org/tools/data-validator** y lee el informe (rojo = error, amarillo = aviso) | Es la herramienta oficial de GBIF: si la acepta, el formato es correcto |
| **Que la pieza no exista ya en Wikidata** | En el buscador de Wikidata escribe `haswbstatement:P217=MAM-0104`, cambiando el número | Para no crear la misma pieza dos veces |
| **Que la página de Commons se vea bien** | En cualquier página de Commons pulsa «Editar», pega el texto de la foto y pulsa «Mostrar previsualización», **sin guardar** | Para ver la ficha y la licencia como las verá el público |
| **Que los códigos de Wikidata sean los correctos** | Abre algunos al azar (`wikidata.org/wiki/Q194663`) | Un código equivocado conecta la pieza con otra cosa |

**Diferencia con y sin herramienta:** las comprobaciones son las mismas. Lo que se compara es **cuántos errores aparecen**: la herramienta debería llegar a este paso con muchos menos.

**⏱️ Qué medir:** número de errores y avisos del validador de GBIF en cada método.

**✅ Sale bien si:** el validador no muestra errores en rojo y no hay piezas duplicadas.

---

## Paso 7. Publicar en internet

**🎯 Objetivo:** que las piezas sean visibles para todo el mundo. **El orden importa:** primero las fotos, después los datos.

```
Commons (fotos) ──► Wikidata (datos que enlazan a las fotos) ──► anotar enlaces ──► catálogo y GBIF
```

### 7.1. Wikimedia Commons: las fotos

**Por qué primero:** Wikidata enlaza la foto de cada pieza, y ese enlace falla si la foto todavía no existe en Commons.

- **Pocas fotos:** entra en el **asistente de subida** de Commons (`Special:UploadWizard`):
  1. Elige la foto.
  2. Indica quién la tomó y la licencia.
  3. Como título usa **exactamente** el nombre que propone la herramienta (columna `nombre_commons`).
  4. Añade descripción, fecha y categoría, y publica.
  5. Si quieres, después pulsa «Editar» y pega el texto completo preparado en `commons/paginas/`.
- **Muchas fotos:** usa **OpenRefine** (versión 3.7 o superior) o **Pattypan**, que suben en lote a partir de una tabla.
- **Al terminar:** anota la dirección de cada foto.

### 7.2. Wikidata: los datos

- **Con QuickStatements** (para varias piezas):
  1. Entra en **quickstatements.toolforge.org** e inicia sesión con tu cuenta de Wikimedia.
  2. Pulsa «New batch», pega el contenido de `quickstatements.txt` y elige «Import V1 commands».
  3. **Revisa la vista previa** y pulsa «Run».
- **A mano** (una pieza, o para aprender):
  1. Entra en `Special:NewItem`, escribe el nombre y la descripción y crea el elemento.
  2. Añade cada dato con «+ añadir declaración». Por ejemplo, «instancia de» → «espécimen zoológico».
- **Para practicar:** existe `test.wikidata.org`, un Wikidata de prueba donde nada es definitivo. Ahí los códigos son distintos, así que solo sirve para aprender la mecánica.
- **Al terminar:** anota el código Q nuevo de cada pieza.

**Antes de cargar muchas piezas:** Wikidata acepta elementos sobre cosas claramente identificables y con referencias públicas, y la comunidad decide. Empieza por **piezas destacadas**, por ejemplo material tipo o piezas históricas.

### 7.3. Anotar lo obtenido y volver a preparar los archivos

**Objetivo:** que todo quede conectado.
- **Con la herramienta:** se escribe en cada pieza su código de Wikidata y la dirección de sus fotos, y se vuelve a exportar. Así el archivo de GBIF lleva las direcciones reales de las fotos, y una nueva carga a Wikidata actualiza en lugar de duplicar.
- **A mano:** hay que actualizar todas las tablas y textos donde aparezcan.

### 7.4. Catálogo en línea (opcional en esta prueba)

- **Omeka S:** módulo «CSV Import», con el archivo `dublin-core/piezas.csv`.
- **Tainacan:** su importador CSV, con el mismo archivo.

### 7.5. GBIF (fuera de esta prueba)

GBIF solo acepta datos de **organizaciones registradas**. El museo entrega la tabla validada a una **institución aliada** con IPT, que la publica. Para la prueba basta con que el validador del paso 6 la acepte.

**⏱️ Qué medir:** tiempo de subida y número de errores durante la carga (líneas de QuickStatements que fallan, fotos rechazadas).

**✅ Sale bien si:** las fotos se ven en Commons, las piezas existen en Wikidata con su foto y no hay duplicados.

---

## Paso 8. Medir la calidad del trabajo

**🎯 Objetivo:** saber, con un número, qué tan bien se registraron las fichas. Esa es la «prueba de uso por personal de museo» que pide el reto.

1. **Prepara la versión correcta.** Una persona cuidadosa del equipo transcribe las fichas sin prisa y otra lo revisa. Esa es la **referencia**: la respuesta correcta.
2. **El personal del museo registra las mismas fichas**, con la herramienta o a mano según el grupo.
3. **Compara campo por campo** con la referencia:

   | Resultado | Significado | ¿Cuenta como acierto? |
   | --- | --- | :-: |
   | ✅ Correcto | Igual a la referencia | Sí |
   | 🟡 Casi | Solo cambian mayúsculas, acentos o signos («merida» y «Mérida») | Sí |
   | ❌ Incorrecto | Valor distinto («Urumacco» en vez de «Urumaco») | No |
   | ⬜ Faltante | No se llenó | No |

   **Precisión** = (correctos + casi) ÷ total de campos con valor en la referencia.

### Sin la herramienta

En una hoja de cálculo, una fila por cada dato de cada ficha, con las columnas «referencia», «registrado» y «resultado», marcadas a mano. Con 10 fichas son unas 200 filas por persona.

### Con la herramienta

Un comando compara todo y produce un informe con la precisión global, la precisión por pieza, los campos con más errores y el detalle de cada error:

```
pnpm evaluar data/prueba-uso/referencia data/prueba-uso/participante-1
```

**Ejemplo de resultado** (con un participante ficticio):

> **Precisión global: 94 %**. Errores: una longitud sin el signo menos, «Urumacco» en vez de «Urumaco», un peso de 24 g en vez de 240 g, un material omitido, una fecha sin llenar y una licencia distinta.

**Lo que ningún comando mide:** el tiempo por ficha, las dudas y la opinión de la persona. Anótalo durante la prueba en la hoja del final.

---

## Resumen: con y sin la herramienta

| Paso | Sin la herramienta | Con la herramienta | Lo que se espera ganar |
| --- | --- | --- | --- |
| 1. Elegir la muestra | Igual | Igual | — |
| 2. Códigos de Wikidata | Buscar cada nombre en cada ficha | Buscar una vez; se reutiliza solo | Tiempo; menos confusiones (Mérida estado o ciudad) |
| 3. Registrar | Hoja de cálculo sin reglas ni avisos | Formulario con avisos y texto original guardado | Menos errores; datos uniformes |
| 4. Permisos | Investigar la ley y decidir foto por foto | Asistente que aplica la ley y explica | Decisiones correctas y documentadas |
| 5. Preparar archivos | Cuatro formatos distintos a mano | Un comando, un `.zip` | Mucho tiempo; sin errores de formato |
| 6. Comprobar | Igual | Igual | Menos errores encontrados |
| 7. Publicar | Igual, pero con más correcciones | Igual, con archivos listos | Menos cargas fallidas |
| 8. Medir la calidad | Hoja de cálculo campo por campo | Un comando con informe | Tiempo; resultado objetivo |

---

## Hoja para anotar los resultados

Copia esta tabla en una hoja de cálculo, con una fila por persona y método:

| Persona | Método (con / sin) | N.º de fichas | Paso 2: min | Paso 3: min | Paso 4: min | Paso 5: min | Errores del validador GBIF | Precisión (paso 8) | N.º de dudas | Comentarios |
| --- | --- | --: | --: | --: | --: | --: | --: | --: | --: | --- |
| | | | | | | | | | | |

Preguntas para hacer al final a cada persona:

1. ¿Qué fue lo más difícil?
2. ¿Hubo alguna pregunta o palabra que no entendiste?
3. ¿En qué momento dudaste o tuviste que pedir ayuda?
4. Del 1 al 5, ¿qué tan fácil te resultó?
5. ¿Qué cambiarías?

---

## Cosas que aún hay que confirmar

Estos puntos no están verificados en las páginas oficiales, o dependen de cada caso. Revísalos la primera vez:

- Si el validador de GBIF pide **iniciar sesión** con una cuenta de GBIF.
- Si el **formulario clásico de subida** de Commons (`Special:Upload`) sigue aceptando el texto completo de la página.
- El plazo de derechos de las fichas hechas por **museos privados**: la ley de Venezuela y la de México no lo aclaran.
- Si cada pieza cumple los criterios de Wikidata para tener su propio elemento: lo decide su comunidad.

---

## Glosario

| Palabra | Significado sencillo |
| --- | --- |
| **Ficha** | Tarjeta de papel con los datos de una pieza |
| **Registro** | La ficha convertida en datos ordenados |
| **Código Q** | El número con el que Wikidata identifica cada cosa (Q717 = Venezuela) |
| **Diccionario** | La lista de nombres y sus códigos Q, preparada una sola vez |
| **Licencia** | El permiso que dice cómo se puede usar una foto |
| **Dominio público** | Una obra cuyos derechos ya vencieron: es de todos |
| **Darwin Core** | El «idioma» de los datos de seres vivos que pide GBIF |
| **Dublin Core** | El «idioma» general que usan bibliotecas y catálogos |
| **QuickStatements** | Una herramienta para cargar muchos datos en Wikidata de una vez |
| **Validador** | Una página que revisa si un archivo está bien hecho |
| **Referencia** | La versión correcta de las fichas, con la que se compara el trabajo |
| **Precisión** | El porcentaje de datos que quedaron bien |
| **IPT** | El programa que usan las instituciones registradas para enviar datos a GBIF |
