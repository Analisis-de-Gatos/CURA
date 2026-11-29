/**
 * Módulo unificado de coordenadas geográficas y proyectadas (100 % offline, WGS84).
 *
 * Soporta cuatro formatos de entrada/visualización y convierte siempre a Grados
 * Decimales (DD, WGS84) para Darwin Core (`decimalLatitude` / `decimalLongitude`):
 *  - DD  (Grados decimales):            8.5897, -71.1561  |  8.5897° N, 71.1561° O
 *  - DMM (Grados y minutos decimales):  8° 35.382' N, 71° 09.366' O
 *  - DMS (Grados, minutos y segundos):  8° 35' 22.9" N, 71° 09' 21.9" O
 *  - UTM (Universal Transversa Mercator): 19N 262381 m E 950294 m N
 */

export type FormatoCoordenada = 'dd' | 'dmm' | 'dms' | 'utm';
export type HemisferioLat = 'N' | 'S';
export type HemisferioLon = 'E' | 'O';

export interface CoordenadaDecimal {
  lat: number;
  lon: number;
}

export interface CoordenadaDmm {
  latGrados: number;
  latMinutos: number;
  latHem: HemisferioLat;
  lonGrados: number;
  lonMinutos: number;
  lonHem: HemisferioLon;
}

export interface CoordenadaDms {
  latGrados: number;
  latMinutos: number;
  latSegundos: number;
  latHem: HemisferioLat;
  lonGrados: number;
  lonMinutos: number;
  lonSegundos: number;
  lonHem: HemisferioLon;
}

export interface CoordenadaUtm {
  zona: number;
  hemisferio: 'N' | 'S';
  /** Banda latitudinal MGRS opcional (C–X sin I/O), si venía en el texto. */
  banda?: string;
  este: number;
  norte: number;
}

export interface ResultadoCoordenadasTexto {
  formato: FormatoCoordenada;
  lat: number;
  lon: number;
  verbatim: string;
  utm?: CoordenadaUtm;
}

export interface ResultadoUtmSinZona {
  este: number;
  norte: number;
  verbatim: string;
}

export const ETIQUETAS_FORMATO_COORDENADA: Readonly<Record<FormatoCoordenada, { corto: string; nombre: string; ejemplo: string }>> = {
  dd: { corto: 'DD', nombre: 'Grados decimales', ejemplo: '8.5897, -71.1561' },
  dmm: { corto: 'DMM', nombre: 'Grados y minutos', ejemplo: `8° 35.382' N, 71° 09.366' O` },
  dms: { corto: 'DMS', nombre: 'Grados, min. y seg.', ejemplo: `8° 35' 22.9" N, 71° 09' 21.9" O` },
  utm: { corto: 'UTM', nombre: 'UTM (metros)', ejemplo: '19N 262381 m E 950294 m N' },
};

// ---------------------------------------------------------------------------
// Constantes del elipsoide WGS84
// ---------------------------------------------------------------------------

const WGS84_A = 6378137.0;
const WGS84_F = 1 / 298.257223563;
const WGS84_E2 = WGS84_F * (2 - WGS84_F); // excentricidad^2
const WGS84_EP2 = WGS84_E2 / (1 - WGS84_E2); // segunda excentricidad^2
const UTM_K0 = 0.9996;
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

/** Letras de banda latitudinal MGRS (de -80° a +84°, sin I ni O). */
const BANDAS_MGRS = 'CDEFGHJKLMNPQRSTUVWX';

function redondear(valor: number, decimales = 6): number {
  const factor = 10 ** decimales;
  const r = Math.round(valor * factor) / factor;
  return Object.is(r, -0) ? 0 : r;
}

function esDecimalValido(lat: number, lon: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  );
}

function normalizarHemLon(raw: string): HemisferioLon {
  const u = raw.toUpperCase();
  return u === 'W' || u === 'O' ? 'O' : 'E';
}

