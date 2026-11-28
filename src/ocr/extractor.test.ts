import { describe, expect, it } from 'vitest';
import {
  extraerCamposDeTexto,
  parsearCoordenadas,
  parsearDimensiones,
  parsearFechaTexto,
} from './extractor.ts';

describe('parseadores auxiliares de OCR', () => {
  it('normaliza fechas en español, meses romanos, intervalos y conserva aproximadas', () => {
    expect(parsearFechaTexto('14 de marzo de 1948')).toEqual({ iso: '1948-03-14', verbatim: '14 de marzo de 1948' });
    expect(parsearFechaTexto('marzo 1948')).toEqual({ iso: '1948-03', verbatim: 'marzo 1948' });
    expect(parsearFechaTexto('12 V 1965')).toEqual({ iso: '1965-05-12', verbatim: '12 V 1965' });
    expect(parsearFechaTexto('1950-1959')).toEqual({ iso: '1950/1959', verbatim: '1950-1959' });
    expect(parsearFechaTexto('ca. 1890')).toEqual({ verbatim: 'ca. 1890' });
  });

  it('parsea coordenadas DMS y decimales etiquetadas', () => {
    const dms = parsearCoordenadas(`8° 35' 23" N, 71° 09' 22" W`);
    expect(dms).not.toBeNull();
    expect(dms!.lat).toBeCloseTo(8.58972, 3);
    expect(dms!.lon).toBeCloseTo(-71.15611, 3);

    const dec = parsearCoordenadas('Lat: 10.4806, Lon: -66.9036');
    expect(dec).toEqual({ lat: 10.4806, lon: -66.9036, verbatim: 'Lat: 10.4806, Lon: -66.9036' });
  });

  it('parsea dimensiones de obras y muestras físicas', () => {
    expect(parsearDimensiones('80 x 60 cm')).toEqual([
      { tipo: 'alto', valor: 80, unidad: 'cm' },
      { tipo: 'ancho', valor: 60, unidad: 'cm' },
    ]);
    expect(parsearDimensiones('Alto: 32 cm; Peso: 450 g')).toEqual([
      { tipo: 'alto', valor: 32, unidad: 'cm' },
      { tipo: 'peso', valor: 450, unidad: 'g' },
    ]);
  });
});

