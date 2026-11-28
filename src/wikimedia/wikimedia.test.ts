import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db, guardarRegistro, obtenerRegistro } from '../db/database.ts';
import {
  configuracionMuseo,
  entradaDerechosPredeterminada,
  nuevoRegistro,
  validarBorrador,
  type Registro,
} from '../schema/index.ts';
import {
  LIMITE_SUBIDAS_POR_LOTE,
  construirPayloadWbeditentity,
  crearClienteSimulado,
  ejecutarTrabajoPublicacion,
  prepararTrabajoPublicacion,
  validarLimiteLote,
  type ClientePublicacionWikimedia,
} from './index.ts';

const CONFIG_TEST = configuracionMuseo.parse({
  id: '00000000-0000-4000-8000-000000000099',
  institucion: { nombre: 'Museo de Prueba', codigo: 'MDP', wikidataQid: 'Q12345' },
  jurisdiccion: 'VE',
  colecciones: [{ nombre: 'Mamíferos', codigo: 'MAM', perfilPredeterminado: 'biologico', wikidataQid: 'Q54321' }],
  licencias: { fotos: 'cc-by-4.0', datosGbif: 'cc-by-4.0' },
  cesionPersonal: { documentada: true, referencia: 'Reglamento art. 1' },
  contactos: [],
  creado: '2026-11-20T10:00:00.000Z',
  modificado: '2026-11-20T10:00:00.000Z',
});

function crearPiezaAprobadaConDosFotos(): Registro {
  const base = validarBorrador(nuevoRegistro(CONFIG_TEST, { coleccion: 'MAM' }));
  if (!base.ok || base.datos.perfil !== 'biologico') throw new Error('Base inválida');
  const reg = {
    ...base.datos,
    numeroCatalogo: 'MAM-0104',
    dwc: {
      ...base.datos.dwc,
      scientificName: 'Didelphis marsupialis',
      kingdom: 'Animalia',
      countryCode: 'VE',
      taxonWikidataQid: 'Q194663',
      eventDate: '1987-05',
    },
    procedencia: {
      fuente: 'ficha_papel',
      metodo: 'transcripcion_manual',
      transcripcion: 'Didelphis marsupialis - Mérida',
      archivoFuenteIds: [],
      porCampo: {},
    },
    revision: {
      estado: 'aprobado',
      historial: [{ estado: 'aprobado', persona: 'Ana', fecha: '2026-11-27T10:00:00.000Z' }],
    },
    archivos: [
      {
        id: '00000000-0000-4000-8000-000000000101',
        rol: 'especimen',
        nombreOriginal: 'especimen.jpg',
        mime: 'image/jpeg',
        fechaCaptura: '2026-11-27',
        derechos: entradaDerechosPredeterminada(CONFIG_TEST, {
          tipoToma: 'fotografia',
          autoriaToma: 'personal_museo',
          contenido: 'natural',
        }),
        licencia: {
          id: 'cc-by-4.0',
          atribucion: 'Foto: Ana / Museo de Prueba',
          confirmadaPor: 'Ana',
          fechaConfirmacion: '2026-11-27T10:00:00.000Z',
        },
      },
      {
        id: '00000000-0000-4000-8000-000000000102',
        rol: 'ficha',
        nombreOriginal: 'ficha-restringida.jpg',
        mime: 'image/jpeg',
        fechaCaptura: '2026-11-27',
        derechos: entradaDerechosPredeterminada(CONFIG_TEST, {
          tipoToma: 'reproduccion_plana',
          autoriaToma: 'personal_museo',
          contenido: 'documento',
        }),
        licencia: {
          id: 'restringido',
          confirmadaPor: 'Ana',
          fechaConfirmacion: '2026-11-27T10:00:00.000Z',
        },
      },
    ],
  };
  const v = validarBorrador(reg);
  if (!v.ok) throw new Error('Registro de prueba inválido');
  return v.datos;
}

