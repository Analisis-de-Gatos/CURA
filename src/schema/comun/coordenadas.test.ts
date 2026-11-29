import { describe, expect, it } from 'vitest';
import {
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
} from './coordenadas.ts';

describe('coordenadas unificadas (DD, DMM, DMS, UTM)', () => {
  it('convierte DMM ↔ DD con precisión', () => {
    const dec = dmmADecimal({
      latGrados: 8,
      latMinutos: 35.382,
      latHem: 'N',
      lonGrados: 71,
      lonMinutos: 9.366,
      lonHem: 'O',
    });
    expect(dec).not.toBeNull();
    expect(dec!.lat).toBeCloseTo(8.5897, 4);
    expect(dec!.lon).toBeCloseTo(-71.1561, 4);

    const vuelta = decimalADmm(dec!.lat, dec!.lon);
    expect(vuelta.latGrados).toBe(8);
    expect(vuelta.latMinutos).toBeCloseTo(35.382, 2);
    expect(vuelta.latHem).toBe('N');
    expect(vuelta.lonGrados).toBe(71);
    expect(vuelta.lonMinutos).toBeCloseTo(9.366, 2);
    expect(vuelta.lonHem).toBe('O');
  });

  it('convierte DMS ↔ DD con precisión', () => {
    const dec = dmsADecimal({
      latGrados: 8,
      latMinutos: 35,
      latSegundos: 22.9,
      latHem: 'N',
      lonGrados: 71,
      lonMinutos: 9,
      lonSegundos: 21.9,
      lonHem: 'O',
    });
    expect(dec).not.toBeNull();
    expect(dec!.lat).toBeCloseTo(8.589694, 4);
    expect(dec!.lon).toBeCloseTo(-71.156083, 4);

    const vuelta = decimalADms(dec!.lat, dec!.lon);
    expect(vuelta.latGrados).toBe(8);
    expect(vuelta.latMinutos).toBe(35);
    expect(vuelta.latSegundos).toBeCloseTo(22.9, 1);
    expect(vuelta.lonGrados).toBe(71);
    expect(vuelta.lonMinutos).toBe(9);
    expect(vuelta.lonSegundos).toBeCloseTo(21.9, 1);
  });

  it('convierte UTM ↔ DD (hemisferio norte y hemisferio sur)', () => {
    // Mérida, Venezuela: 8.5897, -71.1561 ≈ 19N 262381 m E 950294 m N
    const utmMerida = decimalAUtm(8.5897, -71.1561);
    expect(utmMerida).not.toBeNull();
    expect(utmMerida!.zona).toBe(19);
    expect(utmMerida!.hemisferio).toBe('N');
    expect(utmMerida!.este).toBeGreaterThan(262_300);
    expect(utmMerida!.este).toBeLessThan(263_000);
    expect(utmMerida!.norte).toBeGreaterThan(949_500);
    expect(utmMerida!.norte).toBeLessThan(950_500);

    const decMerida = utmADecimal({ zona: 19, hemisferio: 'N', este: utmMerida!.este, norte: utmMerida!.norte });
    expect(decMerida).not.toBeNull();
    expect(decMerida!.lat).toBeCloseTo(8.5897, 4);
    expect(decMerida!.lon).toBeCloseTo(-71.1561, 4);

    // Hemisferio sur: Lima, Perú (-12.0464, -77.0428) → Zona 18S
    const utmLima = decimalAUtm(-12.0464, -77.0428);
    expect(utmLima).not.toBeNull();
    expect(utmLima!.zona).toBe(18);
    expect(utmLima!.hemisferio).toBe('S');

    const decLima = utmADecimal(utmLima!);
    expect(decLima).not.toBeNull();
    expect(decLima!.lat).toBeCloseTo(-12.0464, 4);
    expect(decLima!.lon).toBeCloseTo(-77.0428, 4);
  });

  it('parsea todos los formatos de texto geográfico y UTM', () => {
    // DD sin etiqueta (línea propia)
    const dd1 = parsearCoordenadasTexto('8.5897, -71.1561');
    expect(dd1).toEqual({ formato: 'dd', lat: 8.5897, lon: -71.1561, verbatim: '8.5897, -71.1561' });

    // DD con grados y letras N/O
    const dd2 = parsearCoordenadasTexto('8.5897° N, 71.1561° O');
    expect(dd2?.formato).toBe('dd');
    expect(dd2?.lat).toBeCloseTo(8.5897, 4);
    expect(dd2?.lon).toBeCloseTo(-71.1561, 4);

    // DD con hemisferio al inicio
    const dd3 = parsearCoordenadasTexto('N 8.5897°, W 71.1561°');
    expect(dd3?.formato).toBe('dd');
    expect(dd3?.lat).toBeCloseTo(8.5897, 4);
    expect(dd3?.lon).toBeCloseTo(-71.1561, 4);

    // DMM
    const dmm = parsearCoordenadasTexto(`8° 35.382' N, 71° 09.366' O`);
    expect(dmm?.formato).toBe('dmm');
    expect(dmm?.lat).toBeCloseTo(8.5897, 4);
    expect(dmm?.lon).toBeCloseTo(-71.1561, 4);

    // DMS hemisferio al final y al inicio
    const dms1 = parsearCoordenadasTexto(`8° 35' 22.9" N, 71° 09' 21.9" O`);
    expect(dms1?.formato).toBe('dms');
    expect(dms1?.lat).toBeCloseTo(8.5897, 4);
    expect(dms1?.lon).toBeCloseTo(-71.1561, 4);

    const dms2 = parsearCoordenadasTexto(`N 8° 35' 22.9", W 71° 09' 21.9"`);
    expect(dms2?.formato).toBe('dms');
    expect(dms2?.lat).toBeCloseTo(8.5897, 4);
    expect(dms2?.lon).toBeCloseTo(-71.1561, 4);

    // UTM completo con zona y banda
    const utm = parsearCoordenadasTexto('19N 262381 m E 950294 m N');
    expect(utm?.formato).toBe('utm');
    expect(utm?.utm?.zona).toBe(19);
    expect(utm?.utm?.hemisferio).toBe('N');
    expect(utm?.lat).toBeCloseTo(8.59, 2);
    expect(utm?.lon).toBeCloseTo(-71.16, 2);

    // UTM con banda MGRS (19P = norte)
    const utmMgrs = parsearCoordenadasTexto('UTM 19P 262381 E 950294 N');
    expect(utmMgrs?.formato).toBe('utm');
    expect(utmMgrs?.utm?.hemisferio).toBe('N');
    expect(utmMgrs?.utm?.banda).toBe('P');
  });

  it('detecta UTM sin zona sin inventar coordenadas decimales', () => {
    const sinZona = parsearUtmSinZona('Coord UTM. 367964-1018814   Altitud: 2977 msnm');
    expect(sinZona).not.toBeNull();
    expect(sinZona!.este).toBe(367964);
    expect(sinZona!.norte).toBe(1018814);
    expect(parsearCoordenadasTexto('Coord UTM. 367964-1018814')).toBeNull();
  });

  it('evita falsos positivos en modo estricto y formatea correctamente', () => {
    expect(parsearCoordenadasTexto('10.5, 20.5')).toBeNull();
    expect(parsearCoordenadasTexto('80 x 60 cm')).toBeNull();
    expect(formatearDmm({ latGrados: 8, latMinutos: 35.382, latHem: 'N', lonGrados: 71, lonMinutos: 9.366, lonHem: 'O' })).toBe(
      `8° 35.382' N, 71° 09.366' O`,
    );
    expect(formatearDms({ latGrados: 8, latMinutos: 35, latSegundos: 22.9, latHem: 'N', lonGrados: 71, lonMinutos: 9, lonSegundos: 21.9, lonHem: 'O' })).toBe(
      `8° 35' 22.9" N, 71° 09' 21.9" O`,
    );
    expect(formatearUtm({ zona: 19, hemisferio: 'N', este: 262381, norte: 950294 })).toBe('19N 262381 m E 950294 m N');
  });
});
