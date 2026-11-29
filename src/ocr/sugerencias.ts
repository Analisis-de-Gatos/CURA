/**
 * Adaptador puro (sin DOM) entre `ResultadoLecturaFicha` y el editor (`useEdicionActual`).
 *
 * - Convierte `camposSugeridos` en una lista de sugerencias revisables con etiqueta humana.
 * - Marca por defecto SOLO los campos que actualmente están vacíos (nunca sobrescribe trabajo manual).
 * - Construye la lista atómica `[RutaCampo, unknown][]` para `e.cambiarVarios(...)`,
 *   actualizando `procedencia.metodo = 'ocr_revisado'` y `procedencia.porCampo[ruta]`.
 */
import type { ProcedenciaCampo } from '../schema/index.ts';
import type { RutaCampo } from '../ui/editor/rutas.ts';
import type { ResultadoLecturaFicha } from './tipos.ts';

type Confianza = NonNullable<ProcedenciaCampo['confianza']>;

export interface SugerenciaCampoOcr {
  /** Clave plana de ruta, p. ej. "dwc.scientificName" o "numeroCatalogo". */
  clave: string;
  ruta: RutaCampo;
  etiqueta: string;
  valor: unknown;
  valorTexto: string;
  valorActualTexto?: string;
  tieneDatoActual: boolean;
  marcadaPorDefecto: boolean;
  confianza: Confianza;
  procedencia?: ProcedenciaCampo;
}

const ETIQUETAS_CAMPO: Readonly<Record<string, string>> = {
  numeroCatalogo: 'Número de catálogo',
  'dwc.scientificName': 'Nombre científico',
  'dwc.verbatimIdentification': 'Nombre (tal como aparece)',
  'dwc.family': 'Familia',
  'dwc.genus': 'Género',
  'dwc.vernacularName': 'Nombre común',
  'dwc.recordedBy': 'Recolector',
  'dwc.identifiedBy': 'Identificado por',
  'dwc.eventDate': 'Fecha de colecta (ISO)',
  'dwc.verbatimEventDate': 'Fecha (tal como aparece)',
  'dwc.recordNumber': 'Número de colector',
  'dwc.country': 'País',
  'dwc.countryCode': 'Código de país',
  'dwc.stateProvince': 'Estado / provincia',
  'dwc.county': 'Municipio',
  'dwc.locality': 'Localidad',
  'dwc.verbatimLocality': 'Localidad (tal como aparece)',
  'dwc.decimalLatitude': 'Latitud decimal',
  'dwc.decimalLongitude': 'Longitud decimal',
  'dwc.geodeticDatum': 'Datum geodésico',
  'dwc.verbatimCoordinates': 'Coordenadas (tal como aparecen)',
  'dwc.minimumElevationInMeters': 'Altitud mínima (m)',
  'dwc.maximumElevationInMeters': 'Altitud máxima (m)',
  'dwc.habitat': 'Hábitat',
  'dwc.typeStatus': 'Estatus de tipo',
  'dwc.occurrenceRemarks': 'Observaciones',
  'dwc.formation': 'Formación geológica',
  'dwc.earliestPeriodOrLowestSystem': 'Período geológico',
  'dc.title': 'Título de la obra',
  'dc.type': 'Tipo de obra / objeto',
  'dc.creator': 'Autor / creador',
  'dc.created': 'Fecha de creación (ISO)',
  'dc.fechaVerbatim': 'Fecha (tal como aparece)',
  'dc.medium': 'Materiales',
  'dc.tecnicas': 'Técnicas',
  'dc.extent': 'Medidas',
  'dc.spatial': 'Lugar de creación',
  'muestra.tipo': 'Tipo de muestra',
  'muestra.nombre': 'Nombre de mineral / roca',
  'muestra.formulaQuimica': 'Fórmula química',
  'muestra.dimensiones': 'Medidas',
};

function estaVacio(valor: unknown): boolean {
  if (valor === undefined || valor === null) return true;
  if (typeof valor === 'string') return valor.trim() === '';
  if (Array.isArray(valor)) return valor.length === 0;
  if (typeof valor === 'object') {
    const vals = Object.values(valor as Record<string, unknown>);
    return vals.length === 0 || vals.every(estaVacio);
  }
  return false;
}