/** Determina el hemisferio (N/S) a partir de una letra de hemisferio o banda MGRS. */
export function hemisferioDeLetraUtm(letra: string): 'N' | 'S' | null {
  const u = letra.toUpperCase();
  if (u === 'N') return 'N';
  if (u === 'S') return 'S';
  const idx = BANDAS_MGRS.indexOf(u);
  if (idx < 0) return null;
  // C–M (índices 0..9) están en el hemisferio sur; N–X (índices 10..19) en el norte.
  return idx >= 10 ? 'N' : 'S';
}

// ---------------------------------------------------------------------------
// Conversiones entre formatos (DD ↔ DMM, DMS, UTM)
// ---------------------------------------------------------------------------

export function dmmADecimal(c: CoordenadaDmm): CoordenadaDecimal | null {
  if (
    !Number.isFinite(c.latGrados) ||
    !Number.isFinite(c.latMinutos) ||
    !Number.isFinite(c.lonGrados) ||
    !Number.isFinite(c.lonMinutos)
  ) {
    return null;
  }
  if (c.latGrados < 0 || c.latGrados > 90 || c.latMinutos < 0 || c.latMinutos >= 60) return null;
  if (c.lonGrados < 0 || c.lonGrados > 180 || c.lonMinutos < 0 || c.lonMinutos >= 60) return null;

  const lat = redondear((c.latGrados + c.latMinutos / 60) * (c.latHem === 'S' ? -1 : 1));
  const lon = redondear((c.lonGrados + c.lonMinutos / 60) * (c.lonHem === 'O' ? -1 : 1));
  return esDecimalValido(lat, lon) ? { lat, lon } : null;
}

export function decimalADmm(lat: number, lon: number): CoordenadaDmm {
  const latHem: HemisferioLat = lat < 0 ? 'S' : 'N';
  const lonHem: HemisferioLon = lon < 0 ? 'O' : 'E';

  const absLat = Math.abs(lat);
  let latGrados = Math.floor(absLat);
  let latMinutos = redondear((absLat - latGrados) * 60, 4);
  if (latMinutos >= 60) {
    latGrados += 1;
    latMinutos = 0;
  }

  const absLon = Math.abs(lon);
  let lonGrados = Math.floor(absLon);
  let lonMinutos = redondear((absLon - lonGrados) * 60, 4);
  if (lonMinutos >= 60) {
    lonGrados += 1;
    lonMinutos = 0;
  }

  return { latGrados, latMinutos, latHem, lonGrados, lonMinutos, lonHem };
}

export function dmsADecimal(c: CoordenadaDms): CoordenadaDecimal | null {
  if (
    !Number.isFinite(c.latGrados) ||
    !Number.isFinite(c.latMinutos) ||
    !Number.isFinite(c.latSegundos) ||
    !Number.isFinite(c.lonGrados) ||
    !Number.isFinite(c.lonMinutos) ||
    !Number.isFinite(c.lonSegundos)
  ) {
    return null;
  }
  if (
    c.latGrados < 0 || c.latGrados > 90 ||
    c.latMinutos < 0 || c.latMinutos >= 60 ||
    c.latSegundos < 0 || c.latSegundos >= 60
  ) {
    return null;
  }
  if (
    c.lonGrados < 0 || c.lonGrados > 180 ||
    c.lonMinutos < 0 || c.lonMinutos >= 60 ||
    c.lonSegundos < 0 || c.lonSegundos >= 60
  ) {
    return null;
  }

  const lat = redondear((c.latGrados + c.latMinutos / 60 + c.latSegundos / 3600) * (c.latHem === 'S' ? -1 : 1));
  const lon = redondear((c.lonGrados + c.lonMinutos / 60 + c.lonSegundos / 3600) * (c.lonHem === 'O' ? -1 : 1));
  return esDecimalValido(lat, lon) ? { lat, lon } : null;
}

