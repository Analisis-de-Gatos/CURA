/**
 * Módulo visual unificado de coordenadas para `PasoDatos`.
 * Permite elegir el sistema de entrada (DD, DMM, DMS o UTM), convierte en vivo
 * a WGS84 decimal (`dwc:decimalLatitude` / `dwc:decimalLongitude`), conserva el
 * texto original (`dwc:verbatimCoordinates`) y ofrece sugerencias revisables
 * cuando la ficha o el OCR traen coordenadas en texto libre o UTM sin zona.
 */
import { useState } from 'react';
import {
  ETIQUETAS_FORMATO_COORDENADA,
  decimalADmm,
  decimalADms,
  decimalAUtm,
  dmmADecimal,
  dmsADecimal,
  formatearDmm,
  formatearDms,
  formatearUtm,
  parsearCoordenadasTexto,
  parsearUtmSinZona,
  utmADecimal,
  type FormatoCoordenada,
  type HemisferioLat,
  type HemisferioLon,
} from '../../schema/index.ts';
import { Boton, CLASE_ENTRADA } from '../componentes/basicos.tsx';
import { useEdicionActual } from './edicion.tsx';
import type { RutaCampo } from './rutas.ts';

const FORMATOS: readonly FormatoCoordenada[] = ['dd', 'dmm', 'dms', 'utm'];

interface BorradorDmm {
  latGrados: string;
  latMinutos: string;
  latHem: HemisferioLat;
  lonGrados: string;
  lonMinutos: string;
  lonHem: HemisferioLon;
}

interface BorradorDms {
  latGrados: string;
  latMinutos: string;
  latSegundos: string;
  latHem: HemisferioLat;
  lonGrados: string;
  lonMinutos: string;
  lonSegundos: string;
  lonHem: HemisferioLon;
}

interface BorradorUtm {
  zona: string;
  hemisferio: 'N' | 'S';
  este: string;
  norte: string;
}

const DMM_VACIO: BorradorDmm = {
  latGrados: '',
  latMinutos: '',
  latHem: 'N',
  lonGrados: '',
  lonMinutos: '',
  lonHem: 'O',
};

const DMS_VACIO: BorradorDms = {
  latGrados: '',
  latMinutos: '',
  latSegundos: '',
  latHem: 'N',
  lonGrados: '',
  lonMinutos: '',
  lonSegundos: '',
  lonHem: 'O',
};

const UTM_VACIO: BorradorUtm = {
  zona: '',
  hemisferio: 'N',
  este: '',
  norte: '',
};

function numONull(s: string): number | null {
  const limpio = s.trim().replace(',', '.');
  if (!limpio) return null;
  const n = Number(limpio);
  return Number.isFinite(n) ? n : null;
}

function borradorDmmDesdeDecimal(lat: number, lon: number): BorradorDmm {
  const c = decimalADmm(lat, lon);
  return {
    latGrados: String(c.latGrados),
    latMinutos: String(c.latMinutos),
    latHem: c.latHem,
    lonGrados: String(c.lonGrados),
    lonMinutos: String(c.lonMinutos),
    lonHem: c.lonHem,
  };
}

function borradorDmsDesdeDecimal(lat: number, lon: number): BorradorDms {
  const c = decimalADms(lat, lon);
  return {
    latGrados: String(c.latGrados),
    latMinutos: String(c.latMinutos),
    latSegundos: String(c.latSegundos),
    latHem: c.latHem,
    lonGrados: String(c.lonGrados),
    lonMinutos: String(c.lonMinutos),
    lonSegundos: String(c.lonSegundos),
    lonHem: c.lonHem,
  };
}

function borradorUtmDesdeDecimal(lat: number, lon: number): BorradorUtm {
  const c = decimalAUtm(lat, lon);
  if (!c) return UTM_VACIO;
  return {
    zona: String(c.zona),
    hemisferio: c.hemisferio,
    este: String(c.este),
    norte: String(c.norte),
  };
}

function formatoInicial(verbatim: unknown): FormatoCoordenada {
  if (typeof verbatim !== 'string' || !verbatim.trim()) return 'dd';
  const parsed = parsearCoordenadasTexto(verbatim, { estricto: false });
  if (parsed) return parsed.formato;
  if (parsearUtmSinZona(verbatim)) return 'utm';
  return 'dd';
}

