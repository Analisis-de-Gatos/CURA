import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { aCsv, aQuickStatements, comprimirZip, generarPaquete, valorQS } from './index.ts';
import { configuracionMuseo, diccionarioWikidata, type ElementoWikidata } from '../schema/index.ts';
import { cargarEjemplo, nombresEjemplos } from '../schema/ejemplos.test-util.ts';

const leer = (ruta: string) => JSON.parse(readFileSync(join(import.meta.dirname, '..', '..', ruta), 'utf8'));
const config = configuracionMuseo.parse(leer('data/configuracion/museo-venezuela.json'));
const diccionario = diccionarioWikidata.parse(leer('data/wikidata/diccionario.json'));
const ejemplos = nombresEjemplos().sort().map(cargarEjemplo);
const texto = (v: string | Uint8Array | undefined) => (typeof v === 'string' ? v : '');

describe('CSV', () => {
  it('escapa comas, comillas y saltos de línea', () => {
    const csv = aCsv(['a', 'b'], [{ a: 'Mérida, VE', b: 'dice "hola"\notra línea' }]);
    expect(csv).toBe('a,b\r\n"Mérida, VE","dice ""hola""\notra línea"\r\n');
  });
});

describe('QuickStatements', () => {
  it.each([
    [{ tipo: 'fecha', valor: '1948-03', precision: 'mes' }, '+1948-03-01T00:00:00Z/10'],
    [{ tipo: 'fecha', valor: '1885', precision: 'anio' }, '+1885-00-00T00:00:00Z/9'],
    [{ tipo: 'fecha', valor: '1975-08-12', precision: 'dia' }, '+1975-08-12T00:00:00Z/11'],
    [{ tipo: 'cantidad', cantidad: 32, unidadQid: 'Q174728' }, '32U174728'],
    [{ tipo: 'coordenadas', latitud: 8.5897, longitud: -71.1561 }, '@8.5897/-71.1561'],
    [{ tipo: 'monolingue', texto: 'N.º 1234', idioma: 'es' }, 'es:"N.º 1234"'],
    [{ tipo: 'commons', archivo: 'File:Foto.jpg' }, '"Foto.jpg"'],
    [{ tipo: 'texto', valor: 'dice "x"' }, '"dice ”x”"'],
    [{ tipo: 'pendiente', descripcion: 'buscar' }, null],
  ] as const)('%o → %s', (valor, esperado) => expect(valorQS(valor)).toBe(esperado));

  const el: ElementoWikidata = {
    etiquetas: { es: 'Pieza' },
    descripciones: { es: 'desc' },
    declaraciones: [
      { propiedad: 'P31', valor: { tipo: 'item', qid: 'Q1' } },
      { propiedad: 'P195', valor: { tipo: 'pendiente', descripcion: 'Busque la colección' } },
      {
        propiedad: 'P217',
        valor: { tipo: 'texto', valor: 'A-1' },
        calificadores: [{ propiedad: 'P195', valor: { tipo: 'pendiente', descripcion: 'QID de la colección' } }],
      },
    ],
    advertencias: [],
  };

  it('crea un elemento nuevo y omite (e informa) los valores pendientes', () => {
    const r = aQuickStatements(el);
    expect(r.texto.split('\n')).toEqual(['CREATE', 'LAST\tLes\t"Pieza"', 'LAST\tDes\t"desc"', 'LAST\tP31\tQ1', 'LAST\tP217\t"A-1"']);
    expect(r.omitidas.map((o) => o.propiedad)).toEqual(['P195', 'P217 › P195']);
  });

  it('si la pieza ya tiene QID, la actualiza en lugar de crear un duplicado', () => {
    const r = aQuickStatements(el, 'Q42');
    expect(r.texto.startsWith('Q42\tLes')).toBe(true);
    expect(r.texto).not.toContain('CREATE');
  });
});

describe('paquete de exportación', () => {
  const { archivos, informe } = generarPaquete(ejemplos, config, { diccionario, ahora: '2026-11-27T12:00:00Z' });

  it('contiene los archivos de cada destino', () => {
    expect(Object.keys(archivos)).toEqual(
      expect.arrayContaining([
        'LEEME.txt', 'informe.json', 'darwin-core/occurrence.csv', 'darwin-core/multimedia.csv',
        'wikidata/quickstatements.txt', 'commons/commons.csv', 'dublin-core/piezas.csv', 'dublin-core/imagenes.csv',
      ]),
    );
  });

  it('excluye el registro inválido y explica por qué', () => {
    const invalido = informe.registros.find((r) => r.numeroCatalogo === 'MAM-0999');
    expect(invalido?.valido).toBe(false);
    expect(invalido?.errores.length).toBeGreaterThan(0);
    expect(texto(archivos['LEEME.txt'])).toContain('MAM-0999');
    expect(informe.totales).toMatchObject({ registros: 6, validos: 5 });
  });

  it('GBIF recibe solo seres vivos y fósiles, con la especie sensible generalizada', () => {
    const csv = texto(archivos['darwin-core/occurrence.csv']);
    expect(csv.trim().split('\r\n')).toHaveLength(1 + 3);
    expect(csv).not.toContain('GEO-0450');
    expect(csv).not.toContain('HIST-0031');
    expect(csv).toContain('8.8,-70.8');
    expect(csv).not.toContain('8.7812');
  });

  it('Wikidata usa los QID del diccionario', () => {
    const qs = texto(archivos['wikidata/quickstatements.txt']);
    expect(qs).toContain('LAST\tP10241\tQ194663');
    expect(qs).toContain('LAST\tP31\tQ43010');
    expect(qs.match(/^CREATE$/gm)).toHaveLength(5);
  });

  it('Commons recibe todas las imágenes con licencia libre, cada una con su página', () => {
    const csv = texto(archivos['commons/commons.csv']);
    expect(csv).toContain('Didelphis marsupialis - MCNE MAM-0104 - Ficha en papel.jpg');
    expect(csv).toContain('PD-Venezuela');
    expect(Object.keys(archivos).filter((k) => k.startsWith('commons/paginas/'))).toHaveLength(6);
  });

  it('Dublin Core genera un XML oai_dc por pieza válida', () => {
    expect(Object.keys(archivos).filter((k) => k.startsWith('dublin-core/oai_dc/'))).toHaveLength(5);
  });

  it('incluye las imágenes renombradas cuando se entregan sus bytes', () => {
    const r = cargarEjemplo('cultural-valido') as { archivos: { id: string }[] };
    const imagenes = new Map([[r.archivos[0]!.id, new Uint8Array([1, 2, 3])]]);
    const p = generarPaquete([r], config, { imagenes });
    expect(p.archivos['imagenes/microscopio_-_MCNE_HIST-0031_-_Foto_de_la_pieza.jpg']).toEqual(new Uint8Array([1, 2, 3]));
  });

  it('un registro sin aprobar no se exporta a ningún destino', () => {
    const r = { ...cargarEjemplo('biologico-valido'), revision: { estado: 'en_revision', historial: [] } };
    const p = generarPaquete([r], config);
    expect(p.informe.totales).toMatchObject({ gbif: 0, wikidata: 0, commons: 0, dublinCore: 0 });
  });

  it('el ZIP contiene todos los archivos', async () => {
    const zip = await JSZip.loadAsync(await comprimirZip(archivos));
    expect(Object.keys(zip.files).filter((f) => !f.endsWith('/')).length).toBe(Object.keys(archivos).length);
    expect(await zip.file('exportacion/LEEME.txt')?.async('string')).toContain('PAQUETE DE EXPORTACIÓN');
  });
});
