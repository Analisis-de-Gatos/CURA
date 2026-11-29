import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  aElementoWikidata, diccionarioWikidata, enlazarConWikidata, IndiceWikidata, nombreCanonico, normalizarTexto,
  validarParaExportar, type Registro,
} from '../index.ts';
import { cargarEjemplo } from '../ejemplos.test-util.ts';

const dic = diccionarioWikidata.parse(
  JSON.parse(readFileSync(join(import.meta.dirname, '..', '..', '..', 'data', 'wikidata', 'diccionario.json'), 'utf8')),
);
const cargar = (n: string): Registro => {
  const r = validarParaExportar(cargarEjemplo(n));
  if (!r.ok) throw new Error(n);
  return r.datos;
};

describe('utilidades', () => {
  it('normaliza texto sin acentos ni signos', () => {
    expect(normalizarTexto('  Mérida,  Venezuela ')).toBe('merida venezuela');
  });
  it.each([
    ['Didelphis marsupialis Linnaeus, 1758', 'Didelphis marsupialis'],
    ['Tremarctos ornatus (F. Cuvier, 1825)', 'Tremarctos ornatus'],
    ['Gaiadendron punctatum (Ruiz & Pav.) G.Don', 'Gaiadendron punctatum'],
    ['Testudines', 'Testudines'],
    ['Testudines Batsch, 1788', 'Testudines'],
    ['Quercus L.', 'Quercus'],
    ['Espeletia schultzii var. alba Cuatrec.', 'Espeletia schultzii var. alba'],
    ['Espeletia schultzii ssp. alba Cuatrec.', 'Espeletia schultzii ssp. alba'],
    ['Gaiadendron Punctatum', 'Gaiadendron Punctatum'],
    ['Gaiadendron Punctatum (Ruiz & Pav.) G.Don', 'Gaiadendron Punctatum'],
    ['GAIADENDRON PUNCTATUM', 'GAIADENDRON PUNCTATUM'],
    ['GAIADENDRON PUNCTATUM (RUIZ & PAV.) G.DON', 'GAIADENDRON PUNCTATUM'],
    ['Quercus sp.', 'Quercus sp.'],
    ['Quercus spp.', 'Quercus spp.'],
    ['Anolis cf. chrysolepis', 'Anolis cf. chrysolepis'],
    ['Quercus aff. humboldtii', 'Quercus aff. humboldtii'],
    ['Citrus × sinensis (L.) Osbeck', 'Citrus × sinensis'],
    ['Citrus x sinensis', 'Citrus x sinensis'],
    ['Anolis (Norops) chrysolepis Duméril & Bibron, 1837', 'Anolis (Norops) chrysolepis'],
    ['Didelphis marsupialis de Azara, 1801', 'Didelphis marsupialis'],
  ])('nombre canónico de %s', (entrada, esperado) => expect(nombreCanonico(entrada)).toBe(esperado));

  it('distingue el estado Mérida de la ciudad de Mérida', () => {
    const idx = new IndiceWikidata(dic);
    expect(idx.buscar('lugar', 'Mérida', ['estado'])).toBe('Q165582');
    expect(idx.buscar('lugar', 'Mérida', ['ciudad'])).toBe('Q23551');
    expect(idx.buscar('lugar', 'Mérida')).toBeUndefined(); // ambiguo sin nivel
  });
});

describe('enlazarConWikidata', () => {
  it('rellena taxón y estado del espécimen biológico', () => {
    const { registro, enlazados } = enlazarConWikidata(cargar('biologico-valido'), dic);
    if (registro.perfil !== 'biologico') throw new Error('perfil');
    expect(registro.dwc.taxonWikidataQid).toBe('Q194663');
    expect(registro.dwc.localidadWikidataQid).toBe('Q165582');
    expect(enlazados.map((e) => e.campo)).toContain('dwc.taxonWikidataQid');
  });

  it('rellena tipo de objeto y materiales del objeto cultural', () => {
    const { registro } = enlazarConWikidata(cargar('cultural-valido'), dic);
    if (registro.perfil !== 'cultural') throw new Error('perfil');
    expect(registro.dc.tipoWikidataQid).toBe('Q196538');
    expect(registro.dc.medium.map((m) => m.wikidataQid)).toEqual(['Q39782', 'Q11469']);
  });

  it('el mineral queda como "instancia de: cuarzo" en Wikidata', () => {
    const { registro } = enlazarConWikidata(cargar('geologico-valido'), dic);
    const p31 = aElementoWikidata(registro).declaraciones.find((d) => d.propiedad === 'P31');
    expect(p31?.valor).toEqual({ tipo: 'item', qid: 'Q43010' });
  });

  it('no sobrescribe un QID escrito por una persona y no modifica el original', () => {
    const r = cargar('biologico-valido');
    if (r.perfil !== 'biologico') throw new Error('perfil');
    const conQid = { ...r, dwc: { ...r.dwc, taxonWikidataQid: 'Q1' } };
    expect(enlazarConWikidata(conQid, dic).registro).toMatchObject({ dwc: { taxonWikidataQid: 'Q1' } });
    enlazarConWikidata(r, dic);
    expect(r.dwc.taxonWikidataQid).toBeUndefined();
  });

  it('informa lo que no encontró para completar el diccionario', () => {
    const { sinEnlace } = enlazarConWikidata(cargar('biologico-valido'), dic);
    expect(sinEnlace).toEqual(
      expect.arrayContaining([{ campo: 'institucion.wikidataQid', valor: 'Museo de Ciencias Naturales de Ejemplo' }]),
    );
  });

  it('con el diccionario, la muestra ya no tiene taxones ni materiales pendientes en Wikidata', () => {
    for (const n of ['biologico-valido', 'paleontologico-valido', 'geologico-valido', 'cultural-valido']) {
      const el = aElementoWikidata(enlazarConWikidata(cargar(n), dic).registro);
      const pendientes = el.declaraciones.filter((d) => d.valor.tipo === 'pendiente').map((d) => d.propiedad);
      // Solo pueden quedar pendientes los que dependen de datos ficticios del ejemplo:
      // la colección del museo (P195) y personas inventadas (P13914 recolector).
      expect(pendientes.every((p) => p === 'P195' || p === 'P13914'), `${n}: ${pendientes.join(',')}`).toBe(true);
    }
  });
});
