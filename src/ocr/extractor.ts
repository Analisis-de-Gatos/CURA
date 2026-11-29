/**
 * Extractor puro y determinista: convierte texto crudo de OCR en campos
 * sugeridos compatibles con `src/schema/` y rellena `procedencia.porCampo`
 * con `metodo: 'ocr'`, texto original (`valorVerbatim`) y confianza.
 *
 * 100 % offline, sin dependencias externas, testeable en Node/Vitest.
 */
import type { Dimension, Perfil, ProcedenciaCampo } from '../schema/index.ts';
import type {
  CamposSugeridos,
  OpcionesExtractor,
  ReglaLocalidadOcr,
  ReglaPrefijoOcr,
  ResultadoLecturaFicha,
} from './tipos.ts';

type Confianza = NonNullable<ProcedenciaCampo['confianza']>;

const ESTADOS_VENEZUELA: ReadonlyArray<{ clave: string; nombre: string }> = [
  { clave: 'amazonas', nombre: 'Amazonas' },
  { clave: 'anzoategui', nombre: 'Anzoátegui' },
  { clave: 'apure', nombre: 'Apure' },
  { clave: 'aragua', nombre: 'Aragua' },
  { clave: 'barinas', nombre: 'Barinas' },
  { clave: 'bolivar', nombre: 'Bolívar' },
  { clave: 'carabobo', nombre: 'Carabobo' },
  { clave: 'cojedes', nombre: 'Cojedes' },
  { clave: 'delta amacuro', nombre: 'Delta Amacuro' },
  { clave: 'distrito capital', nombre: 'Distrito Capital' },
  { clave: 'distrito federal', nombre: 'Distrito Capital' },
  { clave: 'falcon', nombre: 'Falcón' },
  { clave: 'guarico', nombre: 'Guárico' },
  { clave: 'la guaira', nombre: 'La Guaira' },
  { clave: 'vargas', nombre: 'La Guaira' },
  { clave: 'lara', nombre: 'Lara' },
  { clave: 'merida', nombre: 'Mérida' },
  { clave: 'miranda', nombre: 'Miranda' },
  { clave: 'monagas', nombre: 'Monagas' },
  { clave: 'nueva esparta', nombre: 'Nueva Esparta' },
  { clave: 'portuguesa', nombre: 'Portuguesa' },
  { clave: 'sucre', nombre: 'Sucre' },
  { clave: 'tachira', nombre: 'Táchira' },
  { clave: 'trujillo', nombre: 'Trujillo' },
  { clave: 'yaracuy', nombre: 'Yaracuy' },
  { clave: 'zulia', nombre: 'Zulia' },
  { clave: 'dependencias federales', nombre: 'Dependencias Federales' },
];

const ESTADOS_MEXICO: ReadonlyArray<{ claves: readonly string[]; nombre: string }> = [
  { claves: ['aguascalientes', 'ags\\.'], nombre: 'Aguascalientes' },
  { claves: ['baja california sur', 'b\\.\\s*c\\.\\s*s\\.?'], nombre: 'Baja California Sur' },
  { claves: ['baja california', 'b\\.\\s*c\\.'], nombre: 'Baja California' },
  { claves: ['campeche', 'camp\\.'], nombre: 'Campeche' },
  { claves: ['chiapas', 'chis\\.'], nombre: 'Chiapas' },
  { claves: ['chihuahua', 'chih\\.'], nombre: 'Chihuahua' },
  { claves: ['ciudad de mexico', 'cdmx', 'd\\.\\s*f\\.', 'distrito federal'], nombre: 'Ciudad de México' },
  { claves: ['coahuila(?: de zaragoza)?', 'coah\\.'], nombre: 'Coahuila' },
  { claves: ['colima'], nombre: 'Colima' },
  { claves: ['durango', 'dgo\\.'], nombre: 'Durango' },
  { claves: ['estado de mexico', 'edo\\.?\\s*de\\s*mex\\.?', 'edo\\.?\\s*mex\\.?', 'edomex'], nombre: 'Estado de México' },
  { claves: ['guanajuato', 'gto\\.'], nombre: 'Guanajuato' },
  { claves: ['guerrero', 'gro\\.'], nombre: 'Guerrero' },
  { claves: ['hidalgo', 'hgo\\.'], nombre: 'Hidalgo' },
  { claves: ['jalisco', 'jal\\.'], nombre: 'Jalisco' },
  { claves: ['michoacan(?: de ocampo)?', 'mich\\.'], nombre: 'Michoacán' },
  { claves: ['morelos', 'mor\\.'], nombre: 'Morelos' },
  { claves: ['nayarit', 'nay\\.'], nombre: 'Nayarit' },
  { claves: ['nuevo leon', 'n\\.\\s*l\\.'], nombre: 'Nuevo León' },
  { claves: ['oaxaca', 'oax\\.'], nombre: 'Oaxaca' },
  { claves: ['puebla', 'pue\\.'], nombre: 'Puebla' },
  { claves: ['queretaro', 'qro\\.'], nombre: 'Querétaro' },
  { claves: ['quintana roo', 'q\\.\\s*roo', 'qroo'], nombre: 'Quintana Roo' },
  { claves: ['san luis potosi', 's\\.\\s*l\\.\\s*p\\.?'], nombre: 'San Luis Potosí' },
  { claves: ['sinaloa', 'sin\\.'], nombre: 'Sinaloa' },
  { claves: ['sonora', 'son\\.'], nombre: 'Sonora' },
  { claves: ['tabasco', 'tab\\.'], nombre: 'Tabasco' },
  { claves: ['tamaulipas', 'tamps\\.'], nombre: 'Tamaulipas' },
  { claves: ['tlaxcala', 'tlax\\.'], nombre: 'Tlaxcala' },
  { claves: ['veracruz(?: de ignacio de la llave)?', 'ver\\.'], nombre: 'Veracruz' },
  { claves: ['yucatan', 'yuc\\.'], nombre: 'Yucatán' },
  { claves: ['zacatecas', 'zac\\.'], nombre: 'Zacatecas' },
];

const PATRON_MEMBRETE =
  /\b(?:herbario|herbarium|biocentro|unellez|universidad|facultad|instituto|museo|jardin\s+botanico|coleccion\s+nacional|ibunam|unam|conabio|inecol|plantas\s+de\s+venezuela|plantas\s+de\s+mexico|flora\s+de)\b/i;

const MESES: Readonly<Record<string, number>> = {
  ene: 1, enero: 1, jan: 1, january: 1, i: 1,
  feb: 2, febrero: 2, february: 2, ii: 2,
  mar: 3, marzo: 3, march: 3, iii: 3,
  abr: 4, abril: 4, apr: 4, april: 4, iv: 4,
  may: 5, mayo: 5, v: 5,
  jun: 6, junio: 6, june: 6, vi: 6,
  jul: 7, julio: 7, july: 7, vii: 7,
  ago: 8, agosto: 8, aug: 8, august: 8, viii: 8,
  sep: 9, sept: 9, septiembre: 9, setiembre: 9, september: 9, ix: 9,
  oct: 10, octubre: 10, october: 10, x: 10,
  nov: 11, noviembre: 11, november: 11, xi: 11,
  dic: 12, diciembre: 12, dec: 12, december: 12, xii: 12,
};