export function CampoCoordenadas() {
  const e = useEdicionActual();
  const lat = e.valor(['dwc', 'decimalLatitude']);
  const lon = e.valor(['dwc', 'decimalLongitude']);
  const verbatimVal = e.valor(['dwc', 'verbatimCoordinates']);
  const verbatim = typeof verbatimVal === 'string' ? verbatimVal : '';

  const tieneDecimales = typeof lat === 'number' && typeof lon === 'number';
  const errorLat = e.errorDe(['dwc', 'decimalLatitude']);
  const errorLon = e.errorDe(['dwc', 'decimalLongitude']);
  const decimalesValidos =
    tieneDecimales &&
    !errorLat &&
    !errorLon &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180;

  const [formato, setFormato] = useState<FormatoCoordenada>(() => formatoInicial(verbatim));
  const [dmm, setDmm] = useState<BorradorDmm>(() => (decimalesValidos ? borradorDmmDesdeDecimal(lat, lon) : DMM_VACIO));
  const [dms, setDms] = useState<BorradorDms>(() => (decimalesValidos ? borradorDmsDesdeDecimal(lat, lon) : DMS_VACIO));
  const [utm, setUtm] = useState<BorradorUtm>(() => {
    if (decimalesValidos) return borradorUtmDesdeDecimal(lat, lon);
    const sinZona = verbatim ? parsearUtmSinZona(verbatim) : null;
    if (sinZona) {
      return { zona: '', hemisferio: 'N', este: String(Math.round(sinZona.este)), norte: String(Math.round(sinZona.norte)) };
    }
    return UTM_VACIO;
  });

  const utmZonaVal = utm.zona.trim() !== '' ? numONull(utm.zona) : undefined;
  const utmEsteVal = utm.este.trim() !== '' ? numONull(utm.este) : undefined;
  const utmNorteVal = utm.norte.trim() !== '' ? numONull(utm.norte) : undefined;
  const utmZonaInvalida =
    utmZonaVal !== undefined && (utmZonaVal === null || !Number.isInteger(utmZonaVal) || utmZonaVal < 1 || utmZonaVal > 60);
  const utmEsteInvalido =
    utmEsteVal !== undefined && (utmEsteVal === null || utmEsteVal < 100_000 || utmEsteVal > 900_000);
  const utmNorteInvalido =
    utmNorteVal !== undefined && (utmNorteVal === null || utmNorteVal < 0 || utmNorteVal > 10_000_000);

  const erroresFormato: string[] = [];
  if (formato === 'utm') {
    if (utmZonaInvalida) erroresFormato.push('La zona UTM debe ser un número entero entre 1 y 60.');
    if (utmEsteInvalido) erroresFormato.push('La coordenada Este (m E) debe estar entre 100 000 y 900 000 m.');
    if (utmNorteInvalido) erroresFormato.push('La coordenada Norte (m N) debe estar entre 0 y 10 000 000 m.');
  } else if (formato === 'dmm') {
    const lg = dmm.latGrados.trim() !== '' ? numONull(dmm.latGrados) : undefined;
    const lm = dmm.latMinutos.trim() !== '' ? numONull(dmm.latMinutos) : undefined;
    const og = dmm.lonGrados.trim() !== '' ? numONull(dmm.lonGrados) : undefined;
    const om = dmm.lonMinutos.trim() !== '' ? numONull(dmm.lonMinutos) : undefined;
    if (lg !== undefined && (lg === null || lg < 0 || lg > 90)) erroresFormato.push('Los grados de latitud deben estar entre 0 y 90.');
    if (og !== undefined && (og === null || og < 0 || og > 180)) erroresFormato.push('Los grados de longitud deben estar entre 0 y 180.');
    if ((lm !== undefined && (lm === null || lm < 0 || lm >= 60)) || (om !== undefined && (om === null || om < 0 || om >= 60))) {
      erroresFormato.push('Los minutos deben estar entre 0 y 59.9999.');
    }
  } else if (formato === 'dms') {
    const lg = dms.latGrados.trim() !== '' ? numONull(dms.latGrados) : undefined;
    const lm = dms.latMinutos.trim() !== '' ? numONull(dms.latMinutos) : undefined;
    const ls = dms.latSegundos.trim() !== '' ? numONull(dms.latSegundos) : undefined;
    const og = dms.lonGrados.trim() !== '' ? numONull(dms.lonGrados) : undefined;
    const om = dms.lonMinutos.trim() !== '' ? numONull(dms.lonMinutos) : undefined;
    const os = dms.lonSegundos.trim() !== '' ? numONull(dms.lonSegundos) : undefined;
    if (lg !== undefined && (lg === null || lg < 0 || lg > 90)) erroresFormato.push('Los grados de latitud deben estar entre 0 y 90.');
    if (og !== undefined && (og === null || og < 0 || og > 180)) erroresFormato.push('Los grados de longitud deben estar entre 0 y 180.');
    if ((lm !== undefined && (lm === null || lm < 0 || lm >= 60)) || (om !== undefined && (om === null || om < 0 || om >= 60))) {
      erroresFormato.push('Los minutos deben estar entre 0 y 59.');
    }
    if ((ls !== undefined && (ls === null || ls < 0 || ls >= 60)) || (os !== undefined && (os === null || os < 0 || os >= 60))) {
      erroresFormato.push('Los segundos deben estar entre 0 y 59.99.');
    }
  }

  const sugerenciaTexto = verbatim.trim() ? parsearCoordenadasTexto(verbatim, { estricto: false }) : null;
  const difiereDeActual =
    sugerenciaTexto !== null &&
    (!decimalesValidos ||
      Math.abs(sugerenciaTexto.lat - lat) > 0.00002 ||
      Math.abs(sugerenciaTexto.lon - lon) > 0.00002);

  const utmSinZona = !sugerenciaTexto && !decimalesValidos && verbatim.trim() ? parsearUtmSinZona(verbatim) : null;

  function seleccionarFormato(nuevo: FormatoCoordenada) {
    setFormato(nuevo);
    if (decimalesValidos) {
      if (nuevo === 'dmm') setDmm(borradorDmmDesdeDecimal(lat, lon));
      if (nuevo === 'dms') setDms(borradorDmsDesdeDecimal(lat, lon));
      if (nuevo === 'utm') setUtm(borradorUtmDesdeDecimal(lat, lon));
    } else if (nuevo === 'utm' && utmSinZona) {
      setUtm((prev) => ({
        ...prev,
        este: String(Math.round(utmSinZona.este)),
        norte: String(Math.round(utmSinZona.norte)),
      }));
    }
  }

  function guardarDecimal(nuevoLat: number | undefined, nuevoLon: number | undefined, nuevoVerbatim?: string) {
    const cambios: [RutaCampo, unknown][] = [
      [['dwc', 'decimalLatitude'], nuevoLat],
      [['dwc', 'decimalLongitude'], nuevoLon],
    ];
    if (nuevoLat !== undefined && nuevoLon !== undefined) {
      cambios.push([['dwc', 'geodeticDatum'], 'WGS84']);
    }
    if (nuevoVerbatim !== undefined) {
      cambios.push([['dwc', 'verbatimCoordinates'], nuevoVerbatim]);
    }
    e.cambiarVarios(cambios);
  }

  function actualizarDmm(parcial: Partial<BorradorDmm>) {
    const next = { ...dmm, ...parcial };
    setDmm(next);
    const lg = numONull(next.latGrados);
    const lm = numONull(next.latMinutos);
    const og = numONull(next.lonGrados);
    const om = numONull(next.lonMinutos);
    if (lg !== null && lm !== null && og !== null && om !== null) {
      const datos = {
        latGrados: lg,
        latMinutos: lm,
        latHem: next.latHem,
        lonGrados: og,
        lonMinutos: om,
        lonHem: next.lonHem,
      };
      const dec = dmmADecimal(datos);
      if (dec) guardarDecimal(dec.lat, dec.lon, formatearDmm(datos));
    }
  }

  function actualizarDms(parcial: Partial<BorradorDms>) {
    const next = { ...dms, ...parcial };
    setDms(next);
    const lg = numONull(next.latGrados);
    const lm = numONull(next.latMinutos);
    const ls = next.latSegundos.trim() === '' ? 0 : numONull(next.latSegundos);
    const og = numONull(next.lonGrados);
    const om = numONull(next.lonMinutos);
    const os = next.lonSegundos.trim() === '' ? 0 : numONull(next.lonSegundos);
    if (lg !== null && lm !== null && ls !== null && og !== null && om !== null && os !== null) {
      const datos = {
        latGrados: lg,
        latMinutos: lm,
        latSegundos: ls,
        latHem: next.latHem,
        lonGrados: og,
        lonMinutos: om,
        lonSegundos: os,
        lonHem: next.lonHem,
      };
      const dec = dmsADecimal(datos);
      if (dec) guardarDecimal(dec.lat, dec.lon, formatearDms(datos));
    }
  }

  function actualizarUtm(parcial: Partial<BorradorUtm>) {
    const next = { ...utm, ...parcial };
    setUtm(next);
    const zona = numONull(next.zona);
    const este = numONull(next.este);
    const norte = numONull(next.norte);
    if (zona !== null && este !== null && norte !== null) {
      const datos = { zona: Math.trunc(zona), hemisferio: next.hemisferio, este, norte };
      const dec = utmADecimal(datos);
      if (dec) guardarDecimal(dec.lat, dec.lon, formatearUtm(datos));
    }
  }

  function aceptarSugerencia() {
    if (!sugerenciaTexto) return;
    const fichaId = e.registro.archivos.find((a) => a.rol === 'ficha' || a.rol === 'etiqueta')?.id;
    const etiqueta = ETIQUETAS_FORMATO_COORDENADA[sugerenciaTexto.formato].corto;
    const proc = {
      valorVerbatim: verbatim,
      metodo: 'transcripcion_manual' as const,
      nota: `Convertido desde ${etiqueta}.`,
      ...(fichaId ? { archivoFuenteId: fichaId } : {}),
    };
    e.cambiarVarios([
      [['dwc', 'decimalLatitude'], sugerenciaTexto.lat],
      [['dwc', 'decimalLongitude'], sugerenciaTexto.lon],
      [['dwc', 'geodeticDatum'], 'WGS84'],
      [['procedencia', 'porCampo', 'dwc.decimalLatitude'], proc],
      [['procedencia', 'porCampo', 'dwc.decimalLongitude'], proc],
    ]);
    setFormato(sugerenciaTexto.formato);
    setDmm(borradorDmmDesdeDecimal(sugerenciaTexto.lat, sugerenciaTexto.lon));
    setDms(borradorDmsDesdeDecimal(sugerenciaTexto.lat, sugerenciaTexto.lon));
    setUtm(borradorUtmDesdeDecimal(sugerenciaTexto.lat, sugerenciaTexto.lon));
  }

  function completarZonaUtm() {
    if (!utmSinZona) return;
    setFormato('utm');
    setUtm({
      zona: utm.zona || '',
      hemisferio: utm.hemisferio,
      este: String(Math.round(utmSinZona.este)),
      norte: String(Math.round(utmSinZona.norte)),
    });
  }

  function limpiarCoordenadas() {
    e.cambiarVarios([
      [['dwc', 'decimalLatitude'], undefined],
      [['dwc', 'decimalLongitude'], undefined],
    ]);
    setDmm(DMM_VACIO);
    setDms(DMS_VACIO);
    setUtm(UTM_VACIO);
  }

  const infoFormato = ETIQUETAS_FORMATO_COORDENADA[formato];

  return (
    <fieldset className="space-y-3 rounded-lg border border-borde bg-papel/45 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <legend className="flex flex-wrap items-baseline gap-x-2 text-sm font-semibold text-tinta">
          <span>Coordenadas</span>
          <span className="font-mono text-[11px] font-normal text-tinta-suave/80">
            dwc:decimalLatitude · dwc:decimalLongitude
          </span>
        </legend>

        <div role="tablist" aria-label="Formato de coordenadas" className="flex flex-wrap gap-1">
          {FORMATOS.map((f) => {
            const activo = formato === f;
            const meta = ETIQUETAS_FORMATO_COORDENADA[f];
            return (
              <button
                key={f}
                type="button"
                role="tab"
                aria-selected={activo}
                title={`${meta.nombre} (${meta.ejemplo})`}
                onClick={() => seleccionarFormato(f)}
                className={`min-h-8 cursor-pointer rounded-md border px-2.5 font-mono text-xs font-medium transition-colors ${
                  activo
                    ? 'border-herbario bg-herbario text-papel'
                    : 'border-borde bg-marfil text-tinta-suave hover:border-borde-fuerte hover:text-tinta'
                }`}
              >
                {meta.corto}
              </button>
            );
          })}
        </div>
      </div>

      <p className="text-[13px] text-tinta-suave">
        Formato activo: <strong className="font-medium text-tinta">{infoFormato.nombre}</strong>{' '}
        <span className="font-mono text-xs">(p. ej. {infoFormato.ejemplo})</span>. Se guarda siempre en WGS84 decimal.
      </p>

      {/* Campos según el formato seleccionado */}
      {formato === 'dd' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1">
            <span className="block text-xs font-semibold text-tinta-suave">Latitud decimal (-90 a 90)</span>
            <input
              type="number"
              inputMode="decimal"
              step="any"
              placeholder="8.5897"
              aria-invalid={Boolean(errorLat) || undefined}
              className={`${CLASE_ENTRADA} font-mono`}
              value={typeof lat === 'number' ? lat : ''}
              onChange={(ev) => {
                const v = ev.target.value === '' ? undefined : Number(ev.target.value);
                guardarDecimal(v, typeof lon === 'number' ? lon : undefined);
              }}
            />
          </label>
          <label className="space-y-1">
            <span className="block text-xs font-semibold text-tinta-suave">Longitud decimal (-180 a 180)</span>
            <input
              type="number"
              inputMode="decimal"
              step="any"
              placeholder="-71.1561"
              aria-invalid={Boolean(errorLon) || undefined}
              className={`${CLASE_ENTRADA} font-mono`}
              value={typeof lon === 'number' ? lon : ''}
              onChange={(ev) => {
                const v = ev.target.value === '' ? undefined : Number(ev.target.value);
                guardarDecimal(typeof lat === 'number' ? lat : undefined, v);
              }}
            />
          </label>
        </div>
      )}

      {formato === 'dmm' && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-[1fr_1.4fr_auto] items-end gap-2">
            <label className="space-y-1">
              <span className="block text-xs font-semibold text-tinta-suave">Lat. grados (°)</span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={90}
                placeholder="8"
                className={`${CLASE_ENTRADA} font-mono`}
                value={dmm.latGrados}
                onChange={(ev) => actualizarDmm({ latGrados: ev.target.value })}
              />
            </label>
            <label className="space-y-1">
              <span className="block text-xs font-semibold text-tinta-suave">Minutos decimales (&apos;)</span>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min={0}
                max={59.9999}
                placeholder="35.382"
                className={`${CLASE_ENTRADA} font-mono`}
                value={dmm.latMinutos}
                onChange={(ev) => actualizarDmm({ latMinutos: ev.target.value })}
              />
            </label>
            <label className="space-y-1">
              <span className="block text-xs font-semibold text-tinta-suave">Hem.</span>
              <select
                className={`${CLASE_ENTRADA} font-mono`}
                value={dmm.latHem}
                onChange={(ev) => actualizarDmm({ latHem: ev.target.value as HemisferioLat })}
              >
                <option value="N">N</option>
                <option value="S">S</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-[1fr_1.4fr_auto] items-end gap-2">
            <label className="space-y-1">
              <span className="block text-xs font-semibold text-tinta-suave">Lon. grados (°)</span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={180}
                placeholder="71"
                className={`${CLASE_ENTRADA} font-mono`}
                value={dmm.lonGrados}
                onChange={(ev) => actualizarDmm({ lonGrados: ev.target.value })}
              />
            </label>
            <label className="space-y-1">
              <span className="block text-xs font-semibold text-tinta-suave">Minutos decimales (&apos;)</span>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min={0}
                max={59.9999}
                placeholder="9.366"
                className={`${CLASE_ENTRADA} font-mono`}
                value={dmm.lonMinutos}
                onChange={(ev) => actualizarDmm({ lonMinutos: ev.target.value })}
              />
            </label>
            <label className="space-y-1">
              <span className="block text-xs font-semibold text-tinta-suave">Hem.</span>
              <select
                className={`${CLASE_ENTRADA} font-mono`}
                value={dmm.lonHem}
                onChange={(ev) => actualizarDmm({ lonHem: ev.target.value as HemisferioLon })}
              >
                <option value="O">O / W</option>
                <option value="E">E</option>
              </select>
            </label>
          </div>
        </div>
      )}

      {formato === 'dms' && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-[1fr_1fr_1.2fr_auto] items-end gap-2">
            <label className="space-y-1">
              <span className="block text-xs font-semibold text-tinta-suave">Lat. °</span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={90}
                placeholder="8"
                className={`${CLASE_ENTRADA} font-mono`}
                value={dms.latGrados}
                onChange={(ev) => actualizarDms({ latGrados: ev.target.value })}
              />
            </label>
            <label className="space-y-1">
              <span className="block text-xs font-semibold text-tinta-suave">Min. &apos;</span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={59}
                placeholder="35"
                className={`${CLASE_ENTRADA} font-mono`}
                value={dms.latMinutos}
                onChange={(ev) => actualizarDms({ latMinutos: ev.target.value })}
              />
            </label>
            <label className="space-y-1">
              <span className="block text-xs font-semibold text-tinta-suave">Seg. &quot;</span>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min={0}
                max={59.99}
                placeholder="22.9"
                className={`${CLASE_ENTRADA} font-mono`}
                value={dms.latSegundos}
                onChange={(ev) => actualizarDms({ latSegundos: ev.target.value })}
              />
            </label>
            <label className="space-y-1">
              <span className="block text-xs font-semibold text-tinta-suave">Hem.</span>
              <select
                className={`${CLASE_ENTRADA} font-mono`}
                value={dms.latHem}
                onChange={(ev) => actualizarDms({ latHem: ev.target.value as HemisferioLat })}
              >
                <option value="N">N</option>
                <option value="S">S</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-[1fr_1fr_1.2fr_auto] items-end gap-2">
            <label className="space-y-1">
              <span className="block text-xs font-semibold text-tinta-suave">Lon. °</span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={180}
                placeholder="71"
                className={`${CLASE_ENTRADA} font-mono`}
                value={dms.lonGrados}
                onChange={(ev) => actualizarDms({ lonGrados: ev.target.value })}
              />
            </label>
            <label className="space-y-1">
              <span className="block text-xs font-semibold text-tinta-suave">Min. &apos;</span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={59}
                placeholder="9"
                className={`${CLASE_ENTRADA} font-mono`}
                value={dms.lonMinutos}
                onChange={(ev) => actualizarDms({ lonMinutos: ev.target.value })}
              />
            </label>
            <label className="space-y-1">
              <span className="block text-xs font-semibold text-tinta-suave">Seg. &quot;</span>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min={0}
                max={59.99}
                placeholder="21.9"
                className={`${CLASE_ENTRADA} font-mono`}
                value={dms.lonSegundos}
                onChange={(ev) => actualizarDms({ lonSegundos: ev.target.value })}
              />
            </label>
            <label className="space-y-1">
              <span className="block text-xs font-semibold text-tinta-suave">Hem.</span>
              <select
                className={`${CLASE_ENTRADA} font-mono`}
                value={dms.lonHem}
                onChange={(ev) => actualizarDms({ lonHem: ev.target.value as HemisferioLon })}
              >
                <option value="O">O / W</option>
                <option value="E">E</option>
              </select>
            </label>
          </div>
        </div>
      )}

      {formato === 'utm' && (
        <div className="grid gap-2 sm:grid-cols-[0.8fr_0.8fr_1.2fr_1.2fr]">
          <label className="space-y-1">
            <span className="block text-xs font-semibold text-tinta-suave">Zona (1–60)</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={60}
              placeholder="19"
              aria-invalid={utmZonaInvalida || undefined}
              className={`${CLASE_ENTRADA} font-mono`}
              value={utm.zona}
              onChange={(ev) => actualizarUtm({ zona: ev.target.value })}
            />
          </label>
          <label className="space-y-1">
            <span className="block text-xs font-semibold text-tinta-suave">Hemisferio</span>
            <select
              className={`${CLASE_ENTRADA} font-mono`}
              value={utm.hemisferio}
              onChange={(ev) => actualizarUtm({ hemisferio: ev.target.value as 'N' | 'S' })}
            >
              <option value="N">Norte (N)</option>
              <option value="S">Sur (S)</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="block text-xs font-semibold text-tinta-suave">Este (m E)</span>
            <input
              type="number"
              inputMode="decimal"
              step="any"
              placeholder="262381"
              aria-invalid={utmEsteInvalido || undefined}
              className={`${CLASE_ENTRADA} font-mono`}
              value={utm.este}
              onChange={(ev) => actualizarUtm({ este: ev.target.value })}
            />
          </label>
          <label className="space-y-1">
            <span className="block text-xs font-semibold text-tinta-suave">Norte (m N)</span>
            <input
              type="number"
              inputMode="decimal"
              step="any"
              placeholder="950294"
              aria-invalid={utmNorteInvalido || undefined}
              className={`${CLASE_ENTRADA} font-mono`}
              value={utm.norte}
              onChange={(ev) => actualizarUtm({ norte: ev.target.value })}
            />
          </label>
        </div>
      )}

      {/* Vista previa WGS84 solo cuando las coordenadas son válidas */}
      {decimalesValidos && erroresFormato.length === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-borde bg-marfil/70 px-3 py-2 text-xs">
          <span className="text-tinta-suave">
            WGS84 guardado:{' '}
            <strong className="font-mono text-tinta">
              {lat}, {lon}
            </strong>
          </span>
          <button
            type="button"
            onClick={limpiarCoordenadas}
            className="cursor-pointer font-medium text-tinta-suave underline-offset-2 hover:text-terracota hover:underline"
          >
            Limpiar
          </button>
        </div>
      )}

      {erroresFormato.length > 0 && (
        <div role="alert" className="space-y-1 rounded-md border border-terracota-borde bg-terracota-claro/65 px-3 py-2 text-[13px] font-semibold text-terracota">
          {erroresFormato.map((msg) => (
            <p key={msg}>{msg}</p>
          ))}
        </div>
      )}

      {/* Texto original de la ficha (dwc:verbatimCoordinates) */}
      <label className="block space-y-1 pt-1">
        <span className="flex flex-wrap items-baseline gap-x-2 text-xs font-semibold text-tinta-suave">
          <span>Coordenadas originales (ficha)</span>
          <span className="font-mono text-[11px] font-normal text-tinta-suave/75">dwc:verbatimCoordinates</span>
        </span>
        <input
          className={`${CLASE_ENTRADA} font-mono text-sm`}
          placeholder="Pega o transcribe tal como dice la ficha (DD, DMM, DMS o UTM)…"
          value={verbatim}
          onChange={(ev) => e.cambiar(['dwc', 'verbatimCoordinates'], ev.target.value || undefined)}
        />
      </label>

      {difiereDeActual && sugerenciaTexto && (
        <div className="animar-veredicto rounded-md border border-ambar-borde bg-ambar-claro/85 p-3 text-sm">
          <p className="text-tinta">
            Detectado formato <strong>{ETIQUETAS_FORMATO_COORDENADA[sugerenciaTexto.formato].corto}</strong> en «
            <strong className="font-mono">{verbatim}</strong>». ¿Convertir a{' '}
            <strong className="font-mono">
              {sugerenciaTexto.lat}, {sugerenciaTexto.lon}
            </strong>
            ?
          </p>
          <Boton variante="secundario" className="mt-2 min-h-10 px-3.5 text-xs" onClick={aceptarSugerencia}>
            Usar {sugerenciaTexto.lat}, {sugerenciaTexto.lon}
          </Boton>
        </div>
      )}

      {utmSinZona && (
        <div className="animar-veredicto rounded-md border border-ambar-borde bg-ambar-claro/85 p-3 text-sm">
          <p className="text-tinta">
            La ficha trae coordenadas UTM sin zona («<strong className="font-mono">{utmSinZona.verbatim}</strong>»).
            Indica la zona UTM (p. ej. <span className="font-mono">19N</span>) para convertirlas a decimales.
          </p>
          <Boton variante="secundario" className="mt-2 min-h-10 px-3.5 text-xs" onClick={completarZonaUtm}>
            Completar zona UTM
          </Boton>
        </div>
      )}

      {(errorLat || errorLon) && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-terracota-borde bg-terracota-claro/65 px-3 py-2 text-[13px] font-semibold text-terracota">
          <div className="space-y-0.5">
            {errorLat && <p>{errorLat}</p>}
            {errorLon && errorLon !== errorLat && <p>{errorLon}</p>}
          </div>
          {tieneDecimales && (
            <button
              type="button"
              onClick={limpiarCoordenadas}
              className="cursor-pointer text-xs font-semibold text-terracota underline underline-offset-2 hover:text-tinta"
            >
              Limpiar
            </button>
          )}
        </div>
      )}
    </fieldset>
  );
}
