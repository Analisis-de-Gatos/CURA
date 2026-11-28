# Licencias y derechos por archivo

> Esta guía describe cómo decide el **motor de derechos** (`src/schema/derechos/motor.ts`). No es asesoría legal: ante una duda, el archivo se marca como **Restringido** y lo decide una persona.

## Dos capas de derechos en cada imagen

1. **La toma** (la foto o el escaneo).
   - Una **foto** de algo con volumen es una obra de quien la toma. Para publicarla hace falta su autorización escrita, o una cesión al museo si la tomó su personal.
   - Un **escaneo o reproducción fiel** de algo plano (una ficha, una etiqueta, una ilustración) no crea derechos nuevos. Es el criterio PD-Art de Wikimedia Commons.
2. **El contenido** (lo que se ve).
   - Un **espécimen natural** (animal, planta, fósil, mineral) no tiene autor, así que no hay derechos sobre él.
   - Una **ficha manuscrita, una ilustración, una foto antigua o un objeto hecho por personas** sí puede tener derechos.

Para publicar hace falta permiso en las dos capas.

## Plazos por país

Las reglas están guardadas como **datos** en `derechos/jurisdicciones.ts`. El motor es el mismo para todos los países: cada archivo indica su `jurisdiccion` (`VE` por defecto, `MX`) y el motor aplica la tabla de ese país. Para añadir otro país basta con escribir su entrada y pedir que la revise alguien que conozca la ley local.

Fuente: páginas *Copyright rules by territory* de Wikimedia Commons, que es el criterio que aplicará Commons al recibir los archivos (consultadas en noviembre de 2026).

| Tipo de obra | Venezuela (Ley 1993) | México (LFDA) |
| --- | --- | --- |
| Autor conocido | 60 años desde su muerte | 100 años desde su muerte; **libre si murió antes de 1952** (la ampliación de 2003 no fue retroactiva) |
| Fotografías | 60 años desde su publicación | 100 años desde la muerte del fotógrafo |
| Anónimas | 60 años desde su publicación | **Uso libre mientras no se identifique al autor** (art. 153) |
| Organismos públicos | Dominio público (`{{PD-VenezuelaGov}}`) | 100 años desde su publicación |
| Entidades privadas (p. ej. un museo privado) | *Sin regla específica*: se aplican 60 años desde la publicación | *Sin regla específica*: se aplican 100 años desde la publicación |
| Plantilla de Commons | `{{PD-Venezuela}}` | `{{PD-Mexico}}` |

Todos los plazos se cuentan desde el 1 de enero del año siguiente. Por ejemplo, si el autor murió en 1965, en Venezuela la obra es libre desde 2026.

En la fila **«Entidades privadas»** ninguna fuente da una regla clara, así que el motor aplica el plazo más prudente. Conviene que alguien con formación jurídica lo confirme, porque afecta a las fichas que hizo el propio museo.

**Wikimedia Commons** pide además que la obra sea de dominio público en EE. UU. (en general, publicada hace más de 95 años). Cuando eso no es seguro, el motor genera una alerta.

## Árbol de decisión

```
¿Restos humanos o patrimonio comunitario sin consentimiento? ── sí ─► RESTRINGIDO
¿Personas reconocibles sin consentimiento? ──────────────────── sí ─► RESTRINGIDO
¿El contenido tiene (o puede tener) derechos y no hay autorización del titular? ── sí ─► RESTRINGIDO
¿Es una foto de autor desconocido, o sin autorización escrita del autor? ── sí ─► RESTRINGIDO
¿Escaneo fiel de algo plano cuyo contenido es de dominio público? ── sí ─► DOMINIO PÚBLICO (plantilla PD del país)
En los demás casos ─► el autor o el museo elige: CC0 · CC BY 4.0 (recomendada) · CC BY-SA 4.0 · CC BY-NC 4.0
```

## Qué licencia sirve para cada destino

| Licencia | Commons | Wikidata (P18) | GBIF |
| --- | :-: | :-: | :-: |
| CC0 1.0 | ✔ | ✔ | ✔ |
| CC BY 4.0 | ✔ | ✔ | ✔ |
| CC BY-SA 4.0 | ✔ | ✔ | ✘ |
| CC BY-NC 4.0 | ✘ | ✘ | ✔ |
| Dominio público | ✔ | ✔ | ✔ |
| Restringido | ✘ | ✘ | ✘ |

- **Los datos** (no las imágenes) que van a Wikidata quedan siempre bajo **CC0**.
- Para el **conjunto de datos** en GBIF, la licencia se elige entre CC0, CC BY y CC BY-NC (`LICENCIAS_DATOS_GBIF`).

## Trazabilidad

Cada archivo guarda las respuestas del asistente (`archivo.derechos`), la licencia elegida, quién la confirmó y cuándo, y la versión del motor (`archivo.licencia`). Al validar para exportar, el motor vuelve a evaluar el archivo: si la licencia guardada ya no está permitida (por ejemplo, porque cambiaron los datos de autoría), el registro no se puede exportar hasta corregirla.
