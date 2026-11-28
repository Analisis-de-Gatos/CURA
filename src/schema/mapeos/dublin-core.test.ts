import { describe, expect, it } from 'vitest';
import {
  aDublinCore, aDublinCoreArchivo, dcCultural, aDublinCoreSimple, aFilaDublinCoreCsv, aXmlOaiDc, TERMINOS_DC,
  validarParaExportar, type Registro,
} from '../index.ts';
import { cargarEjemplo, nombresEjemplos } from '../ejemplos.test-util.ts';

const cargar = (n: string): Registro => {
  const r = validarParaExportar(cargarEjemplo(n));
  if (!r.ok) throw new Error(n);
  return r.datos;
};

describe('Dublin Core', () => {
  it('el bloque `dc` del perfil cultural: inglés = término DC, español = campo propio', () => {
    const propios = ['fechaVerbatim', 'tecnicas', 'inscripciones', 'estadoConservacion', 'tipoWikidataQid'];
    for (const clave of Object.keys(dcCultural.shape)) {
      expect(clave in TERMINOS_DC || propios.includes(clave), clave).toBe(true);
    }
  });

  it.each(nombresEjemplos().filter((n) => !n.includes('invalido')))('%s: título, tipo, identificador y licencia', (n) => {
    const dc = aDublinCore(cargar(n));
    expect(dc.title?.length).toBeGreaterThan(0);
    expect(dc.type).toContain('PhysicalObject');
    expect(dc.identifier?.length).toBeGreaterThan(0);
    expect(dc.license).toEqual(['https://creativecommons.org/publicdomain/zero/1.0/']);
    for (const t of Object.keys(dc)) expect(t in TERMINOS_DC).toBe(true);
  });

  it('espécimen: taxonomía como materia y recolector como colaborador', () => {
    const dc = aDublinCore(cargar('biologico-valido'));
    expect(dc.subject).toEqual(expect.arrayContaining(['Mammalia', 'Didelphidae']));
    expect(dc.contributor).toContain('Colector de ejemplo (recolector)');
    expect(dc.spatial?.some((s) => s.startsWith('east=-71.1561'))).toBe(true);
  });

  it('especie sensible: sin localidad ni coordenadas, con derechos de acceso', () => {
    const dc = aDublinCore(cargar('biologico-especie-sensible'));
    expect(dc.spatial).toEqual(['Venezuela', 'Mérida']);
    expect(dc.accessRights?.[0]).toMatch(/retenida/);
  });

  it('objeto cultural: fecha de creación, materiales, medidas e inscripciones', () => {
    const dc = aDublinCore(cargar('cultural-valido'));
    expect(dc.created).toEqual(['1885/1895']);
    expect(dc.medium).toEqual(['latón', 'vidrio']);
    expect(dc.extent).toEqual(['alto: 32 cm']);
    expect(dc.description?.some((d) => d.includes('N.º 1234'))).toBe(true);
    expect(dc.provenance?.[0]).toMatch(/transferencia/);
  });

  it('cada imagen tiene su propia descripción con su licencia', () => {
    const r = cargar('biologico-valido');
    const foto = aDublinCoreArchivo(r, r.archivos.find((a) => a.rol === 'especimen')!);
    const ficha = aDublinCoreArchivo(r, r.archivos.find((a) => a.rol === 'ficha')!);
    expect(foto.type).toEqual(['StillImage']);
    expect(foto.license).toEqual(['https://creativecommons.org/licenses/by/4.0/']);
    expect(foto.creator).toEqual(['Ana Pérez']);
    expect(ficha.license).toEqual(['https://creativecommons.org/publicdomain/mark/1.0/']);
    expect(foto.isFormatOf).toEqual(['MCNE MAM-0104']);
  });

  it('reduce a Dublin Core simple y genera XML oai_dc válido', () => {
    const dc = aDublinCore(cargar('cultural-valido'));
    const simple = aDublinCoreSimple(dc);
    expect(Object.keys(simple).every((k) => ['title', 'creator', 'subject', 'description', 'publisher', 'contributor', 'date', 'type', 'format', 'identifier', 'source', 'language', 'relation', 'coverage', 'rights'].includes(k))).toBe(true);
    expect(simple.type).toContain('http://purl.org/dc/dcmitype/PhysicalObject');
    const xml = aXmlOaiDc(dc);
    expect(xml).toContain('<dc:title>microscopio</dc:title>');
    expect(xml).toContain('<dc:format>latón</dc:format>');
    expect(xml).not.toMatch(/«[^»]*<[^»]*»/);
  });

  it('fila CSV con columnas dcterms y valores múltiples unidos', () => {
    const fila = aFilaDublinCoreCsv(aDublinCore(cargar('cultural-valido')));
    expect(fila['dcterms:medium']).toBe('latón||vidrio');
  });

  it('no publica el nombre de un donante particular sin su permiso', () => {
    const geo = cargar('geologico-valido');
    expect(aDublinCore(geo).provenance?.[0]).not.toMatch(/Donante de ejemplo/);
    const conPermiso = { ...geo, ingreso: { ...geo.ingreso!, publicarProcedente: true } };
    expect(aDublinCore(conPermiso).provenance?.[0]).toMatch(/Donante de ejemplo/);
  });
});
