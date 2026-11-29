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

  it('parsea DMM, DD con hemisferio y UTM con zona en el extractor OCR', () => {
    const dmm = parsearCoordenadas(`8° 35.382' N, 71° 09.366' O`);
    expect(dmm?.lat).toBeCloseTo(8.5897, 3);
    expect(dmm?.lon).toBeCloseTo(-71.1561, 3);

    const ddHem = parsearCoordenadas('8.5897° N, 71.1561° O');
    expect(ddHem?.lat).toBeCloseTo(8.5897, 4);
    expect(ddHem?.lon).toBeCloseTo(-71.1561, 4);

    const fichaUtm = `
      HERBARIO UNIVERSITARIO
      ESTADO MÉRIDA. Municipio Libertador.
      19N 262381 m E 950294 m N
    `;
    const res = extraerCamposDeTexto(fichaUtm, 'biologico');
    expect(res.camposSugeridos.dwc?.decimalLatitude).toBeCloseTo(8.59, 2);
    expect(res.camposSugeridos.dwc?.decimalLongitude).toBeCloseTo(-71.16, 2);
    expect(res.camposSugeridos.dwc?.geodeticDatum).toBe('WGS84');
    expect(res.camposSugeridos.dwc?.verbatimCoordinates).toContain('19N 262381');
    expect(res.procedenciaPorCampo['dwc.decimalLatitude']?.nota).toContain('UTM 19N');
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

  it('extrae una ficha real del Herbario PORT (ignora estado del membrete y separa líneas compuestas)', () => {
    const ficha = `
      Plantas de Venezuela
      HERBARIO (PORT), BIOCENTRO DE LA UNELLEZ
      GUANARE, ESTADO PORTUGUESA
      Nº 6203                          ROSACEAE
      Rubus guyanensis Focke
      Hierba trepadora. Frutos morados
      ESTADO TRUJILLO. Municipio Boconó. Parque Nacional Guaramacal, Lagunas del Pumar.
      Coord UTM. 367964-1018814        Altitud: 2977 msnm
      COL: S. Niño, D. Canelón, R. Caracas y M. Hidalgo   6 Oct 2019
    `;

    const res = extraerCamposDeTexto(ficha, 'biologico', {
      confianzaOcr: 85,
      paisPorDefecto: { nombre: 'Venezuela', codigo: 'VE' },
    });

    expect(res.camposSugeridos.numeroCatalogo).toBe('6203');
    expect(res.camposSugeridos.dwc?.family).toBe('Rosaceae');
    expect(res.camposSugeridos.dwc?.kingdom).toBe('Plantae');
    expect(res.camposSugeridos.dwc?.scientificName).toBe('Rubus guyanensis Focke');
    expect(res.camposSugeridos.dwc?.stateProvince).toBe('Trujillo');
    expect(res.camposSugeridos.dwc?.county).toBe('Boconó');
    expect(res.camposSugeridos.dwc?.countryCode).toBe('VE');
    expect(res.camposSugeridos.dwc?.minimumElevationInMeters).toBe(2977);
    expect(res.camposSugeridos.dwc?.verbatimCoordinates).toContain('367964-1018814');
    expect(res.camposSugeridos.dwc?.eventDate).toBe('2019-10-06');
    expect(res.camposSugeridos.dwc?.recordedBy).toEqual([
      { nombre: 'S. Niño' },
      { nombre: 'D. Canelón' },
      { nombre: 'R. Caracas' },
      { nombre: 'M. Hidalgo' },
    ]);
  });

  it('reconoce estados, municipios y abreviaturas de México (perfil biológico)', () => {
    const fichaMx = `
      HERBARIO NACIONAL DE MÉXICO (MEXU), UNAM
      Ejemplar: MEXU-91402
      Familia: Cactaceae
      Especie: Mammillaria huitzilopochtli D.R. Hunt
      Oax., Mpio. San Juan Bautista Cuicatlán, cañón seco
      Elev. 650 m s.n.m.
      Veg.: Selva baja caducifolia
      Leg.: R. Torres y L. Cortés   12 Nov 1998
    `;

    const res = extraerCamposDeTexto(fichaMx, 'biologico', {
      confianzaOcr: 90,
      paisPorDefecto: { nombre: 'México', codigo: 'MX' },
    });

    expect(res.camposSugeridos.numeroCatalogo).toBe('MEXU-91402');
    expect(res.camposSugeridos.dwc?.country).toBe('México');
    expect(res.camposSugeridos.dwc?.countryCode).toBe('MX');
    expect(res.camposSugeridos.dwc?.stateProvince).toBe('Oaxaca');
    expect(res.camposSugeridos.dwc?.county).toBe('San Juan Bautista Cuicatlán');
    expect(res.camposSugeridos.dwc?.minimumElevationInMeters).toBe(650);
    expect(res.camposSugeridos.dwc?.habitat).toBe('Selva baja caducifolia');
    expect(res.camposSugeridos.dwc?.eventDate).toBe('1998-11-12');
    expect(res.camposSugeridos.dwc?.recordedBy).toEqual([{ nombre: 'R. Torres' }, { nombre: 'L. Cortés' }]);
  });

  it('avisa sin inventar datos cuando el OCR devuelve texto escaso o de baja confianza', () => {
    const res = extraerCamposDeTexto('... ~~ ?', 'biologico', { confianzaOcr: 28 });
    expect(res.camposSugeridos.dwc).toBeUndefined();
    expect(res.advertencias.length).toBeGreaterThanOrEqual(2);
  });

  it('aplica convenciones locales del museo: prefijos propios, localidades/abreviaturas y membretes', () => {
    const fichaPropia = `
      FUNDACIÓN LA SALLE · SEDE CARACAS
      MCN-04281
      Acapulco, bahía rocosa
      Recogió: M. Pérez y A. Gómez
      Fec. Ing.: 14/05/1982
    `;

    const res = extraerCamposDeTexto(fichaPropia, 'biologico', {
      confianzaOcr: 88,
      paisPorDefecto: { nombre: 'México', codigo: 'MX' },
      reglasLocales: {
        prefijos: [
          { prefijo: 'MCN-', destino: 'numeroCatalogo', conservarPrefijo: true },
          { prefijo: 'Recogió', destino: 'colector' },
          { prefijo: 'Fec. Ing.', destino: 'fecha' },
        ],
        localidades: [{ termino: 'Acapulco', estado: 'Guerrero' }],
        membretesIgnorados: ['FUNDACIÓN LA SALLE'],
      },
    });

    expect(res.camposSugeridos.numeroCatalogo).toBe('MCN-04281');
    expect(res.camposSugeridos.dwc?.stateProvince).toBe('Guerrero');
    expect(res.camposSugeridos.dwc?.country).toBe('México');
    expect(res.camposSugeridos.dwc?.countryCode).toBe('MX');
    expect(res.camposSugeridos.dwc?.locality).toBe('Acapulco, bahía rocosa');
    expect(res.camposSugeridos.dwc?.recordedBy).toEqual([{ nombre: 'M. Pérez' }, { nombre: 'A. Gómez' }]);
    expect(res.camposSugeridos.dwc?.eventDate).toBe('1982-05-14');
    expect(res.procedenciaPorCampo['numeroCatalogo']?.nota).toContain('convención local');
  });

  it('aplica prefijos locales en perfil cultural sin conservar prefijo', () => {
    const cartelaPropia = `
      Ref. Sala: GAN-1902
      Pieza Histórica: El Ávila al amanecer
      Pintor Principal: Arturo Michelena (1863-1898)
      Soporte Físico: Óleo sobre lienzo
    `;

    const res = extraerCamposDeTexto(cartelaPropia, 'cultural', {
      confianzaOcr: 92,
      reglasLocales: {
        prefijos: [
          { prefijo: 'Ref. Sala', destino: 'numeroCatalogo', conservarPrefijo: false },
          { prefijo: 'Pieza Histórica', destino: 'titulo' },
          { prefijo: 'Pintor Principal', destino: 'autor' },
          { prefijo: 'Soporte Físico', destino: 'tecnica' },
        ],
        localidades: [],
        membretesIgnorados: [],
      },
    });

    expect(res.camposSugeridos.numeroCatalogo).toBe('GAN-1902');
    expect(res.camposSugeridos.dc?.title).toBe('El Ávila al amanecer');
    expect(res.camposSugeridos.dc?.creator?.[0]).toEqual({
      nombre: 'Arturo Michelena',
      anioNacimiento: 1863,
      anioFallecimiento: 1898,
    });
    expect(res.camposSugeridos.dc?.tecnicas).toContain('Óleo sobre lienzo');
  });

  it('extrae una ficha real de zoología venezolana (sexo, preparación, holotipo, DMS y mes romano)', () => {
    const fichaZoo = `
      MUSEO DE HISTORIA NATURAL LA SALLE (MHNLS)
      Caracas, Venezuela
      Cat.: MHNLS-19196
      Familia: Phyllostomidae
      Artibeus lituratus (Olfers, 1818)
      Localidad: Rancho Grande, Parque Nacional Henri Pittier, Estado Aragua
      10° 21' 00" N, 67° 41' 00" W
      Altitud: 1100 msnm
      Sexo: Macho
      Preparación: Piel y cráneo
      Holotipo
      Colector: O. Linares
      Fecha: 12 V 1974
    `;

    const res = extraerCamposDeTexto(fichaZoo, 'biologico', {
      confianzaOcr: 86,
      paisPorDefecto: { nombre: 'Venezuela', codigo: 'VE' },
    });

    expect(res.camposSugeridos.numeroCatalogo).toBe('MHNLS-19196');
    expect(res.camposSugeridos.dwc?.family).toBe('Phyllostomidae');
    expect(res.camposSugeridos.dwc?.kingdom).toBe('Animalia');
    expect(res.camposSugeridos.dwc?.scientificName).toBe('Artibeus lituratus (Olfers, 1818)');
    expect(res.camposSugeridos.dwc?.stateProvince).toBe('Aragua');
    expect(res.camposSugeridos.dwc?.countryCode).toBe('VE');
    expect(res.camposSugeridos.dwc?.minimumElevationInMeters).toBe(1100);
    expect(res.camposSugeridos.dwc?.decimalLatitude).toBeCloseTo(10.35, 2);
    expect(res.camposSugeridos.dwc?.decimalLongitude).toBeCloseTo(-67.68333, 2);
    expect(res.camposSugeridos.dwc?.sex).toBe('male');
    expect(res.camposSugeridos.dwc?.preparations).toBe('Piel y cráneo');
    expect(res.camposSugeridos.dwc?.typeStatus).toBe('holotipo');
    expect(res.camposSugeridos.dwc?.eventDate).toBe('1974-05-12');
    expect(res.camposSugeridos.dwc?.recordedBy).toEqual([{ nombre: 'O. Linares' }]);
  });

  it('extrae una ficha real de herbario mexicano con abreviatura estatal y determinador', () => {
    const fichaIeb = `
      INSTITUTO DE ECOLOGÍA, A.C. (IEB)
      FLORA DEL BAJÍO
      Voucher: IEB-44821
      Fagaceae
      Quercus rugosa Née
      Nombre común: Encino quebracho
      Mich., Municipio Pátzcuaro, Cerro El Estribo
      Alt.: 2150 m s.n.m.
      Hab.: Bosque de pino-encino
      Col.: E. Pérez Calix y S. Zamudio   18 Ago 1995
      Det.: J. Rzedowski
    `;

    const res = extraerCamposDeTexto(fichaIeb, 'biologico', {
      confianzaOcr: 84,
      paisPorDefecto: { nombre: 'México', codigo: 'MX' },
    });

    expect(res.camposSugeridos.numeroCatalogo).toBe('IEB-44821');
    expect(res.camposSugeridos.dwc?.family).toBe('Fagaceae');
    expect(res.camposSugeridos.dwc?.kingdom).toBe('Plantae');
    expect(res.camposSugeridos.dwc?.scientificName).toBe('Quercus rugosa Née');
    expect(res.camposSugeridos.dwc?.vernacularName).toBe('Encino quebracho');
    expect(res.camposSugeridos.dwc?.stateProvince).toBe('Michoacán');
    expect(res.camposSugeridos.dwc?.county).toBe('Pátzcuaro');
    expect(res.camposSugeridos.dwc?.countryCode).toBe('MX');
    expect(res.camposSugeridos.dwc?.minimumElevationInMeters).toBe(2150);
    expect(res.camposSugeridos.dwc?.habitat).toBe('Bosque de pino-encino');
    expect(res.camposSugeridos.dwc?.eventDate).toBe('1995-08-18');
    expect(res.camposSugeridos.dwc?.identifiedBy).toEqual([{ nombre: 'J. Rzedowski' }]);
  });

  it('extrae una cartela real de escultura en bronce con medidas 3D y fecha aproximada', () => {
    const cartelaEscultura = `
      Inv.: MBB-0318
      Título: Busto de Simón Bolívar
      Escultor: Pietro Tenerani (1789-1869)
      Época: ca. 1844
      Material: Bronce fundido
      45 x 22 x 18 cm
      Inscripción: P. TENERANI F. ROMA
    `;

    const res = extraerCamposDeTexto(cartelaEscultura, 'cultural', { confianzaOcr: 87 });

    expect(res.camposSugeridos.numeroCatalogo).toBe('MBB-0318');
    expect(res.camposSugeridos.dc?.title).toBe('Busto de Simón Bolívar');
    expect(res.camposSugeridos.dc?.creator).toEqual([
      { nombre: 'Pietro Tenerani', anioNacimiento: 1789, anioFallecimiento: 1869 },
    ]);
    expect(res.camposSugeridos.dc?.created).toBeUndefined();
    expect(res.camposSugeridos.dc?.fechaVerbatim).toBe('ca. 1844');
    expect(res.camposSugeridos.dc?.medium).toEqual([{ nombre: 'bronce' }]);
    expect(res.camposSugeridos.dc?.extent).toEqual([
      { tipo: 'alto', valor: 45, unidad: 'cm' },
      { tipo: 'ancho', valor: 22, unidad: 'cm' },
      { tipo: 'profundidad', valor: 18, unidad: 'cm' },
    ]);
    expect(res.camposSugeridos.dc?.inscripciones).toEqual([{ texto: 'P. TENERANI F. ROMA', idioma: 'es' }]);
  });

  it('extrae una ficha geológica real con formación, periodo, fórmula química y peso', () => {
    const fichaGeo = `
      Catálogo: GEO-0891
      Mineral: Pirita
      Fórmula química: FeS2
      Formación: La Luna
      Cretácico superior
      Localidad: Sierra de Perijá, Estado Zulia
      Peso: 420 g
    `;

    const res = extraerCamposDeTexto(fichaGeo, 'geologico', {
      confianzaOcr: 89,
      paisPorDefecto: { nombre: 'Venezuela', codigo: 'VE' },
    });

    expect(res.camposSugeridos.numeroCatalogo).toBe('GEO-0891');
    expect(res.camposSugeridos.muestra?.tipo).toBe('mineral');
    expect(res.camposSugeridos.muestra?.nombre).toBe('Pirita');
    expect(res.camposSugeridos.muestra?.formulaQuimica).toBe('FeS2');
    expect(res.camposSugeridos.muestra?.dimensiones).toEqual([{ tipo: 'peso', valor: 420, unidad: 'g' }]);
    expect(res.camposSugeridos.dwc?.formation).toBe('La Luna');
    expect(res.camposSugeridos.dwc?.earliestPeriodOrLowestSystem).toBe('Cretácico');
    expect(res.camposSugeridos.dwc?.stateProvince).toBe('Zulia');
  });
});