export function formatearValorOcr(valor: unknown): string {
  if (valor === undefined || valor === null) return '';
  if (typeof valor === 'string' || typeof valor === 'number' || typeof valor === 'boolean') {
    return String(valor);
  }
  if (Array.isArray(valor)) {
    return valor
      .map((item) => {
        if (typeof item === 'string' || typeof item === 'number') return String(item);
        if (item && typeof item === 'object') {
          const o = item as Record<string, unknown>;
          if ('tipo' in o && 'valor' in o && 'unidad' in o) {
            return `${String(o.tipo)} ${String(o.valor)} ${String(o.unidad)}`;
          }
          if ('nombre' in o) {
            return o.anioFallecimiento ? `${String(o.nombre)} (f. ${String(o.anioFallecimiento)})` : String(o.nombre);
          }
        }
        return JSON.stringify(item);
      })
      .join(', ');
  }
  if (typeof valor === 'object') {
    const o = valor as Record<string, unknown>;
    if ('nombre' in o && typeof o.nombre === 'string') return o.nombre;
  }
  return String(valor);
}

/**
 * Construye la lista de sugerencias revisables comparando cada campo detectado
 * contra su valor actual en el registro.
 */
export function construirSugerenciasOcr(
  resultado: ResultadoLecturaFicha,
  leerActual: (ruta: RutaCampo) => unknown,
): SugerenciaCampoOcr[] {
  const pares: { clave: string; ruta: RutaCampo; valor: unknown }[] = [];
  const cs = resultado.camposSugeridos;

  if (cs.numeroCatalogo !== undefined) {
    pares.push({ clave: 'numeroCatalogo', ruta: ['numeroCatalogo'], valor: cs.numeroCatalogo });
  }

  for (const bloque of ['dwc', 'dc', 'muestra'] as const) {
    const obj = cs[bloque];
    if (!obj) continue;
    for (const [campo, val] of Object.entries(obj)) {
      if (estaVacio(val)) continue;
      pares.push({
        clave: `${bloque}.${campo}`,
        ruta: [bloque, campo],
        valor: val,
      });
    }
  }

  return pares.map(({ clave, ruta, valor }) => {
    const actual = leerActual(ruta);
    const tieneDatoActual = !estaVacio(actual);
    const proc = resultado.procedenciaPorCampo[clave];
    return {
      clave,
      ruta,
      etiqueta: ETIQUETAS_CAMPO[clave] ?? clave,
      valor,
      valorTexto: formatearValorOcr(valor),
      ...(tieneDatoActual ? { valorActualTexto: formatearValorOcr(actual) } : {}),
      tieneDatoActual,
      marcadaPorDefecto: !tieneDatoActual,
      confianza: proc?.confianza ?? 'media',
      ...(proc ? { procedencia: proc } : {}),
    };
  });
}

export interface OpcionesAplicarOcr {
  textoEditado: string;
  incluirTexto: boolean;
  sugerencias: readonly SugerenciaCampoOcr[];
  seleccionadas: ReadonlySet<string>;
  archivoFuenteId?: string;
}

/**
 * Genera el lote de cambios `[RutaCampo, unknown][]` listo para `e.cambiarVarios(...)`.
 */
export function construirCambiosOcr(opciones: OpcionesAplicarOcr): [RutaCampo, unknown][] {
  const cambios: [RutaCampo, unknown][] = [];
  let huboCambio = false;

  if (opciones.incluirTexto && opciones.textoEditado.trim()) {
    cambios.push([['procedencia', 'transcripcion'], opciones.textoEditado.trim()]);
    huboCambio = true;
  }

  for (const s of opciones.sugerencias) {
    if (!opciones.seleccionadas.has(s.clave)) continue;
    cambios.push([s.ruta, s.valor]);
    huboCambio = true;

    const registroProc: ProcedenciaCampo = {
      valorVerbatim: s.procedencia?.valorVerbatim ?? s.valorTexto,
      metodo: 'ocr_revisado',
      confianza: s.confianza,
      ...(s.procedencia?.archivoFuenteId ?? opciones.archivoFuenteId
        ? { archivoFuenteId: s.procedencia?.archivoFuenteId ?? opciones.archivoFuenteId }
        : {}),
      ...(s.procedencia?.nota ? { nota: s.procedencia.nota } : {}),
    };
    cambios.push([['procedencia', 'porCampo', s.clave], registroProc]);
  }

  if (huboCambio) {
    cambios.push([['procedencia', 'metodo'], 'ocr_revisado']);
  }

  return cambios;
}