export function decimalADms(lat: number, lon: number): CoordenadaDms {
  const latHem: HemisferioLat = lat < 0 ? 'S' : 'N';
  const lonHem: HemisferioLon = lon < 0 ? 'O' : 'E';

  const partir = (abs: number) => {
    let g = Math.floor(abs);
    const restoMin = (abs - g) * 60;
    let m = Math.floor(restoMin);
    let s = redondear((restoMin - m) * 60, 2);
    if (s >= 60) {
      s = 0;
      m += 1;
    }
    if (m >= 60) {
      m = 0;
      g += 1;
    }
    return { g, m, s };
  };

  const a = partir(Math.abs(lat));
  const b = partir(Math.abs(lon));
  return {
    latGrados: a.g,
    latMinutos: a.m,
    latSegundos: a.s,
    latHem,
    lonGrados: b.g,
    lonMinutos: b.m,
    lonSegundos: b.s,
    lonHem,
  };
}

/**
 * Convierte coordenadas UTM (WGS84) a latitud/longitud decimal.
 * Fórmulas inversas de la proyección Transversa de Mercator (USGS / Snyder).
 */
export function utmADecimal(c: CoordenadaUtm): CoordenadaDecimal | null {
  if (
    !Number.isInteger(c.zona) ||
    c.zona < 1 ||
    c.zona > 60 ||
    !Number.isFinite(c.este) ||
    !Number.isFinite(c.norte)
  ) {
    return null;
  }
  if (c.este < 100_000 || c.este > 900_000) return null;
  if (c.norte < 0 || c.norte > 10_000_000) return null;

  const x = c.este - 500_000.0;
  const y = c.hemisferio === 'S' ? c.norte - 10_000_000.0 : c.norte;

  const lonOrigen = (c.zona - 1) * 6 - 180 + 3; // meridiano central en grados

  const e1 = (1 - Math.sqrt(1 - WGS84_E2)) / (1 + Math.sqrt(1 - WGS84_E2));
  const M = y / UTM_K0;
  const mu =
    M /
    (WGS84_A *
      (1 -
        WGS84_E2 / 4 -
        (3 * WGS84_E2 ** 2) / 64 -
        (5 * WGS84_E2 ** 3) / 256));

  const phi1 =
    mu +
    ((3 * e1) / 2 - (27 * e1 ** 3) / 32) * Math.sin(2 * mu) +
    ((21 * e1 ** 2) / 16 - (55 * e1 ** 4) / 32) * Math.sin(4 * mu) +
    ((151 * e1 ** 3) / 96) * Math.sin(6 * mu) +
    ((1097 * e1 ** 4) / 512) * Math.sin(8 * mu);

  const sinPhi1 = Math.sin(phi1);
  const cosPhi1 = Math.cos(phi1);
  const tanPhi1 = Math.tan(phi1);

  const N1 = WGS84_A / Math.sqrt(1 - WGS84_E2 * sinPhi1 * sinPhi1);
  const T1 = tanPhi1 * tanPhi1;
  const C1 = WGS84_EP2 * cosPhi1 * cosPhi1;
  const R1 = (WGS84_A * (1 - WGS84_E2)) / Math.pow(1 - WGS84_E2 * sinPhi1 * sinPhi1, 1.5);
  const D = x / (N1 * UTM_K0);

  const latRad =
    phi1 -
    ((N1 * tanPhi1) / R1) *
      ((D * D) / 2 -
        ((5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * WGS84_EP2) * D ** 4) / 24 +
        ((61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * WGS84_EP2 - 3 * C1 * C1) * D ** 6) / 720);

  const lonRad =
    (D -
      ((1 + 2 * T1 + C1) * D ** 3) / 6 +
      ((5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * WGS84_EP2 + 24 * T1 * T1) * D ** 5) / 120) /
    cosPhi1;

  const lat = redondear(latRad * RAD_TO_DEG);
  const lon = redondear(lonOrigen + lonRad * RAD_TO_DEG);
  return esDecimalValido(lat, lon) ? { lat, lon } : null;
}

/**
 * Convierte latitud/longitud decimal (WGS84) a coordenadas UTM.
 * Útil para mostrar/editar en UTM una coordenada ya capturada en decimales.
 */
