/**
 * Búsqueda, filtrado y ordenamiento 100 % local (offline) para el catálogo de piezas.
 * Tolerante a tildes, mayúsculas y múltiples términos; reutiliza las reglas del esquema.
 */
import {
  ETIQUETAS_PERFIL,
  PERFILES_INFO,
  aptitudDeLicencia,
  evaluarPublicacion,
  requisitosIncumplidos,
  type ConfiguracionMuseo,
  type EstadoRevision,
  type Perfil,
  type Registro,
} from '../schema/index.ts';
import { tituloRegistro } from './utilidades.ts';

export type EstadoFiltro = EstadoRevision | 'todas';
export type PerfilFiltro = Perfil | 'todos';
export type FiltroCalidad =
  | 'todos'
  | 'sin_fotos'
  | 'sin_licencia'
  | 'restringidos'
  | 'sensibles'
  | 'aptas_commons'
  | 'aptas_wikidata'
  | 'aptas_gbif';

export type OrdenCatalogo = 'modificado_desc' | 'catalogo_asc' | 'titulo_asc' | 'avance_desc';

export interface CriteriosCatalogo {
  consulta: string;
  estado: EstadoFiltro;
  perfil: PerfilFiltro;
  coleccion: string;
  calidad: FiltroCalidad;
  orden: OrdenCatalogo;
}

export const CRITERIOS_INICIALES: CriteriosCatalogo = {
  consulta: '',
  estado: 'todas',
  perfil: 'todos',
  coleccion: 'todas',
  calidad: 'todos',
  orden: 'modificado_desc',
};

export const OPCIONES_CALIDAD: readonly { valor: FiltroCalidad; texto: string }[] = [
  { valor: 'todos', texto: 'Todos los archivos y destinos' },
  { valor: 'sin_fotos', texto: 'Sin fotos todavía' },
  { valor: 'sin_licencia', texto: 'Con licencias pendientes' },
  { valor: 'restringidos', texto: 'Con archivos restringidos' },
  { valor: 'sensibles', texto: 'Con datos sensibles' },
  { valor: 'aptas_commons', texto: 'Aptas para Wikimedia Commons' },
  { valor: 'aptas_wikidata', texto: 'Aptas para Wikidata' },
  { valor: 'aptas_gbif', texto: 'Aptas para GBIF' },
];

export const OPCIONES_ORDEN: readonly { valor: OrdenCatalogo; texto: string }[] = [
  { valor: 'modificado_desc', texto: 'Recientes primero' },
  { valor: 'catalogo_asc', texto: 'Catálogo (A–Z)' },
  { valor: 'titulo_asc', texto: 'Título (A–Z)' },
  { valor: 'avance_desc', texto: 'Mayor avance' },
];