const MATERIALES_COMUNES: ReadonlyArray<{ patron: RegExp; material: string; tecnica?: string; tipoObjeto?: string }> = [
  { patron: /(?:^|[^\p{L}])[oó]leo\s+sobre\s+(?:tela|lienzo)(?:$|[^\p{L}])/iu, material: 'tela', tecnica: 'óleo sobre tela', tipoObjeto: 'pintura' },
  { patron: /(?:^|[^\p{L}])[oó]leo\s+sobre\s+(?:madera|tabla)(?:$|[^\p{L}])/iu, material: 'madera', tecnica: 'óleo sobre madera', tipoObjeto: 'pintura' },
  { patron: /(?:^|[^\p{L}])[oó]leo\s+sobre\s+cart[oó]n(?:$|[^\p{L}])/iu, material: 'cartón', tecnica: 'óleo sobre cartón', tipoObjeto: 'pintura' },
  { patron: /(?:^|[^\p{L}])acr[ií]lico\s+sobre\s+(?:tela|lienzo)(?:$|[^\p{L}])/iu, material: 'tela', tecnica: 'acrílico sobre tela', tipoObjeto: 'pintura' },
  { patron: /\bacuarela(?:\s+sobre\s+papel)?\b/i, material: 'papel', tecnica: 'acuarela', tipoObjeto: 'pintura' },
  { patron: /\bgrabado\b|\bxilograf[ií]a\b|\blitograf[ií]a\b/i, material: 'papel', tecnica: 'grabado', tipoObjeto: 'grabado' },
  { patron: /\bbronce\b/i, material: 'bronce' },
  { patron: /\bm[aá]rmol\b/i, material: 'mármol' },
  { patron: /\blat[oó]n\b/i, material: 'latón' },
  { patron: /\bmadera\b/i, material: 'madera' },
  { patron: /\bvidrio\b/i, material: 'vidrio' },
  { patron: /\bcer[aá]mica\b|\barcilla\b/i, material: 'cerámica' },
  { patron: /\bpapel\b/i, material: 'papel' },
  { patron: /\btela\b|\blienzo\b/i, material: 'tela' },
  { patron: /\bhierro\b/i, material: 'hierro' },
  { patron: /\bplata\b/i, material: 'plata' },
  { patron: /\boro\b/i, material: 'oro' },
];

const PERIODOS_GEOLOGICOS: ReadonlyArray<string> = [
  'Cuaternario', 'Pleistoceno', 'Holoceno', 'Neógeno', 'Plioceno', 'Mioceno',
  'Paleógeno', 'Oligoceno', 'Eoceno', 'Paleoceno', 'Cretácico', 'Jurásico',
  'Triásico', 'Pérmico', 'Carbonífero', 'Devónico', 'Silúrico', 'Ordovícico', 'Cámbrico',
];

