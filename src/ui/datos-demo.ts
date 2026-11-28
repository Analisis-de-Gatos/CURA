/**
 * Datos de demostración incluidos en la app (se empaquetan al compilar):
 * registros de ejemplo, configuraciones de museo y diccionario de Wikidata.
 */
import { diccionarioWikidata, type DiccionarioWikidata } from '../schema/index.ts';

const ejemplos = import.meta.glob<unknown>('/data/ejemplos/*.json', { eager: true, import: 'default' });
const configuraciones = import.meta.glob<unknown>('/data/configuracion/*.json', { eager: true, import: 'default' });
const diccionarios = import.meta.glob<unknown>('/data/wikidata/diccionario.json', { eager: true, import: 'default' });

/** Registros de ejemplo válidos (se omite el que es inválido a propósito). */
export function registrosDeEjemplo(): unknown[] {
  return Object.entries(ejemplos)
    .filter(([ruta]) => !ruta.includes('invalido'))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, dato]) => dato);
}

export function configuracionDeEjemplo(pais: 'venezuela' | 'mexico'): unknown {
  const dato = configuraciones[`/data/configuracion/museo-${pais}.json`];
  if (!dato) throw new Error(`No hay configuración de ejemplo para ${pais}.`);
  // Copia con fechas actuales: es una configuración nueva para este dispositivo.
  const ahora = new Date().toISOString();
  return { ...(dato as object), id: crypto.randomUUID(), creado: ahora, modificado: ahora };
}

export function diccionarioIncluido(): DiccionarioWikidata | undefined {
  const dato = Object.values(diccionarios)[0];
  const r = diccionarioWikidata.safeParse(dato);
  return r.success ? r.data : undefined;
}
