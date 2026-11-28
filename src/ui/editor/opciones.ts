/** Opciones de los campos de selección, con textos en español sencillo. */
import { ETIQUETAS_ROL_ARCHIVO, REINOS, ROLES_ARCHIVO } from '../../schema/index.ts';
import type { Opcion } from './campos.tsx';

const op = (pares: readonly (readonly [string, string])[]): Opcion[] => pares.map(([valor, texto]) => ({ valor, texto }));

export const OPC_ROL_ARCHIVO = op(ROLES_ARCHIVO.map((r) => [r, ETIQUETAS_ROL_ARCHIVO[r]] as const));
export const OPC_REINO = op(REINOS.map((r) => [r, r] as const));
export const OPC_BASIS = op([
  ['PreservedSpecimen', 'Espécimen conservado (en la colección)'],
  ['LivingSpecimen', 'Espécimen vivo (jardín, vivario)'],
  ['MaterialSample', 'Muestra (tejido, ADN…)'],
]);
export const OPC_RANGO = op([
  ['kingdom', 'Reino'], ['phylum', 'Filo'], ['class', 'Clase'], ['order', 'Orden'], ['family', 'Familia'],
  ['genus', 'Género'], ['species', 'Especie'], ['subspecies', 'Subespecie'], ['variety', 'Variedad'], ['form', 'Forma'],
]);
export const OPC_SEXO = op([['female', 'Hembra'], ['male', 'Macho'], ['hermaphrodite', 'Hermafrodita']]);
export const OPC_AMENAZA = op([
  ['CR', 'En peligro crítico (CR)'], ['EN', 'En peligro (EN)'], ['VU', 'Vulnerable (VU)'], ['NT', 'Casi amenazada (NT)'],
  ['LC', 'Preocupación menor (LC)'], ['DD', 'Datos insuficientes (DD)'], ['EW', 'Extinta en estado silvestre (EW)'], ['EX', 'Extinta (EX)'],
]);
export const OPC_FORMA_INGRESO = op([
  ['colecta', 'Colecta de campo'], ['donacion', 'Donación'], ['compra', 'Compra'], ['intercambio', 'Intercambio'],
  ['transferencia', 'Transferencia de otra institución'], ['legado', 'Legado o herencia'], ['desconocida', 'No se sabe'],
]);
export const OPC_FUENTE = op([
  ['ficha_papel', 'Ficha en papel'], ['etiqueta_pieza', 'Etiqueta pegada a la pieza'], ['libro_catalogo', 'Libro de catálogo'],
  ['planilla', 'Planilla u hoja de cálculo'], ['importacion_gbif', 'Importado de GBIF'], ['examen_directo', 'Examen directo de la pieza'], ['otra', 'Otra'],
]);
export const OPC_METODO = op([
  ['transcripcion_manual', 'Copiado a mano'], ['ocr', 'Reconocimiento automático de texto (OCR)'],
  ['ocr_revisado', 'OCR revisado por una persona'], ['importacion', 'Importación de otro sistema'],
]);
export const OPC_TIPO_MUESTRA = op([['mineral', 'Mineral'], ['roca', 'Roca'], ['meteorito', 'Meteorito'], ['otro', 'Otro']]);
