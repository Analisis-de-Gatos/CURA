/** Carga los registros de ejemplo de data/ejemplos (solo para pruebas y demos). */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const DIR = join(import.meta.dirname, '..', '..', 'data', 'ejemplos');

export function cargarEjemplo(nombre: string): Record<string, unknown> {
  return JSON.parse(readFileSync(join(DIR, `${nombre}.json`), 'utf8'));
}

export function nombresEjemplos(): string[] {
  return readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, ''));
}
