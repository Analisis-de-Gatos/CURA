/**
 * Mapeo registro → elemento de Wikidata (etiquetas + declaraciones).
 * El resultado es neutro: src/export/ lo convierte en QuickStatements u OpenRefine.
 *
 * Propiedades y elementos verificados en Wikidata (nov. 2026). Si se añade una
 * propiedad nueva, verificarla en https://www.wikidata.org/wiki/Property:Pxxx.
 */
import { LICENCIAS } from '../derechos/licencias.ts';
import { rangoDeFecha, type Dimension } from '../comun/primitivos.ts';
import type { Registro } from '../perfiles/registro-perfiles.ts';
import { nombreCanonico } from '../enlazado/diccionario.ts';

export const PROPIEDADES = {
  instanciaDe: 'P31',
  coleccion: 'P195',
  numeroInventario: 'P217',
  imagen: 'P18',
  creador: 'P170',
  fechaCreacion: 'P571',
  material: 'P186',
  ubicacion: 'P276',
  lugarCreacion: 'P1071',
  alto: 'P2048',
  ancho: 'P2049',
  largo: 'P2043',
  diametro: 'P2386',
  masa: 'P2067',
  titulo: 'P1476',
  inscripcion: 'P1684',
  propietario: 'P127',
  categoriaCommons: 'P373',
  individuoDeTaxon: 'P10241',
  lugarDescubrimiento: 'P189',
  fechaDescubrimiento: 'P575',
  recolector: 'P13914',
  donadoPor: 'P1028',
  mindatMineral: 'P6263',
  licencia: 'P275',
  estadoDerechos: 'P6216',
  coordenadas: 'P625',
  fechaMasTemprana: 'P1319',
  fechaMasTardia: 'P1326',
} as const;

export const ELEMENTOS = {
  especimenBiologico: 'Q2075980',
  especimenZoologico: 'Q2114846',
  especimenHerbario: 'Q61726742',
  fosil: 'Q40614',
  meteorito: 'Q60186',
  venezuela: 'Q717',
} as const;

/** Unidades para cantidades (centímetro, milímetro, metro, gramo, kilogramo). */
export const UNIDADES: Record<Dimension['unidad'], string> = {
  mm: 'Q174789',
  cm: 'Q174728',
  m: 'Q11573',
  g: 'Q41803',
  kg: 'Q11570',
};

const PROPIEDAD_DIMENSION: Record<Dimension['tipo'], string> = {
  alto: PROPIEDADES.alto,
  ancho: PROPIEDADES.ancho,
  largo: PROPIEDADES.largo,
  profundidad: PROPIEDADES.largo, // Wikidata no tiene "profundidad" para objetos; se usa largo con nota
  diametro: PROPIEDADES.diametro,
  peso: PROPIEDADES.masa,
};

export type ValorWikidata =
  | { tipo: 'item'; qid: string }
  | { tipo: 'texto'; valor: string }
  | { tipo: 'monolingue'; texto: string; idioma: string }
  | { tipo: 'fecha'; valor: string; precision: 'anio' | 'mes' | 'dia' }
  | { tipo: 'cantidad'; cantidad: number; unidadQid: string }
  | { tipo: 'commons'; archivo: string }
  | { tipo: 'coordenadas'; latitud: number; longitud: number }
  /** Falta un QID: una persona debe buscarlo antes de exportar. */
  | { tipo: 'pendiente'; descripcion: string };

export interface Declaracion {
  propiedad: string;
  valor: ValorWikidata;
  calificadores?: { propiedad: string; valor: ValorWikidata }[];
  nota?: string;
}

export interface ElementoWikidata {
  etiquetas: Record<string, string>;
  descripciones: Record<string, string>;
  declaraciones: Declaracion[];
  advertencias: string[];
}

function valorFecha(fecha: string): { valor: ValorWikidata; calificadores?: Declaracion['calificadores'] } | null {
  const rango = rangoDeFecha(fecha);
  if (!rango) return null;
  if (fecha.includes('/')) {
    const ini = fecha.split('/')[0]!;
    return {
      valor: { tipo: 'fecha', valor: ini.slice(0, 4), precision: 'anio' },
      calificadores: [
        { propiedad: PROPIEDADES.fechaMasTemprana, valor: { tipo: 'fecha', valor: rango.inicio, precision: 'dia' } },
        { propiedad: PROPIEDADES.fechaMasTardia, valor: { tipo: 'fecha', valor: rango.fin, precision: 'dia' } },
      ],
    };
  }
  const precision = fecha.length === 4 ? 'anio' : fecha.length === 7 ? 'mes' : 'dia';
  return { valor: { tipo: 'fecha', valor: fecha, precision } };
}