describe('publicación directa a Wikimedia Commons y Wikidata', () => {
  beforeEach(async () => {
    await db.registros.clear();
    await db.binarios.clear();
    await db.publicaciones.clear();
  });

  it('excluye automáticamente archivos restringidos al preparar el trabajo', () => {
    const pieza = crearPiezaAprobadaConDosFotos();
    const trabajo = prepararTrabajoPublicacion(pieza, { entorno: 'simulacion', incluirWikidata: true });

    expect(trabajo.archivos).toHaveLength(2);
    expect(trabajo.archivos[0]?.estado).toBe('pendiente');
    expect(trabajo.archivos[1]?.estado).toBe('excluido');
    expect(trabajo.archivos[1]?.motivoExclusion).toMatch(/excluida|Restringido/i);
    expect(trabajo.wikidata.estado).toBe('pendiente');
  });

  it('ejecuta simulación completa sin alterar el registro real en IndexedDB', async () => {
    const pieza = crearPiezaAprobadaConDosFotos();
    await guardarRegistro(pieza);

    const trabajo = prepararTrabajoPublicacion(pieza, { entorno: 'simulacion', incluirWikidata: true });
    const resultado = await ejecutarTrabajoPublicacion(trabajo, crearClienteSimulado(0), { pausaEntrePeticionesMs: 0 });

    expect(resultado.estado).toBe('completado');
    expect(resultado.archivos[0]?.estado).toBe('subido');
    expect(resultado.archivos[1]?.estado).toBe('excluido');
    expect(resultado.wikidata.estado).toBe('creado');
    expect(resultado.wikidata.qid).toMatch(/^Q\d+$/);

    // En simulación, el registro real conserva su estado 'aprobado' y no se contamina con QIDs ficticios.
    const guardado = await obtenerRegistro(pieza.id);
    expect(guardado?.revision.estado).toBe('aprobado');
    expect(guardado?.enlaces.wikidataQid).toBeUndefined();
  });

  it('es reanudable e idempotente tras un fallo en Wikidata y cierra el ciclo en entorno real', async () => {
    const pieza = crearPiezaAprobadaConDosFotos();
    await guardarRegistro(pieza);
    const blobImg = new Blob(['img-bytes'], { type: 'image/jpeg' });
    await db.binarios.put({
      archivoId: pieza.archivos[0]!.id,
      registroId: pieza.id,
      original: blobImg,
      miniatura: blobImg,
      actualizadoEn: '2026-11-27T10:00:00.000Z',
    });

    let llamadasCommons = 0;
    let llamadasWikidata = 0;
    let p18Recibido: string | undefined;

    const clienteConFalloInicial: ClientePublicacionWikimedia = {
      usuario: 'CuradoraTest',
      async subirArchivoCommons(entrada) {
        llamadasCommons += 1;
        return {
          estado: 'subido',
          nombreCommons: entrada.nombreArchivo,
          urlCommons: `https://test.commons.wikimedia.org/wiki/File:${encodeURIComponent(entrada.nombreArchivo)}`,
        };
      },
      async publicarElementoWikidata(entrada) {
        llamadasWikidata += 1;
        const p18 = entrada.declaraciones.find((d) => d.propiedad === 'P18');
        if (p18 && p18.valor.tipo === 'commons') p18Recibido = p18.valor.archivo;
        if (llamadasWikidata === 1) throw new Error('Corte temporal de red');
        return { estado: 'creado', qid: 'Q777888', url: 'https://test.wikidata.org/wiki/Q777888' };
      },
    };

    const trabajo = prepararTrabajoPublicacion(pieza, { entorno: 'pruebas', incluirWikidata: true });
    const intento1 = await ejecutarTrabajoPublicacion(trabajo, clienteConFalloInicial, { pausaEntrePeticionesMs: 0 });

    // Primer intento: Commons subió OK, Wikidata falló por red.
    expect(intento1.estado).toBe('error');
    expect(intento1.archivos[0]?.estado).toBe('subido');
    expect(intento1.wikidata.estado).toBe('error');
    expect(llamadasCommons).toBe(1);

    // Segundo intento (reanudar): NO vuelve a subir a Commons, solo completa Wikidata con P18 enlazado.
    const intento2 = await ejecutarTrabajoPublicacion(intento1, clienteConFalloInicial, { pausaEntrePeticionesMs: 0 });
    expect(intento2.estado).toBe('completado');
    expect(llamadasCommons).toBe(1);
    expect(llamadasWikidata).toBe(2);
    expect(p18Recibido).toContain('Didelphis marsupialis');

    // El registro en IndexedDB queda actualizado con URL de Commons, QID real y estado 'exportado'.
    const final = await obtenerRegistro(pieza.id);
    expect(final?.archivos[0]?.nombreCommons).toContain('Didelphis marsupialis');
    expect(final?.archivos[0]?.urlCommons).toContain('test.commons.wikimedia.org');
    expect(final?.enlaces.wikidataQid).toBe('Q777888');
    expect(final?.revision.estado).toBe('exportado');
  });

  it('serializa correctamente declaraciones a formato JSON de Wikibase omitiendo pendientes', () => {
    const payload = construirPayloadWbeditentity({
      etiquetas: { es: 'Didelphis marsupialis (MDP MAM-0104)' },
      descripciones: { es: 'espécimen de Didelphis marsupialis en Museo de Prueba' },
      declaraciones: [
        { propiedad: 'P31', valor: { tipo: 'item', qid: 'Q2114846' } },
        {
          propiedad: 'P217',
          valor: { tipo: 'texto', valor: 'MAM-0104' },
          calificadores: [{ propiedad: 'P195', valor: { tipo: 'item', qid: 'Q54321' } }],
        },
        { propiedad: 'P575', valor: { tipo: 'fecha', valor: '1987-05', precision: 'mes' } },
        { propiedad: 'P18', valor: { tipo: 'commons', archivo: 'Didelphis.jpg' } },
        { propiedad: 'P13914', valor: { tipo: 'pendiente', descripcion: 'Persona sin QID' } },
      ],
    });

    expect(payload.labels.es?.value).toBe('Didelphis marsupialis (MDP MAM-0104)');
    expect(payload.claims).toHaveLength(4);
    expect(payload.claims[0]?.mainsnak.datavalue.type).toBe('wikibase-entityid');
    expect(payload.claims[1]?.qualifiers?.P195?.[0]?.datavalue.type).toBe('wikibase-entityid');
    expect(payload.claims[2]?.mainsnak.datavalue.value).toMatchObject({
      time: '+1987-05-00T00:00:00Z',
      precision: 10,
    });
    expect(payload.claims[3]?.mainsnak.datavalue.value).toBe('Didelphis.jpg');
  });

  it('valida que un lote directo tenga siempre menos de 50 subidas', () => {
    expect(LIMITE_SUBIDAS_POR_LOTE).toBe(49);
    expect(validarLimiteLote(49).ok).toBe(true);
    const exceso = validarLimiteLote(50);
    expect(exceso.ok).toBe(false);
    expect(exceso.mensaje).toContain('menos de 50 subidas');
  });
});
