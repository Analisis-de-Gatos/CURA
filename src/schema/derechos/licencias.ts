/**
 * Catálogo de licencias y su aptitud por destino.
 *
 * Fuentes:
 * - Wikimedia Commons solo admite licencias libres: no acepta NC (no comercial) ni ND (sin derivadas).
 * - Wikidata publica todos sus datos bajo CC0; las declaraciones que enviemos quedan en CC0.
 * - GBIF acepta CC0 1.0, CC BY 4.0 y CC BY-NC 4.0 (no acepta CC BY-SA).
 * QIDs verificados en Wikidata (nov. 2026): Q6938433 (CC0), Q20007257 (CC BY 4.0),
 * Q18199165 (CC BY-SA 4.0), Q19652 (dominio público, para P6216).
 */
import { z } from 'zod';

export const LICENCIAS_IDS = [
  'cc0-1.0',
  'cc-by-4.0',
  'cc-by-sa-4.0',
  'cc-by-nc-4.0',
  'dominio-publico',
  'restringido',
] as const;
export const licenciaId = z.enum(LICENCIAS_IDS, { error: 'Elija una licencia de la lista.' });
export type LicenciaId = z.infer<typeof licenciaId>;

export interface Licencia {
  id: LicenciaId;
  /** Nombre corto para mostrar. */
  nombre: string;
  /** Explicación en lenguaje llano para el asistente de derechos. */
  explicacion: string;
  url?: string;
  /** Identificador SPDX, útil para dcterms:license en exportaciones técnicas. */
  spdx?: string;
  /** Elemento de Wikidata para P275 (licencia) o P6216 (estado de derechos). */
  wikidataQid?: string;
  /** Plantilla de licencia en Commons (sin llaves). La de dominio público la decide el motor. */
  plantillaCommons?: string;
  requiereAtribucion: boolean;
  aptoPara: { commons: boolean; gbif: boolean };
}

export const LICENCIAS: Record<LicenciaId, Licencia> = {
  'cc0-1.0': {
    id: 'cc0-1.0',
    nombre: 'CC0 (sin restricciones)',
    explicacion: 'Se renuncia a todos los derechos: cualquiera puede usar la imagen sin pedir permiso ni citar.',
    url: 'https://creativecommons.org/publicdomain/zero/1.0/',
    spdx: 'CC0-1.0',
    wikidataQid: 'Q6938433',
    plantillaCommons: 'Cc-zero',
    requiereAtribucion: false,
    aptoPara: { commons: true, gbif: true },
  },
  'cc-by-4.0': {
    id: 'cc-by-4.0',
    nombre: 'CC BY 4.0 (citar autoría)',
    explicacion: 'Cualquiera puede usar la imagen, incluso comercialmente, siempre que cite al autor y al museo.',
    url: 'https://creativecommons.org/licenses/by/4.0/',
    spdx: 'CC-BY-4.0',
    wikidataQid: 'Q20007257',
    plantillaCommons: 'Cc-by-4.0',
    requiereAtribucion: true,
    aptoPara: { commons: true, gbif: true },
  },
  'cc-by-sa-4.0': {
    id: 'cc-by-sa-4.0',
    nombre: 'CC BY-SA 4.0 (citar y compartir igual)',
    explicacion:
      'Como CC BY, pero quien la modifique debe publicar su versión con la misma licencia. GBIF no la acepta.',
    url: 'https://creativecommons.org/licenses/by-sa/4.0/',
    spdx: 'CC-BY-SA-4.0',
    wikidataQid: 'Q18199165',
    plantillaCommons: 'Cc-by-sa-4.0',
    requiereAtribucion: true,
    aptoPara: { commons: true, gbif: false },
  },
  'cc-by-nc-4.0': {
    id: 'cc-by-nc-4.0',
    nombre: 'CC BY-NC 4.0 (sin uso comercial)',
    explicacion:
      'Solo usos no comerciales. GBIF la acepta, pero Wikimedia Commons NO: la imagen no podrá ir a Commons ni a Wikidata.',
    url: 'https://creativecommons.org/licenses/by-nc/4.0/',
    spdx: 'CC-BY-NC-4.0',
    requiereAtribucion: true,
    aptoPara: { commons: false, gbif: true },
  },
  'dominio-publico': {
    id: 'dominio-publico',
    nombre: 'Dominio público',
    explicacion: 'Los derechos de autor ya vencieron o nunca existieron: es de libre uso.',
    url: 'https://creativecommons.org/publicdomain/mark/1.0/',
    wikidataQid: 'Q19652',
    requiereAtribucion: false,
    aptoPara: { commons: true, gbif: true },
  },
  restringido: {
    id: 'restringido',
    nombre: 'Restringido / no exportar',
    explicacion: 'Falta un permiso o hay un motivo para no publicar. El archivo se queda solo en el museo.',
    requiereAtribucion: false,
    aptoPara: { commons: false, gbif: false },
  },
};

/** Licencia de los datos (no de las imágenes). Wikidata exige CC0. */
export const LICENCIA_DATOS_WIKIDATA: LicenciaId = 'cc0-1.0';
/** Licencias de conjunto de datos que GBIF acepta en el IPT. */
export const LICENCIAS_DATOS_GBIF: readonly LicenciaId[] = ['cc0-1.0', 'cc-by-4.0', 'cc-by-nc-4.0'];
