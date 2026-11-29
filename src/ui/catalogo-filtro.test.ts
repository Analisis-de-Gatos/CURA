import { describe, expect, it } from 'vitest';
import { configuracionMuseo, nuevoRegistro, validarBorrador, type Registro } from '../schema/index.ts';
import {
  CRITERIOS_INICIALES,
  contarFiltrosSecundarios,
  filtrarYOrdenarCatalogo,
  opcionesColeccion,
  tieneFiltrosActivos,
} from './catalogo-filtro.ts';

const CONFIG_TEST = configuracionMuseo.parse({
  id: '00000000-0000-4000-8000-000000000001',
  institucion: { nombre: 'Museo de Prueba', codigo: 'MDP', ciudad: 'Mérida' },
  jurisdiccion: 'VE',
  colecciones: [
    { nombre: 'Mamíferos', codigo: 'MAM', perfilPredeterminado: 'biologico' },
    { nombre: 'Pintura', codigo: 'PIN', perfilPredeterminado: 'cultural' },
  ],
  licencias: { fotos: 'cc-by-4.0', datosGbif: 'cc-by-4.0' },
  cesionPersonal: { documentada: false },
  contactos: [],
  creado: '2026-11-20T10:00:00.000Z',
  modificado: '2026-11-20T10:00:00.000Z',
});

function crearRegistroValido(datos: unknown): Registro {
  const res = validarBorrador(datos);
  if (!res.ok || !res.datos) throw new Error(`Borrador inválido: ${JSON.stringify(res.errores)}`);
  return res.datos;
}

function crearMuestra(): Registro[] {
  const bio = crearRegistroValido(nuevoRegistro(CONFIG_TEST, { coleccion: 'MAM' }));
  if (bio.perfil !== 'biologico') throw new Error('Esperado biológico');
  const rBio: Registro = {
    ...bio,
    numeroCatalogo: 'MAM-0104',
    modificado: '2026-11-25T12:00:00.000Z',
    dwc: {
      ...bio.dwc,
      scientificName: 'Didelphis marsupialis',
      kingdom: 'Animalia',
      countryCode: 'VE',
      stateProvince: 'Mérida',
      locality: 'Parque Nacional Sierra Nevada',
      recordedBy: [{ nombre: 'Pedro Pérez' }],
    },
    sensibilidad: {
      especieAmenazada: true,
      restosHumanos: false,
      patrimonioIndigenaOComunitario: false,
      consentimientoComunitario: false,
    },
    procedencia: {
      fuente: 'ficha_papel',
      metodo: 'transcripcion_manual',
      transcripcion: 'Rabipelado colectado cerca del río Albarregas',
      archivoFuenteIds: [],
      porCampo: {},
    },
    archivos: [
      {
        id: '00000000-0000-4000-8000-000000000010',
        rol: 'especimen',
        nombreOriginal: 'didelphis.jpg',
        mime: 'image/jpeg',
        fechaCaptura: '2026-11-25',
      },
    ],
  };

  const cult = crearRegistroValido(nuevoRegistro(CONFIG_TEST, { coleccion: 'PIN' }));
  if (cult.perfil !== 'cultural') throw new Error('Esperado cultural');
  const rCult: Registro = {
    ...cult,
    numeroCatalogo: 'PIN-0008',
    modificado: '2026-11-27T12:00:00.000Z',
    revision: { estado: 'aprobado', historial: [] },
    dc: {
      ...cult.dc,
      type: 'pintura',
      title: 'Ávila desde Caracas',
      description: 'Óleo sobre tela del paisaje capitalino.',
      creator: [{ nombre: 'Armando Reverón' }],
    },
    archivos: [],
  };

  return [rBio, rCult];
}

