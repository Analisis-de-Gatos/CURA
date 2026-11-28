# Prueba de uso

Sirve para medir qué tan bien registra el personal del museo las fichas con la herramienta.

1. **`referencia/`**: la transcripción correcta de las fichas de la muestra, revisada con cuidado por el equipo. Un archivo JSON por pieza.
2. **Una carpeta por participante** (p. ej. `participante-1/`): los registros que hizo esa persona con la herramienta, exportados como JSON.
3. Ejecutar:

   ```bash
   pnpm evaluar data/prueba-uso/referencia data/prueba-uso/participante-1
   # o, para guardar el informe:
   pnpm evaluar data/prueba-uso/referencia data/prueba-uso/participante-1 salida/informe-participante-1.md
   ```

Las piezas se emparejan por **número de catálogo**. El informe da la precisión global, la precisión por pieza, los campos con más errores y el detalle de cada error.

`participante-ejemplo/` es **ficticio**: tiene errores introducidos a propósito (un signo olvidado en una coordenada, un error de tipeo, un peso mal copiado, un material omitido, una licencia distinta…) para mostrar cómo se ve el informe.

Además de este informe, conviene anotar durante la prueba el **tiempo** que tarda cada persona por ficha y **dónde duda o pide ayuda**: esos datos no salen de los registros.
