import { describe, expect, it } from 'vitest';
import {
  aElementoWikidata, aFilaDarwinCore, aFilasMultimedia, aPaginaCommons, esPerfilGbif, generarOccurrenceID,
  PERFILES_INFO, sugerirNombreCommons, TERMINOS_OCURRENCIA, validarParaExportar, type Registro,
} from '../index.ts';
import { cargarEjemplo } from '../ejemplos.test-util.ts';

const cargar = (n: string): Registro => {
  const r = validarParaExportar(cargarEjemplo(n));
  if (!r.ok) throw new Error(`${n}: ${JSON.stringify(r.errores)}`);
  return r.datos;
};

describe('Darwin Core', () => {
  const bio = cargar('biologico-valido');
  if (!esPerfilGbif(bio)) throw new Error('perfil');

  it('genera occurrenceID con el triplete institución:colección:número', () => {
    expect(generarOccurrenceID(bio)).toBe('urn:catalog:MCNE:MAM:MAM-0104');
  });

  it('produce una fila con solo términos DwC válidos', () => {
    const fila = aFilaDarwinCore(bio);
    const validos = new Set<string>(TERMINOS_OCURRENCIA.map(([t]) => t));
    for (const k of Object.keys(fila)) expect(validos.has(k)).toBe(true);
    expect(fila).toMatchObject({
      basisOfRecord: 'PreservedSpecimen',
      catalogNumber: 'MAM-0104',
      scientificName: 'Didelphis marsupialis Linnaeus, 1758',
      recordedBy: 'Colector de ejemplo',
      countryCode: 'VE',
      license: 'https://creativecommons.org/publicdomain/zero/1.0/',
    });
  });

  it('cada requisito DwC de los perfiles GBIF corresponde a un término exportado', () => {
    const terminos = new Set<string>(TERMINOS_OCURRENCIA.map(([t]) => t));
    for (const p of ['biologico', 'paleontologico'] as const) {
      for (const req of PERFILES_INFO[p].requisitos) {
        for (const ruta of req.rutas) if (ruta[0] === 'dwc') expect(terminos.has(ruta[1]!)).toBe(true);
      }
    }
  });

  it('generaliza la ubicación de especies sensibles', () => {
    const s = cargar('biologico-especie-sensible');
    if (!esPerfilGbif(s)) throw new Error('perfil');
    const fila = aFilaDarwinCore(s);
    expect(fila.decimalLatitude).toBe('8.8');
    expect(fila.decimalLongitude).toBe('-70.8');
    expect(fila.locality).toBeUndefined();
    expect(fila.dataGeneralizations).toMatch(/0\.1°/);
  });

  it('la extensión multimedia solo incluye imágenes aptas para GBIF', () => {
    const filas = aFilasMultimedia(bio);
    expect(filas).toHaveLength(2);
    expect(filas.every((f) => f.coreid === 'urn:catalog:MCNE:MAM:MAM-0104')).toBe(true);
  });
});

describe('Wikidata', () => {
  it('espécimen animal → instancia de espécimen zoológico, con número de inventario calificado', () => {
    const el = aElementoWikidata(cargar('biologico-valido'));
    expect(el.declaraciones.find((d) => d.propiedad === 'P31')?.valor).toEqual({ tipo: 'item', qid: 'Q2114846' });
    const p217 = el.declaraciones.find((d) => d.propiedad === 'P217');
    expect(p217?.valor).toEqual({ tipo: 'texto', valor: 'MAM-0104' });
    expect(p217?.calificadores?.[0]?.propiedad).toBe('P195');
    expect(el.etiquetas.es).toBe('Didelphis marsupialis Linnaeus, 1758 (MCNE MAM-0104)');
  });

  it('fósil → Q40614', () => {
    const el = aElementoWikidata(cargar('paleontologico-valido'));
    expect(el.declaraciones.find((d) => d.propiedad === 'P31')?.valor).toEqual({ tipo: 'item', qid: 'Q40614' });
  });

  it('especie sensible: sin coordenadas ni lugar', () => {
    const el = aElementoWikidata(cargar('biologico-especie-sensible'));
    expect(el.declaraciones.some((d) => d.propiedad === 'P625' || d.propiedad === 'P189')).toBe(false);
  });

  it('fecha en intervalo → calificadores de fecha más temprana y más tardía', () => {
    const el = aElementoWikidata(cargar('cultural-valido'));
    const p571 = el.declaraciones.find((d) => d.propiedad === 'P571');
    expect(p571?.calificadores?.map((c) => c.propiedad)).toEqual(['P1319', 'P1326']);
  });

  it('mineral: "instancia de" el material; meteorito sin QID → Q60186', () => {
    const geo = cargar('geologico-valido');
    if (geo.perfil !== 'geologico') throw new Error('perfil');
    const conMaterial = { ...geo, muestra: { ...geo.muestra, materialWikidataQid: 'Q43010' } };
    expect(aElementoWikidata(conMaterial).declaraciones.find((d) => d.propiedad === 'P31')?.valor).toEqual({ tipo: 'item', qid: 'Q43010' });
    const meteorito = { ...geo, muestra: { ...geo.muestra, tipo: 'meteorito' as const } };
    expect(aElementoWikidata(meteorito).declaraciones.find((d) => d.propiedad === 'P31')?.valor).toEqual({ tipo: 'item', qid: 'Q60186' });
  });

  it('medidas con unidades de Wikidata', () => {
    const el = aElementoWikidata(cargar('geologico-valido'));
    expect(el.declaraciones.find((d) => d.propiedad === 'P2067')?.valor).toEqual({ tipo: 'cantidad', cantidad: 240, unidadQid: 'Q41803' });
  });
});

describe('Commons', () => {
  it('sugiere nombres de archivo descriptivos y válidos', () => {
    const r = cargar('biologico-valido');
    expect(sugerirNombreCommons(r, r.archivos[0]!)).toBe('Didelphis marsupialis Linnaeus, 1758 - MCNE MAM-0104 - Foto de la pieza.jpg');
  });

  it('ficha en dominio público lleva la plantilla PD-Venezuela', () => {
    const r = cargar('biologico-valido');
    const pagina = aPaginaCommons(r, r.archivos.find((a) => a.rol === 'ficha')!);
    expect(pagina.licencias).toEqual(['PD-Venezuela']);
    expect(pagina.plantilla).toBe('Information');
  });

  it('objeto cultural usa {{Artwork}} y la licencia confirmada', () => {
    const r = cargar('cultural-valido');
    const pagina = aPaginaCommons(r, r.archivos[0]!);
    expect(pagina.plantilla).toBe('Artwork');
    expect(pagina.wikitexto).toContain('{{Cc-by-4.0}}');
    expect(pagina.parametros['accession number']).toBe('HIST-0031');
  });

  it('no incluye la ubicación de especies sensibles', () => {
    const r = cargar('biologico-especie-sensible');
    expect(aPaginaCommons(r, r.archivos[0]!).wikitexto).not.toContain('Object location');
  });
});