function sinTildes(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function ajustarConfianza(base: Confianza, confianzaOcr?: number): Confianza {
  if (confianzaOcr === undefined) return base;
  if (confianzaOcr < 45) return 'baja';
  if (confianzaOcr < 68) return base === 'alta' ? 'media' : 'baja';
  return base;
}

function dosDigitos(n: number): string {
  return String(n).padStart(2, '0');
}

function esAnioValido(anio: number): boolean {
  const actual = new Date().getFullYear();
  return anio >= 1000 && anio <= actual;
}

/**
 * Intenta normalizar una fecha en español/inglés a ISO 8601 parcial (`AAAA`, `AAAA-MM`, `AAAA-MM-DD`, `AAAA/AAAA`).
 * Devuelve `{ iso?, verbatim }`; si es aproximada (`ca. 1890`), conserva `verbatim` sin inventar ISO exacto.
 */
export function parsearFechaTexto(entrada: string): { iso?: string; verbatim: string } | null {
  const verbatim = entrada.trim().replace(/[.;,]+$/, '');
  if (!verbatim) return null;

  // Fechas aproximadas: guardar solo verbatim (regla del esquema)
  if (/\b(ca\.?|circa|hacia|aprox\.?|siglo|d[eé]cada)\b/i.test(verbatim)) {
    return { verbatim };
  }

  // Intervalo de años: 1950-1959 o 1950/1959
  const mIntervalo = /\b(\d{4})\s*[-/–]\s*(\d{4})\b/.exec(verbatim);
  if (mIntervalo) {
    const a = Number(mIntervalo[1]);
    const b = Number(mIntervalo[2]);
    if (esAnioValido(a) && esAnioValido(b) && a <= b) {
      return { iso: `${a}/${b}`, verbatim };
    }
  }

  // ISO directo: YYYY-MM-DD o YYYY-MM
  const mIso = /\b(\d{4})-(\d{2})(?:-(\d{2}))?\b/.exec(verbatim);
  if (mIso) {
    const anio = Number(mIso[1]);
    const mes = Number(mIso[2]);
    const dia = mIso[3] ? Number(mIso[3]) : undefined;
    if (esAnioValido(anio) && mes >= 1 && mes <= 12 && (dia === undefined || (dia >= 1 && dia <= 31))) {
      return { iso: dia ? `${anio}-${dosDigitos(mes)}-${dosDigitos(dia)}` : `${anio}-${dosDigitos(mes)}`, verbatim };
    }
  }

  // DD/MM/YYYY o DD-MM-YYYY
  const mDmy = /\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/.exec(verbatim);
  if (mDmy) {
    const d = Number(mDmy[1]);
    const m = Number(mDmy[2]);
    const y = Number(mDmy[3]);
    if (esAnioValido(y) && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return { iso: `${y}-${dosDigitos(m)}-${dosDigitos(d)}`, verbatim };
    }
  }

  // DD [de] mes [de] YYYY  (incluye meses romanos como "12 V 1965")
  const mDiaMesAnio = /\b(\d{1,2})\s*(?:de\s+)?([a-záéíóú]+)\.?\s*(?:de\s+|del\s+|,\s*)?(\d{4})\b/i.exec(verbatim);
  if (mDiaMesAnio) {
    const d = Number(mDiaMesAnio[1]);
    const mes = MESES[sinTildes(mDiaMesAnio[2]!)];
    const y = Number(mDiaMesAnio[3]);
    if (mes && esAnioValido(y) && d >= 1 && d <= 31) {
      return { iso: `${y}-${dosDigitos(mes)}-${dosDigitos(d)}`, verbatim };
    }
  }

  // Mes [de] YYYY (ej. "marzo 1948", "Mar. 1948")
  const mMesAnio = /\b([a-záéíóú]{3,})\.?\s*(?:de\s+|del\s+|,\s*)?(\d{4})\b/i.exec(verbatim);
  if (mMesAnio) {
    const mes = MESES[sinTildes(mMesAnio[1]!)];
    const y = Number(mMesAnio[2]);
    if (mes && esAnioValido(y)) {
      return { iso: `${y}-${dosDigitos(mes)}`, verbatim };
    }
  }

  // Solo año de 4 dígitos
  const mAnio = /\b(1[5-9]\d{2}|20\d{2})\b/.exec(verbatim);
  if (mAnio) {
    const y = Number(mAnio[1]);
    if (esAnioValido(y)) {
      return { iso: String(y), verbatim };
    }
  }

  return null;
}

/** Parsea coordenadas DMS o decimales de una línea de texto. */
export function parsearCoordenadas(texto: string): { lat: number; lon: number; verbatim: string } | null {
  // DMS: 8°35'23"N 71°09'22"W (o O)
  const reDms = /(\d{1,2})\s*[°º]\s*(\d{1,2})\s*['’′]\s*(?:(\d{1,2}(?:[.,]\d+)?)\s*["”″]?)?\s*([NS])\s*[,;/\s]+\s*(\d{1,3})\s*[°º]\s*(\d{1,2})\s*['’′]\s*(?:(\d{1,2}(?:[.,]\d+)?)\s*["”″]?)?\s*([EWO])/i;
  const mDms = reDms.exec(texto);
  if (mDms) {
    const latDeg = Number(mDms[1]);
    const latMin = Number(mDms[2]);
    const latSec = mDms[3] ? Number(mDms[3].replace(',', '.')) : 0;
    const latHem = mDms[4]!.toUpperCase();

    const lonDeg = Number(mDms[5]);
    const lonMin = Number(mDms[6]);
    const lonSec = mDms[7] ? Number(mDms[7].replace(',', '.')) : 0;
    const lonHem = mDms[8]!.toUpperCase();

    const lat = Number(((latDeg + latMin / 60 + latSec / 3600) * (latHem === 'S' ? -1 : 1)).toFixed(5));
    const lon = Number(((lonDeg + lonMin / 60 + lonSec / 3600) * (lonHem === 'W' || lonHem === 'O' ? -1 : 1)).toFixed(5));
    if (lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) {
      return { lat, lon, verbatim: mDms[0].trim() };
    }
  }

  // Decimales etiquetados: Lat: 8.5897, Lon: -71.1561
  const reDec = /lat(?:itud)?\.?\s*[:=]?\s*(-?\d{1,2}[.,]\d{2,})\s*[,;/\s]+\s*lon(?:g|gitud)?\.?\s*[:=]?\s*(-?\d{1,3}[.,]\d{2,})/i;
  const mDec = reDec.exec(texto);
  if (mDec) {
    const lat = Number(mDec[1]!.replace(',', '.'));
    const lon = Number(mDec[2]!.replace(',', '.'));
    if (lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) {
      return { lat, lon, verbatim: mDec[0].trim() };
    }
  }

  return null;
}

/** Parsea dimensiones físicas ("80 x 60 cm", "Alto: 32 cm", "Peso: 450 g"). */
export function parsearDimensiones(texto: string): Dimension[] {
  const resultado: Dimension[] = [];

  // Formato AxB[xC] unidad (típico en arte y objetos: alto x ancho [x profundidad])
  const mMulti = /(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)(?:\s*[x×]\s*(\d+(?:[.,]\d+)?))?\s*(mm|cm|m)\b/i.exec(texto);
  if (mMulti) {
    const unidad = mMulti[4]!.toLowerCase() as Dimension['unidad'];
    const v1 = Number(mMulti[1]!.replace(',', '.'));
    const v2 = Number(mMulti[2]!.replace(',', '.'));
    if (v1 > 0) resultado.push({ tipo: 'alto', valor: v1, unidad });
    if (v2 > 0) resultado.push({ tipo: 'ancho', valor: v2, unidad });
    if (mMulti[3]) {
      const v3 = Number(mMulti[3].replace(',', '.'));
      if (v3 > 0) resultado.push({ tipo: 'profundidad', valor: v3, unidad });
    }
    return resultado;
  }

  const reEtiqueta = /\b(alto|altura|ancho|anchura|largo|longitud|profundidad|di[aá]metro|peso)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*(mm|cm|m|g|kg)\b/gi;
  let m: RegExpExecArray | null;
  while ((m = reEtiqueta.exec(texto)) !== null) {
    const rawTipo = sinTildes(m[1]!);
    const valor = Number(m[2]!.replace(',', '.'));
    const unidad = m[3]!.toLowerCase() as Dimension['unidad'];
    if (!(valor > 0)) continue;
    const tipo: Dimension['tipo'] =
      rawTipo.startsWith('alt') ? 'alto'
      : rawTipo.startsWith('anch') ? 'ancho'
      : rawTipo.startsWith('larg') || rawTipo.startsWith('long') ? 'largo'
      : rawTipo.startsWith('prof') ? 'profundidad'
      : rawTipo.startsWith('diam') ? 'diametro'
      : 'peso';
    resultado.push({ tipo, valor, unidad });
  }

  return resultado;
}

function escaparRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function inferirPaisDeEstado(
  estado: string,
  codigoPais?: string,
  pais?: string,
  preferenciaPais?: string,
): { nombre: string; codigo: string } {
  if (pais && codigoPais) return { nombre: pais, codigo: codigoPais.toUpperCase() };
  if (codigoPais) {
    const cod = codigoPais.toUpperCase();
    if (cod === 'MX') return { nombre: pais ?? 'México', codigo: 'MX' };
    if (cod === 'VE') return { nombre: pais ?? 'Venezuela', codigo: 'VE' };
    return { nombre: pais ?? cod, codigo: cod };
  }
  const normEstado = sinTildes(estado);
  if (ESTADOS_MEXICO.some((e) => sinTildes(e.nombre) === normEstado)) {
    return { nombre: 'México', codigo: 'MX' };
  }
  if (ESTADOS_VENEZUELA.some((e) => sinTildes(e.nombre) === normEstado)) {
    return { nombre: 'Venezuela', codigo: 'VE' };
  }
  if (preferenciaPais === 'MX') return { nombre: 'México', codigo: 'MX' };
  return { nombre: 'Venezuela', codigo: 'VE' };
}

function extraerPorPrefijoLocal(linea: string, regla: ReglaPrefijoOcr): string | null {
  const prefijo = regla.prefijo.trim();
  if (!prefijo) return null;
  const normLinea = sinTildes(linea);
  const normPref = sinTildes(prefijo);
  if (!normLinea.startsWith(normPref)) return null;

  const restoOriginal = linea.slice(prefijo.length);
  const terminaEnSeparador = /[:#=\-\s.]$/.test(prefijo);

  if (regla.conservarPrefijo) {
    // Si el prefijo no termina en separador (ej. "MCN"), exigir separador o dígito inmediatamente después.
    if (!terminaEnSeparador && restoOriginal.length > 0 && !/^[\s:#=\-0-9]/.test(restoOriginal)) {
      return null;
    }
    const completo = linea.trim();
    return completo.length > prefijo.length ? completo : null;
  }

  // Sin conservar prefijo: exigir separador o espacio después del prefijo (o que el prefijo ya termine en separador)
  if (!terminaEnSeparador && !/^[\s:#=\-.]/.test(restoOriginal)) {
    return null;
  }
  const valor = restoOriginal.replace(/^[\s:#=\-]+/, '').trim();
  return valor.length > 0 ? valor : null;
}

function detectarEstadoYPais(
  texto: string,
  preferenciaPais?: string,
  localidadesExtra?: readonly ReglaLocalidadOcr[],
): { estado: string; pais: { nombre: string; codigo: string }; personalizada?: boolean } | undefined {
  const norm = sinTildes(texto);

  if (localidadesExtra && localidadesExtra.length > 0) {
    const ordenadas = [...localidadesExtra]
      .filter((r) => r.termino.trim() && r.estado.trim())
      .sort((a, b) => b.termino.length - a.termino.length);
    for (const loc of ordenadas) {
      const clave = escaparRegex(sinTildes(loc.termino.trim()));
      const re = new RegExp(`(?:^|[^a-z0-9])${clave}(?:$|[^a-z0-9])`, 'i');
      if (re.test(norm)) {
        return {
          estado: loc.estado.trim(),
          pais: inferirPaisDeEstado(loc.estado, loc.codigoPais, loc.pais, preferenciaPais),
          personalizada: true,
        };
      }
    }
  }

  const buscarVE = () => {
    for (const e of ESTADOS_VENEZUELA) {
      const re = new RegExp(`(?:^|[^a-z])${e.clave}(?:$|[^a-z])`, 'i');
      if (re.test(norm)) return { estado: e.nombre, pais: { nombre: 'Venezuela', codigo: 'VE' } };
    }
    return undefined;
  };
  const buscarMX = () => {
    for (const e of ESTADOS_MEXICO) {
      for (const c of e.claves) {
        const re = new RegExp(`(?:^|[^a-z])${c}(?:$|[^a-z])`, 'i');
        if (re.test(norm)) return { estado: e.nombre, pais: { nombre: 'México', codigo: 'MX' } };
      }
    }
    return undefined;
  };

  if (preferenciaPais === 'MX') {
    return buscarMX() ?? buscarVE();
  }
  return buscarVE() ?? buscarMX();
}

function esLineaMembrete(
  linea: string,
  indice: number,
  lineas: readonly string[],
  membretesExtra?: readonly string[],
): boolean {
  if (indice > 4) return false;
  if (/^(?:localidad|loc\.|mpio\.|municipio|sitio|paraje)\b/i.test(linea)) return false;
  const norm = sinTildes(linea);
  if (membretesExtra && membretesExtra.length > 0) {
    for (const m of membretesExtra) {
      const mNorm = sinTildes(m.trim());
      if (mNorm && norm.includes(mNorm)) return true;
    }
  }
  if (indice > 3) return false;
  if (PATRON_MEMBRETE.test(norm)) return true;
  // Línea inmediatamente debajo de un membrete de herbario/museo que solo trae ciudad y estado de la sede.
  if (indice > 0 && PATRON_MEMBRETE.test(sinTildes(lineas[indice - 1]!))) {
    if (!/\b(?:municipio|mpio|parque|cerro|rio|quebrada|paramo|sierra|km|altitud|msnm|coord)\b/i.test(norm)) {
      return true;
    }
  }
  return false;
}

function dividirPersonas(valor: string): Array<{ nombre: string }> {
  // Si hay varias iniciales/nombres separados por coma ("S. Niño, D. Canelón, R. Caracas y M. Hidalgo"),
  // también partimos por coma; evitamos partir "Apellido, Nombre" cuando hay una sola coma sin iniciales.
  const tieneMultiplesComas = (valor.match(/,/g)?.length ?? 0) >= 2;
  const tieneIniciales = /\b[A-Z]\.\s*[A-ZÀ-Ý]/.test(valor);
  const separador = tieneMultiplesComas || tieneIniciales
    ? /\s*(?:;|\/|,|\by\b|\be\b|\&)\s*/i
    : /\s*(?:;|\/|\by\b|\&)\s*/i;
  return valor
    .split(separador)
    .map((p) => p.trim().replace(/[.;,]+$/, ''))
    .filter((p) => p.length >= 2)
    .map((nombre) => ({ nombre }));
}

function normalizarFamilia(raw: string): string {
  const limpia = raw.replace(/[.;,]+$/, '');
  if (limpia === limpia.toUpperCase()) {
    return limpia.charAt(0).toUpperCase() + limpia.slice(1).toLowerCase();
  }
  return limpia;
}

function parsearCreadorConAnios(valor: string): {
  nombre: string;
  anioNacimiento?: number;
  anioFallecimiento?: number;
} {
  const mAnios = /\((\d{4})\s*[-–/]\s*(\d{4})\)/.exec(valor);
  const nombre = valor.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  const base: { nombre: string; anioNacimiento?: number; anioFallecimiento?: number } = { nombre };
  if (mAnios) {
    const nac = Number(mAnios[1]);
    const fall = Number(mAnios[2]);
    if (esAnioValido(nac)) base.anioNacimiento = nac;
    if (esAnioValido(fall) && fall >= nac) base.anioFallecimiento = fall;
  }
  return base;
}

function extraerValorEtiqueta(linea: string, etiquetas: RegExp): string | null {
  const m = etiquetas.exec(linea);
  if (!m) return null;
  const resto = linea.slice(m.index + m[0].length).trim();
  return resto.length > 0 ? resto : null;
}

function extraerBinomioCientifico(texto: string): {
  scientificName: string;
  genus: string;
  specificEpithet: string;
  authorship?: string;
} | null {
  // Género (Mayúscula + minúsculas) + epíteto (minúsculas) + autoría opcional
  // Soporta autoría zoológica entre paréntesis "(Olfers, 1818)", botánica "(Ruiz & Pav.) G. Don" y tildes ("Née").
  const re =
    /\b([A-Z][a-z]{2,})\s+([a-z]{3,})(?:\s+(\([A-ZÀ-Ý][^;\n]{1,45}\)(?:\s+[A-ZÀ-Ý][A-Za-zÀ-ÿ.\s&-]{1,40}(?:,\s*\d{4})?)?|[A-ZÀ-Ý][A-Za-zÀ-ÿ.\s&-]{1,40}(?:,\s*\d{4})?))?/;
  const m = re.exec(texto);
  if (!m) return null;
  const genus = m[1]!;
  const specificEpithet = m[2]!;
  // Evitar falsos positivos con palabras comunes en español al inicio de línea
  const palabrasExcluidas = new Set([
    'Museo', 'Coleccion', 'Estado', 'Localidad', 'Fecha', 'Venezuela', 'Caracas',
    'Familia', 'Genero', 'Especie', 'Colector', 'Autor', 'Titulo', 'Tecnica',
    'Dimensiones', 'Medidas', 'Habitat', 'Preparacion', 'Observaciones', 'Notas',
    'Instituto', 'Universidad', 'Jardin', 'Parque', 'Sierra', 'Cerro', 'Quebrada',
  ]);
  if (palabrasExcluidas.has(sinTildes(genus).replace(/^[a-z]/, (c) => c.toUpperCase()))) {
    return null;
  }
  const authorship = m[3]?.trim().replace(/[.;]+$/, '');
  const scientificName = authorship ? `${genus} ${specificEpithet} ${authorship}` : `${genus} ${specificEpithet}`;
  return authorship
    ? { scientificName, genus, specificEpithet, authorship }
    : { scientificName, genus, specificEpithet };
}

/**
 * Extrae campos sugeridos y procedencia campo por campo desde el texto crudo de una ficha.
 */
export function extraerCamposDeTexto(
  textoCrudo: string,
  perfil: Perfil,
  opciones: OpcionesExtractor = {},
): ResultadoLecturaFicha {
  const textoCompleto = textoCrudo.replace(/\r\n/g, '\n').trim();
  const lineas = textoCompleto
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length > 0 && /[A-Za-zÀ-ÿ0-9]/.test(l));

  const usadas = new Set<number>();
  const camposSugeridos: CamposSugeridos = {};
  const procedenciaPorCampo: Record<string, ProcedenciaCampo> = {};
  const advertencias: string[] = [];

  const registrarProcedencia = (ruta: string, valorVerbatim: string, base: Confianza, nota?: string) => {
    const entrada: ProcedenciaCampo = {
      valorVerbatim,
      metodo: 'ocr',
      confianza: ajustarConfianza(base, opciones.confianzaOcr),
    };
    if (opciones.archivoFuenteId) entrada.archivoFuenteId = opciones.archivoFuenteId;
    if (nota) entrada.nota = nota;
    procedenciaPorCampo[ruta] = entrada;
  };

  const reglasLocales = opciones.reglasLocales;
  const prefijosLocales = reglasLocales?.prefijos ?? [];
  const localidadesLocales = reglasLocales?.localidades ?? [];
  const membretesLocales = reglasLocales?.membretesIgnorados ?? [];

  // -------------------------------------------------------------------------
  // 1. Campo común a todos los perfiles: número de catálogo / inventario
  // -------------------------------------------------------------------------
  const prefijosCatalogo = prefijosLocales.filter((p) => p.destino === 'numeroCatalogo');
  if (prefijosCatalogo.length > 0) {
    for (let i = 0; i < lineas.length; i++) {
      if (camposSugeridos.numeroCatalogo) break;
      const linea = lineas[i]!;
      for (const regla of prefijosCatalogo) {
        const val = extraerPorPrefijoLocal(linea, regla);
        if (!val) continue;
        const sinFamilia = val.replace(/\s+[A-Z]{2,}(?:ACEAE|IDAE)\b.*$/i, '').trim();
        const codigo = sinFamilia.split(/\s{2,}|\|/)[0]?.trim() ?? sinFamilia;
        if (codigo) {
          camposSugeridos.numeroCatalogo = codigo;
          registrarProcedencia('numeroCatalogo', linea, 'alta', 'Detectado mediante convención local del museo.');
          if (!/\b[A-Z]{2,}(?:ACEAE|IDAE)\b/i.test(linea)) {
            usadas.add(i);
          }
          break;
        }
      }
    }
  }

  for (let i = 0; i < lineas.length; i++) {
    const linea = lineas[i]!;
    if (camposSugeridos.numeroCatalogo) break;
    const val = extraerValorEtiqueta(
      linea,
      /^(?:n[°º.]?\s*(?:de\s*)?(?:cat[aá]logo|inv(?:entario)?|reg(?:istro)?|ejemplar|ficha|muestra)?|n[uú]m(?:\.|ero)?\s*(?:de\s*)?(?:cat[aá]logo|inv(?:entario)?|reg(?:istro)?)?|cat[aá]logo|cat\.|inv\.|reg\.|ej\.|ejemplar|folio|ficha|lote|clave|c[oó]digo|voucher|herbarium\s*no\.?|acc(?:e)?\.)\s*[:#-]?\s*/i,
    );
    if (val) {
      // Cortar si en la misma línea viene una familia en mayúsculas (ej. "Nº 6203 ROSACEAE") u otra columna.
      const sinFamilia = val.replace(/\s+[A-Z]{2,}(?:ACEAE|IDAE)\b.*$/i, '').trim();
      const codigo = sinFamilia.split(/\s{2,}|\|/)[0]?.trim() ?? sinFamilia;
      if (codigo && /[0-9]/.test(codigo)) {
        camposSugeridos.numeroCatalogo = codigo;
        registrarProcedencia('numeroCatalogo', linea, 'alta');
        // No marcamos usada si la línea trae además una familia para que el paso siguiente la capture.
        if (!/\b[A-Z]{2,}(?:ACEAE|IDAE)\b/i.test(linea)) {
          usadas.add(i);
        }
      }
    }
  }

  // -------------------------------------------------------------------------
  // 2. Perfiles de historia natural (biologico, paleontologico, geologico)
  // -------------------------------------------------------------------------
  if (perfil === 'biologico' || perfil === 'paleontologico' || perfil === 'geologico') {
    const dwc: NonNullable<CamposSugeridos['dwc']> = {};

    for (let i = 0; i < lineas.length; i++) {
      const linea = lineas[i]!;
      const membrete = esLineaMembrete(linea, i, lineas, membretesLocales);

      // Reglas de prefijos personalizados del museo (prioridad sobre reglas genéricas)
      for (const regla of prefijosLocales) {
        if (regla.destino === 'numeroCatalogo') continue;
        const val = extraerPorPrefijoLocal(linea, regla);
        if (!val) continue;
        const notaLocal = 'Detectado mediante convención local del museo.';
        if (regla.destino === 'localidad' && !dwc.verbatimLocality) {
          dwc.verbatimLocality = val;
          dwc.locality = val;
          registrarProcedencia('dwc.verbatimLocality', val, 'alta', notaLocal);
          usadas.add(i);
        } else if (regla.destino === 'colector' && (!dwc.recordedBy || dwc.recordedBy.length === 0)) {
          const personas = dividirPersonas(val);
          if (personas.length > 0) {
            dwc.recordedBy = personas;
            registrarProcedencia('dwc.recordedBy', val, 'alta', notaLocal);
            usadas.add(i);
          }
        } else if (
          regla.destino === 'determinador' &&
          (perfil === 'biologico' || perfil === 'paleontologico') &&
          (!dwc.identifiedBy || dwc.identifiedBy.length === 0)
        ) {
          const personas = dividirPersonas(val);
          if (personas.length > 0) {
            dwc.identifiedBy = personas;
            registrarProcedencia('dwc.identifiedBy', val, 'alta', notaLocal);
            usadas.add(i);
          }
        } else if (regla.destino === 'fecha' && !dwc.eventDate && !dwc.verbatimEventDate) {
          const f = parsearFechaTexto(val);
          if (f) {
            if (f.iso) dwc.eventDate = f.iso;
            dwc.verbatimEventDate = f.verbatim;
            registrarProcedencia(f.iso ? 'dwc.eventDate' : 'dwc.verbatimEventDate', f.verbatim, 'alta', notaLocal);
            usadas.add(i);
          }
        } else if (
          regla.destino === 'especie' &&
          (perfil === 'biologico' || perfil === 'paleontologico') &&
          !dwc.scientificName
        ) {
          const bin = extraerBinomioCientifico(val);
          if (bin) {
            dwc.scientificName = bin.scientificName;
            dwc.genus = bin.genus;
            dwc.specificEpithet = bin.specificEpithet;
            dwc.taxonRank = 'species';
            if (bin.authorship) dwc.scientificNameAuthorship = bin.authorship;
          } else {
            dwc.scientificName = val;
          }
          registrarProcedencia('dwc.scientificName', val, 'alta', notaLocal);
          usadas.add(i);
        } else if (
          regla.destino === 'familia' &&
          (perfil === 'biologico' || perfil === 'paleontologico') &&
          !dwc.family
        ) {
          const fam = normalizarFamilia(val.split(/\s+/)[0]!);
          dwc.family = fam;
          registrarProcedencia('dwc.family', val, 'alta', notaLocal);
          if (!dwc.kingdom) {
            if (/idae$/i.test(fam)) dwc.kingdom = 'Animalia';
            else if (/aceae$/i.test(fam)) dwc.kingdom = 'Plantae';
          }
          usadas.add(i);
        } else if (
          regla.destino === 'nombreComun' &&
          (perfil === 'biologico' || perfil === 'paleontologico') &&
          !dwc.vernacularName
        ) {
          dwc.vernacularName = val;
          registrarProcedencia('dwc.vernacularName', val, 'alta', notaLocal);
          usadas.add(i);
        } else if (regla.destino === 'habitat' && !dwc.habitat) {
          dwc.habitat = val;
          registrarProcedencia('dwc.habitat', val, 'alta', notaLocal);
          usadas.add(i);
        } else if (regla.destino === 'observaciones' && !dwc.occurrenceRemarks) {
          dwc.occurrenceRemarks = val;
          registrarProcedencia('dwc.occurrenceRemarks', val, 'alta', notaLocal);
          usadas.add(i);
        }
      }

      // Coordenadas (decimales/DMS o UTM)
      if (dwc.decimalLatitude === undefined) {
        const coords = parsearCoordenadas(linea);
        if (coords) {
          dwc.decimalLatitude = coords.lat;
          dwc.decimalLongitude = coords.lon;
          dwc.geodeticDatum = 'WGS84';
          dwc.verbatimCoordinates = coords.verbatim;
          registrarProcedencia('dwc.decimalLatitude', coords.verbatim, 'alta');
          registrarProcedencia('dwc.decimalLongitude', coords.verbatim, 'alta');
          usadas.add(i);
        } else if (!dwc.verbatimCoordinates) {
          const mUtm = /(?:coord(?:enadas|\.)?\s*)?utm\s*[:.-]?\s*([0-9A-Za-z.,\s-]{6,32})/i.exec(linea);
          if (mUtm) {
            const rawUtm = mUtm[0].replace(/\s+alt(?:itud|\.)?.*$/i, '').trim();
            dwc.verbatimCoordinates = rawUtm;
            registrarProcedencia('dwc.verbatimCoordinates', rawUtm, 'alta');
            usadas.add(i);
          }
        }
      }

      // Altitud
      if (dwc.minimumElevationInMeters === undefined) {
        const mAlt =
          /(?:(?:alt(?:itud|\.)?|elev(?:aci[oó]n|\.)?)\s*[:=]?\s*)?(\d{2,4})(?:\s*[-–a]\s*(\d{2,4}))?\s*(?:m(?:\s*s\.?\s*n\.?\s*m\.?|\s*alt\.?|\b))/i.exec(
            linea,
          );
        if (mAlt && /(?:alt|elev|m\.?\s*s\.?\s*n\.?\s*m)/i.test(linea)) {
          const min = Number(mAlt[1]);
          const max = mAlt[2] ? Number(mAlt[2]) : undefined;
          if (min >= 0 && min <= 6000) {
            dwc.minimumElevationInMeters = min;
            if (max !== undefined && max >= min && max <= 6000) dwc.maximumElevationInMeters = max;
            registrarProcedencia('dwc.minimumElevationInMeters', mAlt[0].trim(), 'alta');
            usadas.add(i);
          }
        }
      }

      // Municipio / Alcaldía (en cualquier línea no membrete)
      if (!membrete && !dwc.county) {
        const mMpio = /\b(?:municipio|mpio\.?|mun\.?|alcald[ií]a|delegaci[oó]n)\s+([A-ZÀ-Ý][A-Za-zÀ-ÿ\s'-]{1,36}?)(?=[.,;]|$)/i.exec(
          linea,
        );
        if (mMpio?.[1]) {
          dwc.county = mMpio[1].trim();
          registrarProcedencia('dwc.county', mMpio[0].trim(), 'alta');
        }
      }

      // Localidad explícita
      const loc = extraerValorEtiqueta(
        linea,
        /^(?:localidad|loc\.|loc:|procedencia|lugar|sitio|paraje|ubicaci[oó]n)\s*[:=-]?\s*/i,
      );
      if (loc && !dwc.verbatimLocality) {
        dwc.verbatimLocality = loc;
        dwc.locality = loc;
        registrarProcedencia('dwc.verbatimLocality', loc, 'alta');
        usadas.add(i);
      }

      // Estado / País (ignorando membretes institucionales de herbario/museo)
      if (!membrete && !dwc.stateProvince) {
        const det = detectarEstadoYPais(linea, opciones.paisPorDefecto?.codigo, localidadesLocales);
        if (det) {
          dwc.stateProvince = det.estado;
          registrarProcedencia(
            'dwc.stateProvince',
            linea,
            'alta',
            det.personalizada ? 'Mapeado con localidad/abreviatura local del museo.' : undefined,
          );
          if (!dwc.country) {
            dwc.country = det.pais.nombre;
            dwc.countryCode = det.pais.codigo;
            registrarProcedencia('dwc.countryCode', linea, 'media', 'Inferido desde el estado detectado.');
          }
          // Si la línea además describe la localidad tras el estado/municipio, la rescatamos.
          if (!dwc.locality && (det.personalizada || linea.length > det.estado.length + 12)) {
            dwc.verbatimLocality = linea;
            dwc.locality = linea;
            registrarProcedencia('dwc.verbatimLocality', linea, 'media');
          }
          usadas.add(i);
        } else if (!dwc.country) {
          if (/\bvenezuela\b/i.test(linea)) {
            dwc.country = 'Venezuela';
            dwc.countryCode = 'VE';
            registrarProcedencia('dwc.countryCode', linea, 'alta');
            usadas.add(i);
          } else if (/\bm[eé]xico\b/i.test(linea)) {
            dwc.country = 'México';
            dwc.countryCode = 'MX';
            registrarProcedencia('dwc.countryCode', linea, 'alta');
            usadas.add(i);
          }
        }
      }

      // Fecha de colecta
      const valFecha = extraerValorEtiqueta(
        linea,
        /^(?:fecha(?:\s+de\s+(?:colecta|recolecci[oó]n|captura|hallazgo))?|fec\.|date|colectado(?:\s+el)?|recogido)\s*[:=-]?\s*/i,
      );
      if (valFecha && !dwc.eventDate && !dwc.verbatimEventDate) {
        const f = parsearFechaTexto(valFecha);
        if (f) {
          if (f.iso) dwc.eventDate = f.iso;
          dwc.verbatimEventDate = f.verbatim;
          registrarProcedencia(f.iso ? 'dwc.eventDate' : 'dwc.verbatimEventDate', f.verbatim, 'alta');
          usadas.add(i);
        }
      }

      // Colector (soporta fecha al final de la misma línea, ej. "COL: S. Niño, D. Canelón   6 Oct 2019")
      const valCol = extraerValorEtiqueta(
        linea,
        /^(?:colector(?:es)?|recolector(?:es)?|colect[oó]|colectado\s+por|col\.?|leg(?:it)?\.?|rec\.|collector|coll\.)\s*[:=-]\s*|^(?:colector(?:es)?|recolector(?:es)?|col\.|leg\.|collector)\s+/i,
      );
      if (valCol && (!dwc.recordedBy || dwc.recordedBy.length === 0)) {
        let soloColectores = valCol;
        const mFechaFinal =
          /\s+(\d{1,2}\s*(?:de\s*)?(?:[A-Za-zÀ-ÿ]{3,12}|[ivx]{1,4})\.?\s*(?:de\s*)?\d{4}|\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{2,4})\s*$/i.exec(
            valCol,
          );
        if (mFechaFinal) {
          const f = parsearFechaTexto(mFechaFinal[1]!);
          if (f) {
            soloColectores = valCol.slice(0, mFechaFinal.index).trim();
            if (!dwc.eventDate && !dwc.verbatimEventDate) {
              if (f.iso) dwc.eventDate = f.iso;
              dwc.verbatimEventDate = f.verbatim;
              registrarProcedencia(f.iso ? 'dwc.eventDate' : 'dwc.verbatimEventDate', f.verbatim, 'alta');
            }
          }
        }
        const personas = dividirPersonas(soloColectores);
        if (personas.length > 0) {
          dwc.recordedBy = personas;
          registrarProcedencia('dwc.recordedBy', soloColectores, 'alta');
          usadas.add(i);
        }
      }

      // Hábitat / Vegetación
      const valHab = extraerValorEtiqueta(
        linea,
        /^(?:h[aá]bitat|hab\.|ambiente|ecolog[ií]a|vegetaci[oó]n|veg\.|tipo\s+de\s+vegetaci[oó]n|sustrato|suelo)\s*[:=-]?\s*/i,
      );
      if (valHab && !dwc.habitat) {
        dwc.habitat = valHab;
        registrarProcedencia('dwc.habitat', valHab, 'alta');
        usadas.add(i);
      }

      // Observaciones / Notas
      const valObs = extraerValorEtiqueta(linea, /^(?:observaciones|obs\.|notas?|descripci[oó]n)\s*[:=-]?\s*/i);
      if (valObs && !dwc.occurrenceRemarks) {
        dwc.occurrenceRemarks = valObs;
        registrarProcedencia('dwc.occurrenceRemarks', valObs, 'alta');
        usadas.add(i);
      }

      // Solo biológico / paleontológico
      if (perfil === 'biologico' || perfil === 'paleontologico') {
        const valTaxon = extraerValorEtiqueta(
          linea,
          /^(?:nombre\s+cient[ií]fico|especie|tax[oó]n|sp\.|species|determinaci[oó]n)\s*[:=-]?\s*/i,
        );
        if (valTaxon && !dwc.scientificName) {
          const bin = extraerBinomioCientifico(valTaxon);
          if (bin) {
            dwc.scientificName = bin.scientificName;
            dwc.genus = bin.genus;
            dwc.specificEpithet = bin.specificEpithet;
            dwc.taxonRank = 'species';
            if (bin.authorship) dwc.scientificNameAuthorship = bin.authorship;
          } else {
            dwc.scientificName = valTaxon;
          }
          registrarProcedencia('dwc.scientificName', valTaxon, 'alta');
          usadas.add(i);
        }

        const valFam = extraerValorEtiqueta(linea, /^(?:familia|fam\.)\s*[:=-]?\s*/i);
        if (valFam && !dwc.family) {
          const fam = normalizarFamilia(valFam.split(/\s+/)[0]!);
          dwc.family = fam;
          registrarProcedencia('dwc.family', valFam, 'alta');
          if (!dwc.kingdom) {
            if (/idae$/i.test(fam)) dwc.kingdom = 'Animalia';
            else if (/aceae$/i.test(fam)) dwc.kingdom = 'Plantae';
          }
          usadas.add(i);
        }

        const valComun = extraerValorEtiqueta(
          linea,
          /^(?:nombre\s+(?:com[uú]n|vern[aá]culo|vulgar|local)|n\.?\s*(?:com[uú]n|v\.?|c\.?)|vulgo)\s*[:=-]?\s*/i,
        );
        if (valComun && !dwc.vernacularName) {
          dwc.vernacularName = valComun;
          registrarProcedencia('dwc.vernacularName', valComun, 'alta');
          usadas.add(i);
        }

        const valDet = extraerValorEtiqueta(
          linea,
          /^(?:det\.?|determin[oó]|determinado\s+por|identific[oó]|identificado\s+por|ident\.|id\.|revis[oó]|rev\.|conf\.)\s*[:=-]\s*|^(?:det\.|determin[oó]|identificado\s+por|ident\.)\s+/i,
        );
        if (valDet && (!dwc.identifiedBy || dwc.identifiedBy.length === 0)) {
          const personas = dividirPersonas(valDet);
          if (personas.length > 0) {
            dwc.identifiedBy = personas;
            registrarProcedencia('dwc.identifiedBy', valDet, 'alta');
            usadas.add(i);
          }
        }

        const valPrep = extraerValorEtiqueta(
          linea,
          /^(?:preparaci[oó]n|prep\.|preservaci[oó]n|conservaci[oó]n|montaje)\s*[:=-]?\s*/i,
        );
        if (valPrep && !dwc.preparations) {
          dwc.preparations = valPrep;
          registrarProcedencia('dwc.preparations', valPrep, 'alta');
          usadas.add(i);
        }

        if (!dwc.typeStatus) {
          const mTipo = /\b(holotipo|holotype|paratipo|paratype|isotipo|isotype|sintipo|syntype|lectotipo|lectotype|neotipo|neotype)\b/i.exec(
            linea,
          );
          if (mTipo) {
            dwc.typeStatus = mTipo[1]!.toLowerCase();
            registrarProcedencia('dwc.typeStatus', mTipo[0], 'alta');
            usadas.add(i);
          }
        }

        const valSexo = extraerValorEtiqueta(linea, /^(?:sexo|sex)\s*[:=-]?\s*/i);
        if (valSexo && !dwc.sex) {
          if (/hembra|female|♀|\bf\b/i.test(valSexo)) dwc.sex = 'female';
          else if (/macho|male|♂|\bm\b/i.test(valSexo)) dwc.sex = 'male';
          if (dwc.sex) {
            registrarProcedencia('dwc.sex', valSexo, 'alta');
            usadas.add(i);
          }
        }
      }

      // Contexto geológico (paleontológico y geológico)
      if (perfil === 'paleontologico' || perfil === 'geologico') {
        const valForm = extraerValorEtiqueta(
          linea,
          /^(?:formaci[oó]n|fm\.|unidad|estrato|miembro|horizonte)\s*[:=-]?\s*/i,
        );
        if (valForm && !dwc.formation) {
          dwc.formation = valForm;
          registrarProcedencia('dwc.formation', valForm, 'alta');
          usadas.add(i);
        }
        if (!dwc.earliestPeriodOrLowestSystem) {
          for (const periodo of PERIODOS_GEOLOGICOS) {
            if (sinTildes(linea).includes(sinTildes(periodo))) {
              dwc.earliestPeriodOrLowestSystem = periodo;
              registrarProcedencia('dwc.earliestPeriodOrLowestSystem', linea, 'media');
              usadas.add(i);
              break;
            }
          }
        }
      }
    }

    // Heurística de respaldo: binomio científico y familia sin etiqueta (también ALL CAPS como ROSACEAE)
    if ((perfil === 'biologico' || perfil === 'paleontologico') && !dwc.scientificName) {
      for (let i = 0; i < lineas.length; i++) {
        if (usadas.has(i) || esLineaMembrete(lineas[i]!, i, lineas, membretesLocales)) continue;
        const bin = extraerBinomioCientifico(lineas[i]!);
        if (bin) {
          dwc.scientificName = bin.scientificName;
          dwc.genus = bin.genus;
          dwc.specificEpithet = bin.specificEpithet;
          dwc.taxonRank = 'species';
          if (bin.authorship) dwc.scientificNameAuthorship = bin.authorship;
          registrarProcedencia('dwc.scientificName', lineas[i]!, 'media', 'Detectado por patrón de binomio científico.');
          usadas.add(i);
          break;
        }
      }
    }

    if ((perfil === 'biologico' || perfil === 'paleontologico') && !dwc.family) {
      for (let i = 0; i < lineas.length; i++) {
        const mFam = /\b([A-Za-z]{2,}(?:idae|aceae))\b/i.exec(lineas[i]!);
        if (mFam) {
          const fam = normalizarFamilia(mFam[1]!);
          dwc.family = fam;
          if (!dwc.kingdom) {
            dwc.kingdom = /idae$/i.test(fam) ? 'Animalia' : 'Plantae';
          }
          registrarProcedencia('dwc.family', mFam[0], 'media');
          usadas.add(i);
          break;
        }
      }
    }

    // Fecha suelta si no vino con etiqueta "Fecha:"
    if (!dwc.eventDate && !dwc.verbatimEventDate) {
      for (let i = 0; i < lineas.length; i++) {
        if (usadas.has(i)) continue;
        const f = parsearFechaTexto(lineas[i]!);
        if (f && (f.iso?.includes('-') || /ca\.?|circa/i.test(f.verbatim))) {
          if (f.iso) dwc.eventDate = f.iso;
          dwc.verbatimEventDate = f.verbatim;
          registrarProcedencia(f.iso ? 'dwc.eventDate' : 'dwc.verbatimEventDate', f.verbatim, 'media');
          usadas.add(i);
          break;
        }
      }
    }

    if (Object.keys(dwc).length > 0) {
      camposSugeridos.dwc = dwc;
    }
  }

  // -------------------------------------------------------------------------
  // 3. Perfil GEOLÓGICO (bloque `muestra`)
  // -------------------------------------------------------------------------
  if (perfil === 'geologico') {
    const muestra: NonNullable<CamposSugeridos['muestra']> = {};

    for (let i = 0; i < lineas.length; i++) {
      const linea = lineas[i]!;

      const valNom = extraerValorEtiqueta(linea, /^(?:mineral|roca|meteorito|muestra|nombre)\s*[:=-]?\s*/i);
      if (valNom && !muestra.nombre) {
        muestra.nombre = valNom;
        registrarProcedencia('muestra.nombre', valNom, 'alta');
        if (/^mineral\b/i.test(linea)) muestra.tipo = 'mineral';
        else if (/^roca\b/i.test(linea)) muestra.tipo = 'roca';
        else if (/^meteorito\b/i.test(linea)) muestra.tipo = 'meteorito';
        usadas.add(i);
      }

      const valVar = extraerValorEtiqueta(linea, /^(?:variedad|var\.)\s*[:=-]?\s*/i);
      if (valVar && !muestra.variedad) {
        muestra.variedad = valVar;
        registrarProcedencia('muestra.variedad', valVar, 'alta');
        usadas.add(i);
      }

      const valForm = extraerValorEtiqueta(linea, /^(?:f[oó]rmula(?:\s+qu[ií]mica)?|composici[oó]n)\s*[:=-]?\s*/i);
      if (valForm && !muestra.formulaQuimica) {
        muestra.formulaQuimica = valForm;
        registrarProcedencia('muestra.formulaQuimica', valForm, 'alta');
        usadas.add(i);
      }

      const dims = parsearDimensiones(linea);
      if (dims.length > 0) {
        muestra.dimensiones = [...(muestra.dimensiones ?? []), ...dims];
        registrarProcedencia('muestra.dimensiones', linea, 'alta');
        usadas.add(i);
      }
    }

    if (Object.keys(muestra).length > 0) {
      camposSugeridos.muestra = muestra;
    }
  }

  // -------------------------------------------------------------------------
  // 4. Perfil CULTURAL (arte 2D, esculturas, instrumentos históricos)
  // -------------------------------------------------------------------------
  if (perfil === 'cultural') {
    const dc: NonNullable<CamposSugeridos['dc']> = {};
    const materialesSet = new Set<string>();
    const tecnicasSet = new Set<string>();

    for (let i = 0; i < lineas.length; i++) {
      const linea = lineas[i]!;

      // Reglas de prefijos personalizados del museo para perfil cultural
      let manejadaPorReglaLocal = false;
      for (const regla of prefijosLocales) {
        if (regla.destino === 'numeroCatalogo') continue;
        const val = extraerPorPrefijoLocal(linea, regla);
        if (!val) continue;
        const notaLocal = 'Detectado mediante convención local del museo.';
        if (regla.destino === 'titulo' && !dc.title) {
          dc.title = val;
          registrarProcedencia('dc.title', val, 'alta', notaLocal);
          usadas.add(i);
          manejadaPorReglaLocal = true;
          break;
        }
        if (regla.destino === 'autor' && (!dc.creator || dc.creator.length === 0)) {
          const creador = parsearCreadorConAnios(val);
          if (creador.nombre) {
            dc.creator = [creador];
            registrarProcedencia('dc.creator', val, 'alta', notaLocal);
            usadas.add(i);
            manejadaPorReglaLocal = true;
            break;
          }
        }
        if (regla.destino === 'fecha' && !dc.created && !dc.fechaVerbatim) {
          const f = parsearFechaTexto(val);
          if (f) {
            if (f.iso) dc.created = f.iso;
            dc.fechaVerbatim = f.verbatim;
            registrarProcedencia(f.iso ? 'dc.created' : 'dc.fechaVerbatim', f.verbatim, 'alta', notaLocal);
            usadas.add(i);
            manejadaPorReglaLocal = true;
            break;
          }
        }
        if (regla.destino === 'tecnica') {
          tecnicasSet.add(val);
          for (const mat of MATERIALES_COMUNES) {
            if (mat.patron.test(val)) {
              materialesSet.add(mat.material);
              if (!dc.type && mat.tipoObjeto) dc.type = mat.tipoObjeto;
            }
          }
          registrarProcedencia('dc.medium', val, 'alta', notaLocal);
          usadas.add(i);
          manejadaPorReglaLocal = true;
          break;
        }
        if (regla.destino === 'observaciones' && !dc.description) {
          dc.description = val;
          registrarProcedencia('dc.description', val, 'alta', notaLocal);
          usadas.add(i);
          manejadaPorReglaLocal = true;
          break;
        }
      }
      if (manejadaPorReglaLocal) continue;

      const valTitulo = extraerValorEtiqueta(
        linea,
        /^(?:t[ií]tulo|obra|pieza|denominaci[oó]n|nombre\s+de\s+la\s+obra)\s*[:=-]?\s*/i,
      );
      if (valTitulo && !dc.title) {
        dc.title = valTitulo;
        registrarProcedencia('dc.title', valTitulo, 'alta');
        usadas.add(i);
        continue;
      }

      const valAutor = extraerValorEtiqueta(
        linea,
        /^(?:autor(?:a|es)?|artista|pintor(?:a)?|escultor(?:a)?|grabador(?:a)?|fot[oó]grafo|creador(?:a)?|fabricante|taller|escuela|atribuido\s+a)\s*[:=-]?\s*/i,
      );
      if (valAutor && (!dc.creator || dc.creator.length === 0)) {
        const creador = parsearCreadorConAnios(valAutor);
        if (creador.nombre) {
          dc.creator = [creador];
          registrarProcedencia('dc.creator', valAutor, 'alta');
          usadas.add(i);
          continue;
        }
      }

      const valTipo = extraerValorEtiqueta(linea, /^(?:tipo(?:\s+de\s+objeto)?|objeto|categor[ií]a|g[eé]nero)\s*[:=-]?\s*/i);
      if (valTipo && !dc.type) {
        dc.type = valTipo.toLowerCase();
        registrarProcedencia('dc.type', valTipo, 'alta');
        usadas.add(i);
        continue;
      }

      const valFecha = extraerValorEtiqueta(
        linea,
        /^(?:fecha(?:\s+de\s+creaci[oó]n)?|a[nñ]o|dataci[oó]n|[eé]poca|per[ií]odo|creado)\s*[:=-]?\s*/i,
      );
      if (valFecha && !dc.created && !dc.fechaVerbatim) {
        const f = parsearFechaTexto(valFecha);
        if (f) {
          if (f.iso) dc.created = f.iso;
          dc.fechaVerbatim = f.verbatim;
          registrarProcedencia(f.iso ? 'dc.created' : 'dc.fechaVerbatim', f.verbatim, 'alta');
          usadas.add(i);
          continue;
        }
      }

      const valTec = extraerValorEtiqueta(linea, /^(?:t[eé]cnica|material(?:es)?|medio|soporte)\s*[:=-]?\s*/i);
      if (valTec) {
        tecnicasSet.add(valTec);
        for (const mat of MATERIALES_COMUNES) {
          if (mat.patron.test(valTec)) {
            materialesSet.add(mat.material);
            if (!dc.type && mat.tipoObjeto) dc.type = mat.tipoObjeto;
          }
        }
        registrarProcedencia('dc.medium', valTec, 'alta');
        usadas.add(i);
        continue;
      }

      const valInsc = extraerValorEtiqueta(linea, /^(?:inscripci[oó]n(?:es)?|firma|marca|sello|leyenda)\s*[:=-]?\s*/i);
      if (valInsc) {
        dc.inscripciones = [...(dc.inscripciones ?? []), { texto: valInsc, idioma: 'es' }];
        registrarProcedencia('dc.inscripciones', valInsc, 'alta');
        usadas.add(i);
        continue;
      }

      const valDesc = extraerValorEtiqueta(linea, /^(?:descripci[oó]n|observaciones|notas?)\s*[:=-]?\s*/i);
      if (valDesc && !dc.description) {
        dc.description = valDesc;
        registrarProcedencia('dc.description', valDesc, 'alta');
        usadas.add(i);
        continue;
      }

      // Dimensiones con o sin etiqueta ("80 x 60 cm")
      const dims = parsearDimensiones(linea);
      if (dims.length > 0) {
        dc.extent = [...(dc.extent ?? []), ...dims];
        registrarProcedencia('dc.extent', linea, 'alta');
        usadas.add(i);
        continue;
      }

      // Detección directa de técnica/material sin etiqueta (muy común en cartelas de sala)
      let detectoMaterial = false;
      for (const mat of MATERIALES_COMUNES) {
        if (mat.patron.test(linea)) {
          materialesSet.add(mat.material);
          if (mat.tecnica) tecnicasSet.add(mat.tecnica);
          if (!dc.type && mat.tipoObjeto) dc.type = mat.tipoObjeto;
          detectoMaterial = true;
        }
      }
      if (detectoMaterial) {
        registrarProcedencia('dc.medium', linea, 'media');
        usadas.add(i);
        continue;
      }

      // Fecha suelta en cartela (ej. "1896" o "ca. 1890")
      if (!usadas.has(i) && !dc.created && !dc.fechaVerbatim && linea.length <= 24) {
        const f = parsearFechaTexto(linea);
        if (f) {
          if (f.iso) dc.created = f.iso;
          dc.fechaVerbatim = f.verbatim;
          registrarProcedencia(f.iso ? 'dc.created' : 'dc.fechaVerbatim', f.verbatim, 'media');
          usadas.add(i);
        }
      }
    }

    if (materialesSet.size > 0) {
      dc.medium = [...materialesSet].map((nombre) => ({ nombre }));
    }
    if (tecnicasSet.size > 0) {
      dc.tecnicas = [...tecnicasSet];
    }

    if (Object.keys(dc).length > 0) {
      camposSugeridos.dc = dc;
    }
  }

  // -------------------------------------------------------------------------
  // 5. Red de seguridad: líneas sin asignar y advertencias útiles
  // -------------------------------------------------------------------------
  const lineasSinAsignar = lineas.filter((_, idx) => !usadas.has(idx));
  const totalCampos = Object.keys(procedenciaPorCampo).length;

  if (textoCompleto.length < 15) {
    advertencias.push(
      'Se detectó muy poco texto en la imagen. Si la ficha es manuscrita o está borrosa, complete los datos manualmente.',
    );
  } else if (totalCampos === 0) {
    advertencias.push(
      'Se leyó texto pero no se reconocieron campos automáticamente. Puede copiar las líneas detectadas en el formulario.',
    );
  }

  if (opciones.confianzaOcr !== undefined && opciones.confianzaOcr < 55) {
    advertencias.push(
      'La confianza de lectura fue baja; revise con cuidado cada campo comparándolo con la foto de la ficha.',
    );
  }

  const confianzaGlobal =
    opciones.confianzaOcr ??
    (totalCampos > 0 ? Math.min(85, 50 + totalCampos * 7) : 0);

  return {
    perfil,
    camposSugeridos,
    procedenciaPorCampo,
    textoCompleto,
    lineasSinAsignar,
    confianzaGlobal: Math.round(confianzaGlobal),
    advertencias,
  };
}
