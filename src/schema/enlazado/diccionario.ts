/**
 * Enlazado con Wikidata SIN conexión: un diccionario preparado de antemano
 * (nombre → QID) rellena los campos *WikidataQid que el personal dejó vacíos.
 *
 * Así, en una demo o en un museo con poca conexión, los datos que se exportan
 * a Wikidata no quedan "pendientes" por cosas tan comunes como el taxón, el
 * estado o el material. Nunca se sobrescribe un QID que una persona ya escribió.
 */
import { z } from 'zod';
import { fechaIso, qid, texto } from '../comun/primitivos.ts';
import type { Registro } from '../perfiles/registro-perfiles.ts';

export const TIPOS_ENTRADA = ['taxon', 'lugar', 'material', 'tipoObjeto', 'persona', 'institucion', 'coleccion'] as const;
export const NIVELES_LUGAR = ['pais', 'estado', 'municipio', 'ciudad', 'region', 'sitio'] as const;

export const entradaDiccionario = z.object({
  tipo: z.enum(TIPOS_ENTRADA),
  etiqueta: texto(),
  qid,
  alias: z.array(z.string().trim().min(1)).default([]),
  /** Solo para lugares: evita confundir el estado Mérida con la ciudad de Mérida. */
  nivel: z.enum(NIVELES_LUGAR).optional(),
  verificado: fechaIso.optional().meta({ description: 'Fecha en que se comprobó el QID en wikidata.org.' }),
  nota: z.string().optional(),
});
export type EntradaDiccionario = z.infer<typeof entradaDiccionario>;

export const diccionarioWikidata = z.object({
  descripcion: z.string().optional(),
  entradas: z.array(entradaDiccionario),
});
export type DiccionarioWikidata = z.infer<typeof diccionarioWikidata>;

/** Minúsculas, sin acentos, sin signos y con espacios simples. */
export function normalizarTexto(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

const RANGOS_INFRA = /^(subsp|ssp|var|f)\.$/i;
const CALIFICADORES_ABIERTOS = /^(cf|aff)\.$/i;
const PARTICULAS_AUTOR = new Set(['ex', 'in', 'de', 'da', 'di', 'du', 'la', 'le', 'van', 'von', 'et', 'al']);

/**
 * Nombre científico sin autor: "Didelphis marsupialis Linnaeus, 1758" → "Didelphis marsupialis".
 * Conserva género, subgénero entre paréntesis, epítetos (incluidos híbridos, calificadores
 * como cf./aff./sp./spp., rangos infraespecíficos y casos escritos en mayúsculas o Title Case)
 * y se detiene al llegar a la autoría.
 */
export function nombreCanonico(nombreCientifico: string): string {
  const tokens = nombreCientifico.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return '';

  const genero = tokens[0]!;
  const todoMayusculas = /^[A-ZÀ-Ý]{2,}$/.test(genero);
  const partes = [genero];
  let tieneEpiteto = false;
  let esperaEpiteto = false;

  for (let i = 1; i < tokens.length; i++) {
    const p = tokens[i]!;
    const sig = tokens[i + 1];

    // Subgénero entre paréntesis antes del epíteto específico: "Anolis (Norops) chrysolepis"
    if (!tieneEpiteto && /^\([A-ZÀ-Ý][a-zà-ÿ-]+\)$/.test(p) && sig && /^[A-Za-zÀ-ÿ][a-zà-ÿ-]+$/.test(sig)) {
      partes.push(p);
      continue;
    }

    // Nomenclatura abierta terminal: "Quercus sp.", "Quercus spp.", "Quercus sp. nov."
    if (/^spp?\.$/i.test(p)) {
      partes.push(p);
      if (sig && /^nov\.$/i.test(sig)) {
        partes.push(sig);
      }
      break;
    }

    // Calificadores y rangos infraespecíficos que anteceden a un epíteto
    if (RANGOS_INFRA.test(p) || CALIFICADORES_ABIERTOS.test(p)) {
      partes.push(p);
      esperaEpiteto = true;
      continue;
    }

    // Signo de híbrido entre género y epíteto: "Citrus × sinensis" o "Citrus x sinensis"
    if ((p === '×' || p === 'x' || p === 'X') && sig && /^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ-]+$/.test(sig)) {
      partes.push(p);
      esperaEpiteto = true;
      continue;
    }

    // Epíteto en minúsculas estándar (evitando partículas de autor como "de Azara" o "Cav. ex Sw.")
    if (/^[a-zà-ÿ][a-zà-ÿ-]+$/.test(p)) {
      if (
        tieneEpiteto &&
        !esperaEpiteto &&
        PARTICULAS_AUTOR.has(p.toLowerCase()) &&
        sig &&
        /^[A-ZÀ-Ý(]/.test(sig)
      ) {
        break;
      }
      partes.push(p);
      tieneEpiteto = true;
      esperaEpiteto = false;
      continue;
    }

    // Todo en mayúsculas (ej. etiquetas/OCR: "GAIADENDRON PUNCTATUM")
    if (todoMayusculas && (!tieneEpiteto || esperaEpiteto) && /^[A-ZÀ-Ý][A-ZÀ-Ý-]+$/.test(p)) {
      if (sig && (/^\d{4}\)?$/.test(sig) || sig === '&' || /^et$/i.test(sig))) break;
      partes.push(p);
      tieneEpiteto = true;
      esperaEpiteto = false;
      continue;
    }

    // Epíteto escrito con mayúscula inicial por descuido/autocorrección ("Gaiadendron Punctatum")
    if ((!tieneEpiteto || esperaEpiteto) && /^[A-ZÀ-Ý][a-zà-ÿ-]+$/.test(p)) {
      if (sig && (/^\d{4}\)?$/.test(sig) || sig === '&' || /^et$/i.test(sig))) break;
      partes.push(p);
      tieneEpiteto = true;
      esperaEpiteto = false;
      continue;
    }

    break;
  }

  return partes.join(' ');
}

