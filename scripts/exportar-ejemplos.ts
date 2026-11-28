/**
 * Exporta los registros de ejemplo con la configuración del museo venezolano de
 * ejemplo y el diccionario de Wikidata. Deja el resultado en salida/:
 *   salida/exportacion/        archivos sueltos, para revisarlos
 *   salida/exportacion.zip     el mismo contenido comprimido
 *
 *   pnpm exportar:ejemplos
 */
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { comprimirZip, generarPaquete } from '../src/export/index.ts';
import { configuracionMuseo, diccionarioWikidata } from '../src/schema/index.ts';

const raiz = join(import.meta.dirname, '..');
const leer = (ruta: string) => JSON.parse(readFileSync(join(raiz, ruta), 'utf8'));

const config = configuracionMuseo.parse(leer('data/configuracion/museo-venezuela.json'));
const diccionario = diccionarioWikidata.parse(leer('data/wikidata/diccionario.json'));
const registros = readdirSync(join(raiz, 'data/ejemplos'))
  .filter((f) => f.endsWith('.json'))
  .sort()
  .map((f) => leer(`data/ejemplos/${f}`));

const { archivos, informe } = generarPaquete(registros, config, { diccionario });

const salida = join(raiz, 'salida');
rmSync(join(salida, 'exportacion'), { recursive: true, force: true });
for (const [ruta, contenido] of Object.entries(archivos)) {
  const destino = join(salida, 'exportacion', ruta);
  mkdirSync(dirname(destino), { recursive: true });
  writeFileSync(destino, contenido);
}
writeFileSync(join(salida, 'exportacion.zip'), await comprimirZip(archivos));

console.log(`Registros: ${informe.totales.registros} (válidos: ${informe.totales.validos})`);
console.log(`GBIF: ${informe.totales.gbif} · Wikidata: ${informe.totales.wikidata} · Commons: ${informe.totales.imagenesCommons} imágenes · Dublin Core: ${informe.totales.dublinCore}`);
console.log(`Archivos en salida/exportacion/ y salida/exportacion.zip (${Object.keys(archivos).length} archivos)`);
