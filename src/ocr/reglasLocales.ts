/**
 * Persistencia local (localStorage) de prefijos, abreviaturas y convenciones
 * propias de cada museo para el extractor OCR.
 *
 * 100 % aislado en `src/ocr/`: no toca `src/db/`, `src/schema/` ni `src/export/`.
 */
import type {
  DestinoPrefijoOcr,
  ReglaLocalidadOcr,
  ReglaPrefijoOcr,
  ReglasLocalesOcr,
} from './tipos.ts';

export const CLAVE_REGLAS_LOCALES_OCR = 'cura:ocr:reglas-locales:v1';

export const DESTINOS_PREFIJO_OCR: readonly DestinoPrefijoOcr[] = [
  'numeroCatalogo',
  'localidad',
  'colector',
  'determinador',
  'fecha',
  'especie',
  'familia',
  'nombreComun',
  'habitat',
  'observaciones',
  'titulo',
  'autor',
  'tecnica',
];

export const ETIQUETAS_DESTINO_PREFIJO: Record<DestinoPrefijoOcr, string> = {
  numeroCatalogo: 'Número de catálogo',
  localidad: 'Localidad',
  colector: 'Colector',
  determinador: 'Determinador / Identificador',
  fecha: 'Fecha',
  especie: 'Nombre científico / Especie',
  familia: 'Familia',
  nombreComun: 'Nombre común',
  habitat: 'Hábitat / Vegetación',
  observaciones: 'Observaciones / Descripción',
  titulo: 'Título de obra (Cultural)',
  autor: 'Autor / Artista (Cultural)',
  tecnica: 'Técnica / Material (Cultural)',
};

export function reglasLocalesVacias(): ReglasLocalesOcr {
  return {
    prefijos: [],
    localidades: [],
    membretesIgnorados: [],
  };
}

function esDestinoValido(v: unknown): v is DestinoPrefijoOcr {
  return typeof v === 'string' && (DESTINOS_PREFIJO_OCR as readonly string[]).includes(v);
}

/** Limpia, normaliza y deduplica un conjunto de reglas locales. */
export function sanitizarReglasLocales(entrada: unknown): ReglasLocalesOcr {
  if (!entrada || typeof entrada !== 'object') return reglasLocalesVacias();
  const obj = entrada as Partial<ReglasLocalesOcr>;

  const prefijosVistos = new Set<string>();
  const prefijos: ReglaPrefijoOcr[] = [];
  if (Array.isArray(obj.prefijos)) {
    for (const item of obj.prefijos) {
      if (!item || typeof item !== 'object') continue;
      const prefijo = typeof item.prefijo === 'string' ? item.prefijo.trim() : '';
      if (!prefijo || !esDestinoValido(item.destino)) continue;
      const clave = `${prefijo.toLowerCase()}::${item.destino}`;
      if (prefijosVistos.has(clave)) continue;
      prefijosVistos.add(clave);
      prefijos.push({
        prefijo,
        destino: item.destino,
        ...(item.conservarPrefijo ? { conservarPrefijo: true } : {}),
      });
    }
  }

  const locVistas = new Set<string>();
  const localidades: ReglaLocalidadOcr[] = [];
  if (Array.isArray(obj.localidades)) {
    for (const item of obj.localidades) {
      if (!item || typeof item !== 'object') continue;
      const termino = typeof item.termino === 'string' ? item.termino.trim() : '';
      const estado = typeof item.estado === 'string' ? item.estado.trim() : '';
      if (!termino || !estado) continue;
      const clave = termino.toLowerCase();
      if (locVistas.has(clave)) continue;
      locVistas.add(clave);
      const codigoPais =
        typeof item.codigoPais === 'string' && item.codigoPais.trim()
          ? item.codigoPais.trim().toUpperCase().slice(0, 2)
          : undefined;
      const pais = typeof item.pais === 'string' && item.pais.trim() ? item.pais.trim() : undefined;
      localidades.push({
        termino,
        estado,
        ...(codigoPais ? { codigoPais } : {}),
        ...(pais ? { pais } : {}),
      });
    }
  }

  const memVistos = new Set<string>();
  const membretesIgnorados: string[] = [];
  if (Array.isArray(obj.membretesIgnorados)) {
    for (const item of obj.membretesIgnorados) {
      if (typeof item !== 'string') continue;
      const limpio = item.trim();
      if (!limpio) continue;
      const clave = limpio.toLowerCase();
      if (memVistos.has(clave)) continue;
      memVistos.add(clave);
      membretesIgnorados.push(limpio);
    }
  }

  return { prefijos, localidades, membretesIgnorados };
}

export function cargarReglasLocalesOcr(): ReglasLocalesOcr {
  try {
    if (typeof localStorage === 'undefined') return reglasLocalesVacias();
    const raw = localStorage.getItem(CLAVE_REGLAS_LOCALES_OCR);
    if (!raw) return reglasLocalesVacias();
    return sanitizarReglasLocales(JSON.parse(raw));
  } catch {
    return reglasLocalesVacias();
  }
}

export function guardarReglasLocalesOcr(reglas: ReglasLocalesOcr): ReglasLocalesOcr {
  const limpias = sanitizarReglasLocales(reglas);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CLAVE_REGLAS_LOCALES_OCR, JSON.stringify(limpias));
    }
  } catch {
    // Ignorar si el almacenamiento está restringido (ej. navegación privada estricta).
  }
  return limpias;
}

export function contarReglasLocalesOcr(reglas: ReglasLocalesOcr): number {
  return reglas.prefijos.length + reglas.localidades.length + reglas.membretesIgnorados.length;
}