type Nivel = (typeof NIVELES_LUGAR)[number];

export class IndiceWikidata {
  private readonly indice = new Map<string, EntradaDiccionario[]>();

  constructor(diccionario: DiccionarioWikidata) {
    for (const e of diccionario.entradas) {
      for (const nombre of [e.etiqueta, ...e.alias]) {
        const clave = `${e.tipo}|${normalizarTexto(nombre)}`;
        const lista = this.indice.get(clave) ?? [];
        lista.push(e);
        this.indice.set(clave, lista);
      }
    }
  }

  /** Devuelve el QID solo si hay UNA coincidencia (con los niveles permitidos, si se indican). */
  buscar(tipo: EntradaDiccionario['tipo'], nombre: string | undefined, niveles?: readonly Nivel[]): string | undefined {
    if (!nombre?.trim()) return undefined;
    let candidatos = this.indice.get(`${tipo}|${normalizarTexto(nombre)}`) ?? [];
    if (niveles) candidatos = candidatos.filter((c) => c.nivel !== undefined && niveles.includes(c.nivel));
    const qids = new Set(candidatos.map((c) => c.qid));
    return qids.size === 1 ? [...qids][0] : undefined;
  }
}

export interface ResultadoEnlazado {
  registro: Registro;
  /** Campos que se rellenaron con el diccionario. */
  enlazados: { campo: string; valor: string; qid: string }[];
  /** Valores que se buscaron y no se encontraron (para completar el diccionario). */
  sinEnlace: { campo: string; valor: string }[];
}

/**
 * Rellena los QID vacíos de un registro usando el diccionario. Función pura:
 * devuelve una copia y no modifica el registro original.
 */