describe('catalogo-filtro', () => {
  it('busca sin tildes ni mayúsculas con múltiples términos en ficha y metadatos', () => {
    const muestra = crearMuestra();
    const res1 = filtrarYOrdenarCatalogo(muestra, {
      ...CRITERIOS_INICIALES,
      consulta: 'merida albarregas',
    });
    expect(res1.map((r) => r.numeroCatalogo)).toEqual(['MAM-0104']);

    const res2 = filtrarYOrdenarCatalogo(muestra, {
      ...CRITERIOS_INICIALES,
      consulta: 'avila reveron',
    });
    expect(res2.map((r) => r.numeroCatalogo)).toEqual(['PIN-0008']);
  });

  it('filtra por perfil, colección, estado y criterios de calidad/sensibilidad', () => {
    const muestra = crearMuestra();

    expect(
      filtrarYOrdenarCatalogo(muestra, { ...CRITERIOS_INICIALES, perfil: 'cultural' }).map((r) => r.numeroCatalogo),
    ).toEqual(['PIN-0008']);

    expect(
      filtrarYOrdenarCatalogo(muestra, { ...CRITERIOS_INICIALES, coleccion: 'MAM' }).map((r) => r.numeroCatalogo),
    ).toEqual(['MAM-0104']);

    expect(
      filtrarYOrdenarCatalogo(muestra, { ...CRITERIOS_INICIALES, calidad: 'sin_fotos' }).map((r) => r.numeroCatalogo),
    ).toEqual(['PIN-0008']);

    expect(
      filtrarYOrdenarCatalogo(muestra, { ...CRITERIOS_INICIALES, calidad: 'sin_licencia' }).map((r) => r.numeroCatalogo),
    ).toEqual(['MAM-0104']);

    expect(
      filtrarYOrdenarCatalogo(muestra, { ...CRITERIOS_INICIALES, calidad: 'sensibles' }).map((r) => r.numeroCatalogo),
    ).toEqual(['MAM-0104']);
  });

  it('ordena por recientes, número de catálogo y título', () => {
    const muestra = crearMuestra();

    expect(
      filtrarYOrdenarCatalogo(muestra, { ...CRITERIOS_INICIALES, orden: 'modificado_desc' }).map(
        (r) => r.numeroCatalogo,
      ),
    ).toEqual(['PIN-0008', 'MAM-0104']);

    expect(
      filtrarYOrdenarCatalogo(muestra, { ...CRITERIOS_INICIALES, orden: 'catalogo_asc' }).map(
        (r) => r.numeroCatalogo,
      ),
    ).toEqual(['MAM-0104', 'PIN-0008']);

    expect(
      filtrarYOrdenarCatalogo(muestra, { ...CRITERIOS_INICIALES, orden: 'titulo_asc' }).map((r) => r.numeroCatalogo),
    ).toEqual(['PIN-0008', 'MAM-0104']);
  });

  it('calcula opciones de colección del museo y mantiene retiradas solo mientras tengan piezas', () => {
    const muestra = crearMuestra();
    expect(opcionesColeccion(muestra, CONFIG_TEST)).toEqual([
      { valor: 'MAM', texto: 'Mamíferos (MAM)', delMuseo: true },
      { valor: 'PIN', texto: 'Pintura (PIN)', delMuseo: true },
    ]);

    const sinPintura = {
      ...CONFIG_TEST,
      colecciones: CONFIG_TEST.colecciones.filter((c) => c.codigo !== 'PIN'),
    };
    // Si la pieza de PIN sigue registrada, permanece como opción retirada (delMuseo: false)
    expect(opcionesColeccion(muestra, sinPintura)).toEqual([
      { valor: 'MAM', texto: 'Mamíferos (MAM)', delMuseo: true },
      { valor: 'PIN', texto: 'Pintura (PIN)', delMuseo: false },
    ]);

    // Si se borran las piezas de PIN, desaparece del filtro
    const sinPiezasPin = muestra.filter((r) => r.coleccion?.codigo !== 'PIN');
    expect(opcionesColeccion(sinPiezasPin, sinPintura)).toEqual([
      { valor: 'MAM', texto: 'Mamíferos (MAM)', delMuseo: true },
    ]);

    expect(tieneFiltrosActivos(CRITERIOS_INICIALES)).toBe(false);
    expect(contarFiltrosSecundarios({ ...CRITERIOS_INICIALES, perfil: 'biologico', calidad: 'sensibles' })).toBe(2);
  });
});