export function normalizarBusqueda(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Construye el texto buscable completo de una pieza (identificación, taxonomía/obra, lugar, colector y ficha). */
export function textoBuscableRegistro(r: Registro): string {
  const partes: (string | undefined)[] = [
    tituloRegistro(r),
    r.numeroCatalogo,
    ...r.otrosNumeros.map((o) => o.numero),
    r.coleccion?.nombre,
    r.coleccion?.codigo,
    ETIQUETAS_PERFIL[r.perfil],
    r.procedencia?.transcripcion,
    ...r.archivos.map((a) => a.nombreOriginal),
  ];

  switch (r.perfil) {
    case 'biologico':
    case 'paleontologico':
      partes.push(
        r.dwc.scientificName,
        r.dwc.verbatimIdentification,
        r.dwc.vernacularName,
        r.dwc.family,
        r.dwc.order,
        r.dwc.kingdom,
        r.dwc.locality,
        r.dwc.verbatimLocality,
        r.dwc.stateProvince,
        r.dwc.county,
        r.dwc.municipality,
        r.dwc.country,
        r.dwc.eventDate,
        r.dwc.verbatimEventDate,
        ...r.dwc.recordedBy.map((a) => a.nombre),
        ...r.dwc.identifiedBy.map((a) => a.nombre),
      );
      if (r.perfil === 'paleontologico') {
        partes.push(
          r.dwc.formation,
          r.dwc.group,
          r.dwc.earliestPeriodOrLowestSystem,
          r.dwc.earliestEpochOrLowestSeries,
        );
      }
      break;
    case 'geologico':
      partes.push(
        r.muestra.nombre,
        r.muestra.tipo,
        r.muestra.variedad,
        r.muestra.formulaQuimica,
        r.muestra.descripcion,
        r.dwc.locality,
        r.dwc.verbatimLocality,
        r.dwc.stateProvince,
        r.dwc.country,
        r.dwc.formation,
        ...r.dwc.recordedBy.map((a) => a.nombre),
      );
      break;
    case 'cultural':
      partes.push(
        r.dc.title,
        r.dc.type,
        r.dc.description,
        r.dc.spatial?.nombre,
        r.dc.created,
        r.dc.fechaVerbatim,
        ...r.dc.creator.map((c) => c.nombre),
        ...r.dc.medium.map((m) => m.nombre),
        ...r.dc.tecnicas,
        ...r.dc.subject,
        ...r.dc.inscripciones.map((i) => i.texto),
      );
      break;
  }

  return normalizarBusqueda(partes.filter(Boolean).join(' '));
}

/** Número de pasos curatoriales completos (0 a 5), consistente con la vista de pieza. */
export function contarPasosCompletos(r: Registro): number {
  const faltan = requisitosIncumplidos(r, PERFILES_INFO[r.perfil].requisitos);
  let total = 0;
  if (r.archivos.length > 0) total += 1;
  if (r.numeroCatalogo && r.procedencia) total += 1;
  if (faltan.length === 0) total += 1;
  if (r.archivos.length > 0 && r.archivos.every((a) => Boolean(a.licencia))) total += 1;
  if (r.revision.estado === 'aprobado' || r.revision.estado === 'exportado') total += 1;
  return total;
}

export interface OpcionColeccion {
  valor: string;
  texto: string;
  delMuseo: boolean;
}

export function claveColeccion(r: Registro): string | undefined {
  return r.coleccion?.codigo || r.coleccion?.nombre;
}

export function opcionesColeccion(
  registros: readonly Registro[],
  config?: ConfiguracionMuseo,
): OpcionColeccion[] {
  const mapa = new Map<string, OpcionColeccion>();
  const clavesNormalizadas = new Set<string>();

  for (const c of config?.colecciones ?? []) {
    const clave = c.codigo || c.nombre;
    if (!clave) continue;
    const norm = clave.trim().toUpperCase();
    if (clavesNormalizadas.has(norm)) continue;
    clavesNormalizadas.add(norm);
    mapa.set(clave, {
      valor: clave,
      texto: c.codigo ? `${c.nombre} (${c.codigo})` : c.nombre,
      delMuseo: true,
    });
  }

  for (const r of registros) {
    const clave = claveColeccion(r);
    if (!clave) continue;
    const norm = clave.trim().toUpperCase();
    if (clavesNormalizadas.has(norm)) continue;
    clavesNormalizadas.add(norm);
    const etiqueta = r.coleccion?.nombre && r.coleccion?.codigo
      ? `${r.coleccion.nombre} (${r.coleccion.codigo})`
      : clave;
    mapa.set(clave, { valor: clave, texto: etiqueta, delMuseo: false });
  }

  return Array.from(mapa.values()).sort(
    (a, b) => Number(b.delMuseo) - Number(a.delMuseo) || a.texto.localeCompare(b.texto, 'es'),
  );
}

export function cumpleCalidad(r: Registro, calidad: FiltroCalidad): boolean {
  switch (calidad) {
    case 'todos':
      return true;
    case 'sin_fotos':
      return r.archivos.length === 0;
    case 'sin_licencia':
      return r.archivos.length > 0 && r.archivos.some((a) => !a.licencia);
    case 'restringidos':
      return r.archivos.some((a) => a.licencia && !aptitudDeLicencia(a.licencia.id).commons);
    case 'sensibles':
      return Boolean(
        r.sensibilidad?.especieAmenazada ||
          r.sensibilidad?.restosHumanos ||
          r.sensibilidad?.patrimonioIndigenaOComunitario,
      );
    case 'aptas_commons':
      return evaluarPublicacion(r).destinos.commons.apto;
    case 'aptas_wikidata':
      return evaluarPublicacion(r).destinos.wikidata.apto;
    case 'aptas_gbif':
      return evaluarPublicacion(r).destinos.gbif.apto;
  }
}

export function coincideConsulta(r: Registro, terminos: readonly string[]): boolean {
  if (terminos.length === 0) return true;
  const texto = textoBuscableRegistro(r);
  return terminos.every((t) => texto.includes(t));
}

export function contarFiltrosSecundarios(c: CriteriosCatalogo): number {
  let n = 0;
  if (c.perfil !== 'todos') n += 1;
  if (c.coleccion !== 'todas') n += 1;
  if (c.calidad !== 'todos') n += 1;
  return n;
}

export function tieneFiltrosActivos(c: CriteriosCatalogo): boolean {
  return (
    c.consulta.trim().length > 0 ||
    c.estado !== 'todas' ||
    contarFiltrosSecundarios(c) > 0
  );
}

/** Filtra sin aplicar el filtro de estado (útil para calcular contadores de las pestañas de estado). */
export function filtrarSinEstado(
  registros: readonly Registro[],
  criterios: CriteriosCatalogo,
): Registro[] {
  const consultaNorm = normalizarBusqueda(criterios.consulta);
  const terminos = consultaNorm ? consultaNorm.split(' ') : [];

  return registros.filter((r) => {
    if (criterios.perfil !== 'todos' && r.perfil !== criterios.perfil) return false;
    if (
      criterios.coleccion !== 'todas' &&
      claveColeccion(r)?.trim().toUpperCase() !== criterios.coleccion.trim().toUpperCase()
    ) {
      return false;
    }
    if (!cumpleCalidad(r, criterios.calidad)) return false;
    if (!coincideConsulta(r, terminos)) return false;
    return true;
  });
}

/** Aplica búsqueda, todos los filtros y el orden seleccionado. */
export function filtrarYOrdenarCatalogo(
  registros: readonly Registro[],
  criterios: CriteriosCatalogo,
): Registro[] {
  const base = filtrarSinEstado(registros, criterios);
  const filtrados =
    criterios.estado === 'todas'
      ? base
      : base.filter((r) => r.revision.estado === criterios.estado);

  const ordenados = [...filtrados];
  const col = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });

  switch (criterios.orden) {
    case 'modificado_desc':
      ordenados.sort((a, b) => b.modificado.localeCompare(a.modificado));
      break;
    case 'catalogo_asc':
      ordenados.sort((a, b) => {
        const ca = a.numeroCatalogo ?? '\uffff';
        const cb = b.numeroCatalogo ?? '\uffff';
        return col.compare(ca, cb) || b.modificado.localeCompare(a.modificado);
      });
      break;
    case 'titulo_asc':
      ordenados.sort((a, b) => col.compare(tituloRegistro(a), tituloRegistro(b)));
      break;
    case 'avance_desc':
      ordenados.sort((a, b) => {
        const diff = contarPasosCompletos(b) - contarPasosCompletos(a);
        return diff !== 0 ? diff : b.modificado.localeCompare(a.modificado);
      });
      break;
  }

  return ordenados;
}