export function enlazarConWikidata(registro: Registro, diccionario: DiccionarioWikidata | IndiceWikidata): ResultadoEnlazado {
  const idx = diccionario instanceof IndiceWikidata ? diccionario : new IndiceWikidata(diccionario);
  const r = structuredClone(registro);
  const enlazados: ResultadoEnlazado['enlazados'] = [];
  const sinEnlace: ResultadoEnlazado['sinEnlace'] = [];

  /** Intenta varios valores en orden; rellena con el primero que coincida. */
  const intentar = (
    campo: string,
    actual: string | undefined,
    tipo: EntradaDiccionario['tipo'],
    valores: [string | undefined, (readonly Nivel[])?][],
    asignar: (q: string) => void,
  ) => {
    if (actual) return;
    for (const [valor, niveles] of valores) {
      const q = idx.buscar(tipo, valor, niveles);
      if (q && valor) {
        asignar(q);
        enlazados.push({ campo, valor, qid: q });
        return;
      }
    }
    const primero = valores.find(([v]) => v?.trim())?.[0];
    if (primero) sinEnlace.push({ campo, valor: primero });
  };

  if (r.institucion) {
    const inst = r.institucion;
    intentar('institucion.wikidataQid', inst.wikidataQid, 'institucion', [[inst.nombre], [inst.codigo]], (q) => (inst.wikidataQid = q));
  }
  if (r.coleccion) {
    const col = r.coleccion;
    intentar('coleccion.wikidataQid', col.wikidataQid, 'coleccion', [[col.nombre]], (q) => (col.wikidataQid = q));
  }

  if (r.perfil === 'biologico' || r.perfil === 'paleontologico' || r.perfil === 'geologico') {
    const d = r.dwc;
    intentar(
      'dwc.localidadWikidataQid',
      d.localidadWikidataQid,
      'lugar',
      [
        [d.locality, ['ciudad', 'municipio', 'region', 'sitio']],
        [d.verbatimLocality, ['ciudad', 'municipio', 'region', 'sitio']],
        [d.municipality, ['ciudad', 'municipio']],
        [d.county, ['municipio']],
        [d.stateProvince, ['estado']],
      ],
      (q) => (d.localidadWikidataQid = q),
    );
    for (const p of d.recordedBy) {
      intentar('dwc.recordedBy', p.wikidataQid, 'persona', [[p.nombre]], (q) => (p.wikidataQid = q));
    }
  }
  if (r.perfil === 'biologico' || r.perfil === 'paleontologico') {
    const d = r.dwc;
    const nombre = d.scientificName ? nombreCanonico(d.scientificName) : undefined;
    intentar('dwc.taxonWikidataQid', d.taxonWikidataQid, 'taxon', [[nombre], [d.vernacularName]], (q) => (d.taxonWikidataQid = q));
  }
  if (r.perfil === 'geologico') {
    const m = r.muestra;
    intentar('muestra.materialWikidataQid', m.materialWikidataQid, 'material', [[m.nombre], [m.variedad]], (q) => (m.materialWikidataQid = q));
  }
  if (r.perfil === 'cultural') {
    const o = r.dc;
    intentar('dc.tipoWikidataQid', o.tipoWikidataQid, 'tipoObjeto', [[o.type]], (q) => (o.tipoWikidataQid = q));
    o.medium.forEach((m, i) =>
      intentar(`dc.medium.${i}.wikidataQid`, m.wikidataQid, 'material', [[m.nombre]], (q) => (m.wikidataQid = q)),
    );
    o.creator.forEach((c, i) =>
      intentar(`dc.creator.${i}.wikidataQid`, c.wikidataQid, 'persona', [[c.nombre]], (q) => (c.wikidataQid = q)),
    );
    if (o.spatial) {
      const s = o.spatial;
      intentar('dc.spatial.wikidataQid', s.wikidataQid, 'lugar', [[s.nombre]], (q) => (s.wikidataQid = q));
    }
  }
  return { registro: r, enlazados, sinEnlace };
}