describe('extraerCamposDeTexto por perfil', () => {
  it('extrae una etiqueta real de herbario venezolano (perfil biológico)', () => {
    const etiqueta = `
      HERBARIO NACIONAL DE VENEZUELA (VEN)
      Cat.: VEN-242687
      Loranthaceae
      Gaiadendron punctatum (Ruiz & Pav.) G. Don
      Localidad: Páramo de Mucubají, Estado Mérida, Venezuela
      Alt.: 3400-3550 m.s.n.m.
      8° 47' 50" N, 70° 49' 30" W
      Colector: J. Steyermark y M. Rabe
      Fecha: 15 de julio de 1966
      Det.: J. Kuijt
    `;

    const res = extraerCamposDeTexto(etiqueta, 'biologico', {
      archivoFuenteId: '33acae54-a254-4ccd-aad3-44370219281d',
      confianzaOcr: 82,
    });

    expect(res.camposSugeridos.numeroCatalogo).toBe('VEN-242687');
    expect(res.camposSugeridos.dwc?.scientificName).toBe('Gaiadendron punctatum (Ruiz & Pav.) G. Don');
    expect(res.camposSugeridos.dwc?.genus).toBe('Gaiadendron');
    expect(res.camposSugeridos.dwc?.specificEpithet).toBe('punctatum');
    expect(res.camposSugeridos.dwc?.family).toBe('Loranthaceae');
    expect(res.camposSugeridos.dwc?.kingdom).toBe('Plantae');
    expect(res.camposSugeridos.dwc?.stateProvince).toBe('Mérida');
    expect(res.camposSugeridos.dwc?.countryCode).toBe('VE');
    expect(res.camposSugeridos.dwc?.minimumElevationInMeters).toBe(3400);
    expect(res.camposSugeridos.dwc?.maximumElevationInMeters).toBe(3550);
    expect(res.camposSugeridos.dwc?.eventDate).toBe('1966-07-15');
    expect(res.camposSugeridos.dwc?.recordedBy).toEqual([{ nombre: 'J. Steyermark' }, { nombre: 'M. Rabe' }]);
    expect(res.camposSugeridos.dwc?.identifiedBy).toEqual([{ nombre: 'J. Kuijt' }]);

    expect(res.procedenciaPorCampo['numeroCatalogo']?.metodo).toBe('ocr');
    expect(res.procedenciaPorCampo['numeroCatalogo']?.archivoFuenteId).toBe('33acae54-a254-4ccd-aad3-44370219281d');
    expect(res.procedenciaPorCampo['numeroCatalogo']?.confianza).toBe('alta');
  });

  it('extrae una cartela de obra de arte 2D venezolana (perfil cultural)', () => {
    const cartela = `
      Título: Miranda en La Carraca
      Autor: Arturo Michelena (1863-1898)
      Fecha: 1896
      Óleo sobre tela
      196.6 x 245.5 cm
      N° Inventario: GAN-0012
      Firma: A. Michelena 96
    `;

    const res = extraerCamposDeTexto(cartela, 'cultural', { confianzaOcr: 88 });

    expect(res.camposSugeridos.numeroCatalogo).toBe('GAN-0012');
    expect(res.camposSugeridos.dc?.title).toBe('Miranda en La Carraca');
    expect(res.camposSugeridos.dc?.creator).toEqual([
      { nombre: 'Arturo Michelena', anioNacimiento: 1863, anioFallecimiento: 1898 },
    ]);
    expect(res.camposSugeridos.dc?.created).toBe('1896');
    expect(res.camposSugeridos.dc?.type).toBe('pintura');
    expect(res.camposSugeridos.dc?.medium).toEqual([{ nombre: 'tela' }]);
    expect(res.camposSugeridos.dc?.extent).toEqual([
      { tipo: 'alto', valor: 196.6, unidad: 'cm' },
      { tipo: 'ancho', valor: 245.5, unidad: 'cm' },
    ]);
    expect(res.camposSugeridos.dc?.inscripciones).toEqual([{ texto: 'A. Michelena 96', idioma: 'es' }]);
  });

  it('extrae una ficha paleontológica con formación y periodo', () => {
    const ficha = `
      Catálogo: PALE-0042
      Especie: Montastraea canalis Vaughan, 1919
      Formación: Cantaure
      Periodo: Mioceno temprano
      Localidad: Península de Paraguaná, Estado Falcón
    `;

    const res = extraerCamposDeTexto(ficha, 'paleontologico');
    expect(res.camposSugeridos.numeroCatalogo).toBe('PALE-0042');
    expect(res.camposSugeridos.dwc?.scientificName).toBe('Montastraea canalis Vaughan, 1919');
    expect(res.camposSugeridos.dwc?.formation).toBe('Cantaure');
    expect(res.camposSugeridos.dwc?.earliestPeriodOrLowestSystem).toBe('Mioceno');
    expect(res.camposSugeridos.dwc?.stateProvince).toBe('Falcón');
    expect(res.camposSugeridos.dwc?.countryCode).toBe('VE');
  });

  it('extrae una ficha geológica con fórmula y dimensiones', () => {
    const ficha = `
      Mineral: Cuarzo
      Variedad: amatista
      Fórmula: SiO2
      Localidad: Santa Elena de Uairén, Bolívar
      Alto: 8 cm; Peso: 310 g
    `;

    const res = extraerCamposDeTexto(ficha, 'geologico');
    expect(res.camposSugeridos.muestra?.tipo).toBe('mineral');
    expect(res.camposSugeridos.muestra?.nombre).toBe('Cuarzo');
    expect(res.camposSugeridos.muestra?.variedad).toBe('amatista');
    expect(res.camposSugeridos.muestra?.formulaQuimica).toBe('SiO2');
    expect(res.camposSugeridos.muestra?.dimensiones).toEqual([
      { tipo: 'alto', valor: 8, unidad: 'cm' },
      { tipo: 'peso', valor: 310, unidad: 'g' },
    ]);
    expect(res.camposSugeridos.dwc?.stateProvince).toBe('Bolívar');
  });

  it('avisa sin inventar datos cuando el OCR devuelve texto escaso o de baja confianza', () => {
    const res = extraerCamposDeTexto('... ~~ ?', 'biologico', { confianzaOcr: 28 });
    expect(res.camposSugeridos.dwc).toBeUndefined();
    expect(res.advertencias.length).toBeGreaterThanOrEqual(2);
  });
});