export function decimalAUtm(lat: number, lon: number): CoordenadaUtm | null {
  if (!esDecimalValido(lat, lon) || lat < -80 || lat > 84) return null;

  const zona = Math.min(60, Math.max(1, Math.floor((lon + 180) / 6) + 1));
  const hemisferio: 'N' | 'S' = lat < 0 ? 'S' : 'N';
  const lonOrigen = (zona - 1) * 6 - 180 + 3;

  const phi = lat * DEG_TO_RAD;
  const lam = lon * DEG_TO_RAD;
  const lam0 = lonOrigen * DEG_TO_RAD;

  const sinPhi = Math.sin(phi);
  const cosPhi = Math.cos(phi);
  const tanPhi = Math.tan(phi);

  const N = WGS84_A / Math.sqrt(1 - WGS84_E2 * sinPhi * sinPhi);
  const T = tanPhi * tanPhi;
  const C = WGS84_EP2 * cosPhi * cosPhi;
  const A = cosPhi * (lam - lam0);

  const M =
    WGS84_A *
    ((1 - WGS84_E2 / 4 - (3 * WGS84_E2 ** 2) / 64 - (5 * WGS84_E2 ** 3) / 256) * phi -
      ((3 * WGS84_E2) / 8 + (3 * WGS84_E2 ** 2) / 32 + (45 * WGS84_E2 ** 3) / 1024) * Math.sin(2 * phi) +
      ((15 * WGS84_E2 ** 2) / 256 + (45 * WGS84_E2 ** 3) / 1024) * Math.sin(4 * phi) -
      ((35 * WGS84_E2 ** 3) / 3072) * Math.sin(6 * phi));

  const este =
    UTM_K0 *
      N *
      (A +
        ((1 - T + C) * A ** 3) / 6 +
        ((5 - 18 * T + T * T + 72 * C - 58 * WGS84_EP2) * A ** 5) / 120) +
    500_000.0;

  let norte =
    UTM_K0 *
    (M +
      N *
        tanPhi *
        ((A * A) / 2 +
          ((5 - T + 9 * C + 4 * C * C) * A ** 4) / 24 +
          ((61 - 58 * T + T * T + 600 * C - 330 * WGS84_EP2) * A ** 6) / 720));

  if (lat < 0) {
    norte += 10_000_000.0;
  }

  return {
    zona,
    hemisferio,
    este: Math.round(este),
    norte: Math.round(norte),
  };
}

// ---------------------------------------------------------------------------
// Formateo legible para `verbatimCoordinates`
// ---------------------------------------------------------------------------

export function formatearDmm(c: CoordenadaDmm): string {
  const mLat = c.latMinutos < 10 ? `0${c.latMinutos}` : String(c.latMinutos);
  const mLon = c.lonMinutos < 10 ? `0${c.lonMinutos}` : String(c.lonMinutos);
  return `${c.latGrados}° ${mLat}' ${c.latHem}, ${c.lonGrados}° ${mLon}' ${c.lonHem}`;
}

export function formatearDms(c: CoordenadaDms): string {
  const mLat = String(c.latMinutos).padStart(2, '0');
  const mLon = String(c.lonMinutos).padStart(2, '0');
  return `${c.latGrados}° ${mLat}' ${c.latSegundos}" ${c.latHem}, ${c.lonGrados}° ${mLon}' ${c.lonSegundos}" ${c.lonHem}`;
}

export function formatearUtm(c: CoordenadaUtm): string {
  const sufijo = c.banda ?? c.hemisferio;
  return `${c.zona}${sufijo} ${Math.round(c.este)} m E ${Math.round(c.norte)} m N`;
}

// ---------------------------------------------------------------------------
// Parser unificado de texto (OCR + entrada libre en el formulario)
// ---------------------------------------------------------------------------

function aNumero(raw: string): number {
  return Number(raw.replace(',', '.'));
}

export interface OpcionesParseoCoordenadas {
  /**
   * En modo estricto (por defecto, pensado para líneas de OCR) evita confundir
   * pares numéricos genéricos con coordenadas decimales sin etiqueta.
   */
  estricto?: boolean;
}

/**
 * Intenta reconocer y convertir a WGS84 decimal una coordenada escrita en
 * cualquiera de los cuatro formatos: DMS, DMM, UTM (con zona) o DD.
 */