function item(qid: string | undefined, descripcionSiFalta: string): ValorWikidata {
  return qid ? { tipo: 'item', qid } : { tipo: 'pendiente', descripcion: descripcionSiFalta };
}

function nombreVisible(r: Registro): string {
  switch (r.perfil) {
    case 'biologico':
    case 'paleontologico':
      // Sin el autor del nombre: "Didelphis marsupialis", no "Didelphis marsupialis Linnaeus, 1758".
      return r.dwc.scientificName ? nombreCanonico(r.dwc.scientificName) : (r.dwc.verbatimIdentification ?? 'Espécimen');
    case 'geologico':
      return r.muestra.nombre ?? 'Muestra geológica';
    case 'cultural':
      return r.dc.title ?? r.dc.type ?? 'Objeto';
  }
}

/** Construye el elemento de Wikidata de una pieza. Los datos se publican bajo CC0. */
export function aElementoWikidata(r: Registro): ElementoWikidata {
  const declaraciones: Declaracion[] = [];
  const advertencias: string[] = [];
  const sensible = r.sensibilidad.especieAmenazada;
  const inst = r.institucion?.nombre ?? 'institución sin nombre';
  const nombre = nombreVisible(r);
  const ref = [r.institucion?.codigo, r.numeroCatalogo].filter(Boolean).join(' ');

  // instancia de (P31)
  let tipo: ValorWikidata;
  let descripcion: string;
  switch (r.perfil) {
    case 'biologico': {
      const herbario = r.dwc.kingdom === 'Plantae' || r.dwc.kingdom === 'Fungi';
      tipo = item(
        r.dwc.kingdom === 'Animalia' ? ELEMENTOS.especimenZoologico
        : herbario ? ELEMENTOS.especimenHerbario
        : ELEMENTOS.especimenBiologico,
        '',
      );
      descripcion = `espécimen de ${nombre} en ${inst}`;
      break;
    }
    case 'paleontologico':
      tipo = item(ELEMENTOS.fosil, '');
      descripcion = `fósil de ${nombre} en ${inst}`;
      break;
    case 'geologico':
      // Convención observada en Wikidata: una pieza mineral individual es "instancia de" su
      // material (Diamante Hope → diamante; meteorito de Allende → meteorito). No existe
      // un elemento consolidado para "muestra mineral" en sentido genérico.
      tipo = r.muestra.materialWikidataQid
        ? { tipo: 'item', qid: r.muestra.materialWikidataQid }
        : r.muestra.tipo === 'meteorito'
          ? { tipo: 'item', qid: ELEMENTOS.meteorito }
          : { tipo: 'pendiente', descripcion: `Busque en Wikidata el mineral o la roca "${r.muestra.nombre ?? ''}" (p. ej. cuarzo).` };
      descripcion = `muestra de ${nombre.toLowerCase()} en ${inst}`;
      break;
    case 'cultural':
      tipo = item(r.dc.tipoWikidataQid, `Busque en Wikidata el tipo de objeto "${r.dc.type ?? ''}".`);
      descripcion = `${r.dc.type ?? 'objeto'} en ${inst}`;
      break;
  }
  declaraciones.push({ propiedad: PROPIEDADES.instanciaDe, valor: tipo });

  // colección y número de inventario (P217 calificado con P195, convención de Wikidata)
  const coleccionQid = r.coleccion?.wikidataQid ?? r.institucion?.wikidataQid;
  declaraciones.push({ propiedad: PROPIEDADES.coleccion, valor: item(coleccionQid, `Busque "${r.coleccion?.nombre ?? inst}" en Wikidata.`) });
  if (r.numeroCatalogo) {
    declaraciones.push({
      propiedad: PROPIEDADES.numeroInventario,
      valor: { tipo: 'texto', valor: r.numeroCatalogo },
      calificadores: [{ propiedad: PROPIEDADES.coleccion, valor: item(coleccionQid, 'QID de la colección') }],
    });
  }
  if (r.institucion?.wikidataQid) {
    declaraciones.push({ propiedad: PROPIEDADES.ubicacion, valor: { tipo: 'item', qid: r.institucion.wikidataQid } });
  }
  if (r.ingreso?.forma === 'donacion' && r.ingreso.publicarProcedente && r.ingreso.procedenteDe?.wikidataQid) {
    declaraciones.push({ propiedad: PROPIEDADES.donadoPor, valor: { tipo: 'item', qid: r.ingreso.procedenteDe.wikidataQid } });
  }

  // Datos de historia natural
  if (r.perfil === 'biologico' || r.perfil === 'paleontologico' || r.perfil === 'geologico') {
    const d = r.dwc;
    if (r.perfil !== 'geologico') {
      declaraciones.push({
        propiedad: PROPIEDADES.individuoDeTaxon,
        valor: item(r.dwc.taxonWikidataQid, `Busque el taxón "${nombre}" en Wikidata.`),
      });
    }
    for (const p of d.recordedBy) {
      declaraciones.push({ propiedad: PROPIEDADES.recolector, valor: item(p.wikidataQid, `Persona: ${p.nombre}`) });
    }
    if (d.eventDate) {
      const f = valorFecha(d.eventDate);
      if (f) declaraciones.push({ propiedad: PROPIEDADES.fechaDescubrimiento, ...f });
    }
    if (sensible) {
      advertencias.push('Especie sensible: no se publican lugar ni coordenadas en Wikidata.');
    } else {
      if (d.localidadWikidataQid) {
        declaraciones.push({ propiedad: PROPIEDADES.lugarDescubrimiento, valor: { tipo: 'item', qid: d.localidadWikidataQid } });
      }
      if (d.decimalLatitude !== undefined && d.decimalLongitude !== undefined) {
        declaraciones.push({
          propiedad: PROPIEDADES.coordenadas,
          valor: { tipo: 'coordenadas', latitud: d.decimalLatitude, longitud: d.decimalLongitude },
          nota: 'Coordenadas del lugar de colecta.',
        });
      }
    }
  }
  if (r.perfil === 'geologico') {
    if (r.muestra.mindatId) {
      advertencias.push(
        `Mindat ${r.muestra.mindatId}: P6263 identifica la especie mineral, va en el elemento del mineral, no en el de la muestra.`,
      );
    }
  }

  // Objetos culturales
  let dimensiones: Dimension[] = [];
  if (r.perfil === 'cultural') {
    const o = r.dc;
    if (o.title) declaraciones.push({ propiedad: PROPIEDADES.titulo, valor: { tipo: 'monolingue', texto: o.title, idioma: 'es' } });
    for (const c of o.creator) {
      declaraciones.push({ propiedad: PROPIEDADES.creador, valor: item(c.wikidataQid, `Persona: ${c.nombre}`) });
    }
    if (o.created) {
      const f = valorFecha(o.created);
      if (f) declaraciones.push({ propiedad: PROPIEDADES.fechaCreacion, ...f });
    }
    if (o.spatial) {
      declaraciones.push({ propiedad: PROPIEDADES.lugarCreacion, valor: item(o.spatial.wikidataQid, `Lugar: ${o.spatial.nombre}`) });
    }
    for (const m of o.medium) {
      declaraciones.push({ propiedad: PROPIEDADES.material, valor: item(m.wikidataQid, `Material: ${m.nombre}`) });
    }
    for (const i of o.inscripciones) {
      declaraciones.push({ propiedad: PROPIEDADES.inscripcion, valor: { tipo: 'monolingue', texto: i.texto, idioma: i.idioma ?? 'es' } });
    }
    dimensiones = o.extent;
  } else if (r.perfil === 'geologico') {
    dimensiones = r.muestra.dimensiones;
  }
  for (const dim of dimensiones) {
    declaraciones.push({
      propiedad: PROPIEDAD_DIMENSION[dim.tipo],
      valor: { tipo: 'cantidad', cantidad: dim.valor, unidadQid: UNIDADES[dim.unidad] },
      ...(dim.tipo === 'profundidad' ? { nota: 'Profundidad registrada como largo (P2043).' } : {}),
    });
  }

  // Imagen principal (P18): primera foto de la pieza publicada en Commons con licencia libre.
  const principal = r.archivos.find(
    (a) => a.rol === 'especimen' && a.nombreCommons && a.licencia && LICENCIAS[a.licencia.id].aptoPara.commons,
  );
  if (principal?.nombreCommons) {
    declaraciones.push({ propiedad: PROPIEDADES.imagen, valor: { tipo: 'commons', archivo: principal.nombreCommons } });
  } else {
    advertencias.push('Sin imagen en Commons todavía: P18 se añadirá cuando se suba la foto principal.');
  }
  if (r.enlaces.commonsCategoria) {
    declaraciones.push({ propiedad: PROPIEDADES.categoriaCommons, valor: { tipo: 'texto', valor: r.enlaces.commonsCategoria } });
  }

  if (declaraciones.some((d) => d.valor.tipo === 'pendiente')) {
    advertencias.push('Hay valores pendientes de enlazar con Wikidata: revíselos antes de exportar.');
  }

  return {
    etiquetas: { es: ref ? `${nombre} (${ref})` : nombre },
    descripciones: { es: descripcion },
    declaraciones,
    advertencias,
  };
}
