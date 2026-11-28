/**
 * Compara los registros de un participante con la versión de referencia.
 *
 *   pnpm evaluar <carpeta-referencia> <carpeta-participante> [informe.md]
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { evaluarPruebaDeUso, informeMarkdown } from '../src/evaluacion/comparar.ts';

const [dirRef, dirCand, salida] = process.argv.slice(2);
if (!dirRef || !dirCand) {
  console.error('Uso: pnpm evaluar <carpeta-referencia> <carpeta-participante> [informe.md]');
  process.exit(1);
}
const leerCarpeta = (dir: string) =>
  readdirSync(resolve(dir))
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => JSON.parse(readFileSync(join(resolve(dir), f), 'utf8')));

const resultado = evaluarPruebaDeUso(leerCarpeta(dirRef), leerCarpeta(dirCand));
const md = informeMarkdown(resultado, `Resultado de la prueba de uso: ${dirCand.replace(/\/$/, '').split('/').pop()}`);
if (salida) {
  mkdirSync(dirname(resolve(salida)), { recursive: true });
  writeFileSync(resolve(salida), md);
  console.log(`Informe guardado en ${salida}`);
} else {
  console.log(md);
}