export function parsearCoordenadasTexto(
  texto: string,
  opciones: OpcionesParseoCoordenadas = {},
): ResultadoCoordenadasTexto | null {
  const estricto = opciones.estricto ?? true;
  const limpio = texto.trim();
  if (!limpio) return null;

  // 1a. DMS con hemisferio al final: 8° 35' 22.9" N, 71° 09' 21.9" O (segundos opcionales)
  const reDmsFinal =
    /(\d{1,2})\s*[°º]\s*(\d{1,2})\s*['’′]\s*(?:(\d{1,2}(?:[.,]\d+)?)\s*["”″]?)?\s*([NS])\s*[,;/\s]+\s*(\d{1,3})\s*[°º]\s*(\d{1,2})\s*['’′]\s*(?:(\d{1,2}(?:[.,]\d+)?)\s*["”″]?)?\s*([EWO])/i;
  const mDmsFinal = reDmsFinal.exec(limpio);
  if (mDmsFinal) {
    const dec = dmsADecimal({
      latGrados: Number(mDmsFinal[1]),
      latMinutos: Number(mDmsFinal[2]),
      latSegundos: mDmsFinal[3] ? aNumero(mDmsFinal[3]) : 0,
      latHem: mDmsFinal[4]!.toUpperCase() as HemisferioLat,
      lonGrados: Number(mDmsFinal[5]),
      lonMinutos: Number(mDmsFinal[6]),
      lonSegundos: mDmsFinal[7] ? aNumero(mDmsFinal[7]) : 0,
      lonHem: normalizarHemLon(mDmsFinal[8]!),
    });
    if (dec) {
      return { formato: 'dms', lat: dec.lat, lon: dec.lon, verbatim: mDmsFinal[0].trim() };
    }
  }

  // 1b. DMS con hemisferio al inicio: N 8° 35' 22.9", O 71° 09' 21.9"
  const reDmsInicio =
    /\b([NS])\s*(\d{1,2})\s*[°º]\s*(\d{1,2})\s*['’′]\s*(?:(\d{1,2}(?:[.,]\d+)?)\s*["”″]?)?\s*[,;/\s]+\s*([EWO])\s*(\d{1,3})\s*[°º]\s*(\d{1,2})\s*['’′]\s*(?:(\d{1,2}(?:[.,]\d+)?)\s*["”″]?)?/i;
  const mDmsInicio = reDmsInicio.exec(limpio);
  if (mDmsInicio) {
    const dec = dmsADecimal({
      latHem: mDmsInicio[1]!.toUpperCase() as HemisferioLat,
      latGrados: Number(mDmsInicio[2]),
      latMinutos: Number(mDmsInicio[3]),
      latSegundos: mDmsInicio[4] ? aNumero(mDmsInicio[4]) : 0,
      lonHem: normalizarHemLon(mDmsInicio[5]!),
      lonGrados: Number(mDmsInicio[6]),
      lonMinutos: Number(mDmsInicio[7]),
      lonSegundos: mDmsInicio[8] ? aNumero(mDmsInicio[8]) : 0,
    });
    if (dec) {
      return { formato: 'dms', lat: dec.lat, lon: dec.lon, verbatim: mDmsInicio[0].trim() };
    }
  }

  // 2a. DMM / DM con hemisferio al final: 8° 35.382' N, 71° 09.366' O
  const reDmmFinal =
    /(\d{1,2})\s*[°º]\s*(\d{1,2}[.,]\d+)\s*['’′]?\s*([NS])\s*[,;/\s]+\s*(\d{1,3})\s*[°º]\s*(\d{1,2}[.,]\d+)\s*['’′]?\s*([EWO])/i;
  const mDmmFinal = reDmmFinal.exec(limpio);
  if (mDmmFinal) {
    const dec = dmmADecimal({
      latGrados: Number(mDmmFinal[1]),
      latMinutos: aNumero(mDmmFinal[2]!),
      latHem: mDmmFinal[3]!.toUpperCase() as HemisferioLat,
      lonGrados: Number(mDmmFinal[4]),
      lonMinutos: aNumero(mDmmFinal[5]!),
      lonHem: normalizarHemLon(mDmmFinal[6]!),
    });
    if (dec) {
      return { formato: 'dmm', lat: dec.lat, lon: dec.lon, verbatim: mDmmFinal[0].trim() };
    }
  }

  // 2b. DMM / DM con hemisferio al inicio: N 8° 35.382', O 71° 09.366'
  const reDmmInicio =
    /\b([NS])\s*(\d{1,2})\s*[°º]\s*(\d{1,2}[.,]\d+)\s*['’′]?\s*[,;/\s]+\s*([EWO])\s*(\d{1,3})\s*[°º]\s*(\d{1,2}[.,]\d+)\s*['’′]?/i;
  const mDmmInicio = reDmmInicio.exec(limpio);
  if (mDmmInicio) {
    const dec = dmmADecimal({
      latHem: mDmmInicio[1]!.toUpperCase() as HemisferioLat,
      latGrados: Number(mDmmInicio[2]),
      latMinutos: aNumero(mDmmInicio[3]!),
      lonHem: normalizarHemLon(mDmmInicio[4]!),
      lonGrados: Number(mDmmInicio[5]),
      lonMinutos: aNumero(mDmmInicio[6]!),
    });
    if (dec) {
      return { formato: 'dmm', lat: dec.lat, lon: dec.lon, verbatim: mDmmInicio[0].trim() };
    }
  }

  // 3. UTM con zona y hemisferio/banda:
  //    "19N 262381 m E 950294 m N" | "UTM 19P 262381 E 950294 N" | "Zona 19N 262381-950294"
  const reUtm =
    /(?:(?:coord(?:enadas|\.)?\s*)?(?:utm\s*[:.-]?\s*)?(?:zona\s*)?)?\b([0-5]?\d|60)\s*([C-HJ-NP-X])\b[\s,;:/-]*(?:E\s*[:=]?\s*)?(\d{6}(?:[.,]\d+)?)\s*(?:m\.?\s*)?(?:E\b)?[\s,;:/-]+(?:N\s*[:=]?\s*)?(\d{6,7}(?:[.,]\d+)?)\s*(?:m\.?\s*)?(?:N\b)?/i;
  const mUtm = reUtm.exec(limpio);
  if (mUtm) {
    const zona = Number(mUtm[1]);
    const letra = mUtm[2]!.toUpperCase();
    const hemisferio = hemisferioDeLetraUtm(letra);
    const este = aNumero(mUtm[3]!);
    const norte = aNumero(mUtm[4]!);
    if (hemisferio) {
      const utm: CoordenadaUtm = {
        zona,
        hemisferio,
        ...(letra !== 'N' && letra !== 'S' ? { banda: letra } : {}),
        este,
        norte,
      };
      const dec = utmADecimal(utm);
      if (dec) {
        return { formato: 'utm', lat: dec.lat, lon: dec.lon, verbatim: mUtm[0].trim(), utm };
      }
    }
  }

  // 4a. DD con símbolo de grado y/o hemisferio al final: 8.5897° N, 71.1561° O
  const reDdHemFinal =
    /(\d{1,2}[.,]\d{2,})\s*[°º]?\s*([NS])\s*[,;/\s]+\s*(\d{1,3}[.,]\d{2,})\s*[°º]?\s*([EWO])\b/i;
  const mDdHemFinal = reDdHemFinal.exec(limpio);
  if (mDdHemFinal) {
    const lat = redondear(aNumero(mDdHemFinal[1]!) * (mDdHemFinal[2]!.toUpperCase() === 'S' ? -1 : 1));
    const lon = redondear(aNumero(mDdHemFinal[3]!) * (normalizarHemLon(mDdHemFinal[4]!) === 'O' ? -1 : 1));
    if (esDecimalValido(lat, lon)) {
      return { formato: 'dd', lat, lon, verbatim: mDdHemFinal[0].trim() };
    }
  }

  // 4b. DD con hemisferio al inicio: N 8.5897°, O 71.1561°
  const reDdHemInicio =
    /\b([NS])\s*(\d{1,2}[.,]\d{2,})\s*[°º]?\s*[,;/\s]+\s*([EWO])\s*(\d{1,3}[.,]\d{2,})\s*[°º]?/i;
  const mDdHemInicio = reDdHemInicio.exec(limpio);
  if (mDdHemInicio) {
    const lat = redondear(aNumero(mDdHemInicio[2]!) * (mDdHemInicio[1]!.toUpperCase() === 'S' ? -1 : 1));
    const lon = redondear(aNumero(mDdHemInicio[4]!) * (normalizarHemLon(mDdHemInicio[3]!) === 'O' ? -1 : 1));
    if (esDecimalValido(lat, lon)) {
      return { formato: 'dd', lat, lon, verbatim: mDdHemInicio[0].trim() };
    }
  }

  // 5. DD etiquetado: Lat: 8.5897, Lon: -71.1561
  const reDdEtiquetado =
    /lat(?:itud)?\.?\s*[:=]?\s*([+-]?\d{1,2}[.,]\d{2,})\s*[,;/\s]+\s*lon(?:g|gitud)?\.?\s*[:=]?\s*([+-]?\d{1,3}[.,]\d{2,})/i;
  const mDdEtiq = reDdEtiquetado.exec(limpio);
  if (mDdEtiq) {
    const lat = aNumero(mDdEtiq[1]!);
    const lon = aNumero(mDdEtiq[2]!);
    if (esDecimalValido(lat, lon)) {
      return { formato: 'dd', lat, lon, verbatim: mDdEtiq[0].trim() };
    }
  }

  // 6. DD sin etiqueta: "8.5897, -71.1561" o "Coord: 8.5897, -71.1561"
  const reDdConPrefijo =
    /(?:coord(?:enadas|\.)?|gps|posici[oó]n)\s*[:=-]?\s*([+-]?\d{1,2}[.,]\d{2,})\s*[,;/\s]+\s*([+-]?\d{1,3}[.,]\d{2,})/i;
  const mDdPref = reDdConPrefijo.exec(limpio);
  if (mDdPref) {
    const lat = aNumero(mDdPref[1]!);
    const lon = aNumero(mDdPref[2]!);
    if (esDecimalValido(lat, lon)) {
      return { formato: 'dd', lat, lon, verbatim: mDdPref[0].trim() };
    }
  }

  // Par suelto: en modo estricto exigimos que sea toda la línea y tenga >= 3 decimales o signo explícito
  const reDdParSuelto = estricto
    ? /^([+-]?\d{1,2}[.,]\d{3,})\s*[,;/]\s*([+-]?\d{1,3}[.,]\d{3,})$/
    : /^([+-]?\d{1,2}(?:[.,]\d+)?)\s*[,;/\s]+\s*([+-]?\d{1,3}(?:[.,]\d+)?)$/;
  const mDdSuelto = reDdParSuelto.exec(limpio);
  if (mDdSuelto) {
    const lat = aNumero(mDdSuelto[1]!);
    const lon = aNumero(mDdSuelto[2]!);
    if (esDecimalValido(lat, lon) && !(lat === 0 && lon === 0)) {
      return { formato: 'dd', lat, lon, verbatim: mDdSuelto[0].trim() };
    }
  }

  return null;
}

/**
 * Detecta coordenadas UTM cuando falta la zona (p. ej. "Coord UTM. 367964-1018814").
 * No inventa la zona: devuelve Este y Norte para que el usuario confirme la zona en el formulario.
 */
export function parsearUtmSinZona(texto: string): ResultadoUtmSinZona | null {
  const m =
    /(?:coord(?:enadas|\.)?\s*)?utm\s*[:.-]?\s*(?:E\s*[:=]?\s*)?(\d{6}(?:[.,]\d+)?)\s*(?:m\.?\s*)?(?:E\b)?[\s,;:/-]+(?:N\s*[:=]?\s*)?(\d{6,7}(?:[.,]\d+)?)\s*(?:m\.?\s*)?(?:N\b)?/i.exec(
      texto,
    );
  if (!m) return null;
  const este = aNumero(m[1]!);
  const norte = aNumero(m[2]!);
  if (este < 100_000 || este > 900_000 || norte < 0 || norte > 10_000_000) return null;
  return {
    este,
    norte,
    verbatim: m[0].trim(),
  };
}
