/**
 * Datos de demostración incluidos en la app (se empaquetan al compilar):
 * registros de ejemplo, configuraciones de museo y diccionario de Wikidata.
 */
import { diccionarioWikidata, type DiccionarioWikidata } from '../schema/index.ts';

const ejemplos = import.meta.glob<unknown>('/data/ejemplos/*.json', { eager: true, import: 'default' });
const configuraciones = import.meta.glob<unknown>('/data/configuracion/*.json', { eager: true, import: 'default' });
const diccionarios = import.meta.glob<unknown>('/data/wikidata/diccionario.json', { eager: true, import: 'default' });

const muestraGbif = import.meta.glob<unknown>('/data/muestra-gbif-ve/gbif-*.json', { eager: true, import: 'default' });
const muestraCultural = import.meta.glob<unknown>('/data/muestra-cultural-ve/gan-*.json', { eager: true, import: 'default' });

const IDS_IMAGENES_LOCALES = new Set<string>(
  [...Object.values(muestraGbif), ...Object.values(muestraCultural)].flatMap((dato) => {
    const archivos = (dato as { archivos?: Array<{ id?: string }> })?.archivos;
    return Array.isArray(archivos) ? archivos.map((a) => a.id).filter((id): id is string => Boolean(id)) : [];
  }),
);

/** Ruta estática en `public/muestras/` si el archivo pertenece a una muestra real con imagen empaquetada. */
export function urlImagenMuestraLocal(archivoId: string): string | undefined {
  return IDS_IMAGENES_LOCALES.has(archivoId) ? `./muestras/${archivoId}.jpg` : undefined;
}

const ordenados = (m: Record<string, unknown>, filtro: (ruta: string) => boolean = () => true) =>
  Object.entries(m)
    .filter(([ruta]) => filtro(ruta))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, dato]) => dato);

/** Registros de ejemplo válidos (se omite el que es inválido a propósito). */
export function registrosDeEjemplo(): unknown[] {
  return ordenados(ejemplos, (ruta) => !ruta.includes('invalido'));
}

export interface Muestra {
  id: string;
  titulo: string;
  descripcion: string;
  registros: () => unknown[];
}

/** Conjuntos de demostración que se pueden cargar en la app. */
export const MUESTRAS: readonly Muestra[] = [
  {
    id: 'ejemplos',
    titulo: 'Piezas ficticias de ejemplo',
    descripcion: 'Un rabipelado, un oso frontino, un fósil, un cuarzo y un microscopio. Inventadas para probar cada tipo de pieza.',
    registros: registrosDeEjemplo,
  },
  {
    id: 'gbif-ve',
    titulo: 'Especímenes reales de Venezuela (GBIF)',
    descripcion: '12 especímenes publicados en GBIF por museos de otros países (Smithsonian, Museo de Historia Natural de Londres…): plantas, animales y fósiles.',
    registros: () => ordenados(muestraGbif),
  },
  {
    id: 'cultural-ve',
    titulo: 'Pinturas de la Galería de Arte Nacional',
    descripcion: '6 pinturas venezolanas del siglo XIX en dominio público (Michelena, Rojas), con sus imágenes en Wikimedia Commons.',
    registros: () => ordenados(muestraCultural),
  },
];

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
