/**
 * Vocabularios controlados. Las claves son estables (se guardan en la base de
 * datos y en las exportaciones); las etiquetas son lo que ve el personal.
 */
import { z } from 'zod';

/** Tipos de pieza soportados. Cada perfil tiene su propio esquema. */
export const PERFILES = ['biologico', 'paleontologico', 'geologico', 'cultural'] as const;
export const perfil = z.enum(PERFILES);
export type Perfil = z.infer<typeof perfil>;

export const ETIQUETAS_PERFIL: Record<Perfil, string> = {
  biologico: 'Espécimen biológico (zoología, botánica)',
  paleontologico: 'Fósil',
  geologico: 'Mineral, roca o meteorito',
  cultural: 'Objeto cultural o histórico',
};

/** dwc:basisOfRecord — subconjunto aplicable a colecciones. */
export const BASIS_OF_RECORD = [
  'PreservedSpecimen',
  'FossilSpecimen',
  'LivingSpecimen',
  'MaterialSample',
] as const;
export const basisOfRecord = z.enum(BASIS_OF_RECORD);

/** Categoría taxonómica (dwc:taxonRank, vocabulario recomendado por GBIF). */
export const TAXON_RANKS = [
  'kingdom', 'phylum', 'class', 'order', 'family', 'genus',
  'species', 'subspecies', 'variety', 'form',
] as const;
export const taxonRank = z.enum(TAXON_RANKS);

export const REINOS = ['Animalia', 'Plantae', 'Fungi', 'Chromista', 'Protozoa', 'Bacteria', 'Archaea'] as const;
export const reino = z.enum(REINOS, { error: 'Elija un reino de la lista (Animalia, Plantae, Fungi…).' });

/** dwc:sex — vocabulario GBIF. */
export const sexo = z.enum(['female', 'male', 'hermaphrodite']);

/** Qué muestra cada archivo. Determina parte de las reglas de derechos. */
export const ROLES_ARCHIVO = ['especimen', 'ficha', 'etiqueta', 'libro_catalogo', 'detalle', 'contexto'] as const;
export const rolArchivo = z.enum(ROLES_ARCHIVO);
export type RolArchivo = z.infer<typeof rolArchivo>;
export const ETIQUETAS_ROL_ARCHIVO: Record<RolArchivo, string> = {
  especimen: 'Foto de la pieza',
  ficha: 'Ficha en papel',
  etiqueta: 'Etiqueta original de la pieza',
  libro_catalogo: 'Página de libro de catálogo',
  detalle: 'Detalle de la pieza',
  contexto: 'Contexto (vitrina, sitio, persona)',
};

/** Flujo de revisión de un registro. */
export const ESTADOS_REVISION = ['borrador', 'en_revision', 'devuelto', 'aprobado', 'exportado'] as const;
export const estadoRevision = z.enum(ESTADOS_REVISION);
export type EstadoRevision = z.infer<typeof estadoRevision>;

/** Cómo entró la pieza al museo (inspirado en los procedimientos de Spectrum: Object entry / Acquisition). */
export const FORMAS_INGRESO = [
  'colecta', 'donacion', 'compra', 'intercambio', 'transferencia', 'legado', 'desconocida',
] as const;
export const formaIngreso = z.enum(FORMAS_INGRESO);

/** De dónde sale el dato transcrito. */
export const FUENTES_DATO = [
  'ficha_papel', 'etiqueta_pieza', 'libro_catalogo', 'planilla', 'importacion_gbif', 'examen_directo', 'otra',
] as const;
export const fuenteDato = z.enum(FUENTES_DATO);

export const METODOS_CAPTURA = ['transcripcion_manual', 'ocr', 'ocr_revisado', 'importacion'] as const;
export const metodoCaptura = z.enum(METODOS_CAPTURA);

export const nivelConfianza = z.enum(['alta', 'media', 'baja']);

/** Categorías de la Lista Roja UICN (también usadas en el Libro Rojo de la Fauna Venezolana). */
export const categoriaAmenaza = z.enum(['EX', 'EW', 'CR', 'EN', 'VU', 'NT', 'LC', 'DD', 'NE']);

/** Tipos MIME admitidos para archivos. */
export const tipoMime = z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/tiff', 'application/pdf'], {
  error: 'Formato no admitido. Use JPG, PNG, WEBP, TIFF o PDF.',
});
