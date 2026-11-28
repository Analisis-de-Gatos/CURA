import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  aFilaDarwinCore, configuracionMuseo, creditoFoto, entradaDerechosPredeterminada, esPerfilGbif, evaluarDerechos,
  nuevoRegistro, opcionesExportacion, revisarCoherenciaConMuseo, titularDerechos, validarBorrador,
  validarParaExportar, type ConfiguracionMuseo,
} from '../index.ts';
import { cargarEjemplo } from '../ejemplos.test-util.ts';

const cargarConfig = (n: string): ConfiguracionMuseo =>
  configuracionMuseo.parse(
    JSON.parse(readFileSync(join(import.meta.dirname, '..', '..', '..', 'data', 'configuracion', `${n}.json`), 'utf8')),
  );

const ve = cargarConfig('museo-venezuela');
const mx = cargarConfig('museo-mexico');

describe('configuración del museo', () => {
  it('aplica valores por defecto', () => {
    expect(mx.licencias.plantillaCredito).toBe('Foto: {autor} / {museo}');
    expect(mx.cesionPersonal.documentada).toBe(false);
    expect(mx.publicacion.idioma).toBe('es');
  });

  it('rechaza siglas de colección repetidas', () => {
    const r = configuracionMuseo.safeParse({
      ...ve,
      colecciones: [
        { nombre: 'A', codigo: 'MAM' },
        { nombre: 'B', codigo: 'mam' },
      ],
    });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(['colecciones', 1, 'codigo']);
  });

  it('rechaza siglas con espacios', () => {
    expect(configuracionMuseo.safeParse({ ...ve, institucion: { nombre: 'X', codigo: 'MUSEO X' } }).success).toBe(false);
  });

  it('rechaza una licencia de datos que GBIF no acepta', () => {
    expect(configuracionMuseo.safeParse({ ...ve, licencias: { ...ve.licencias, datosGbif: 'cc-by-sa-4.0' } }).success).toBe(false);
  });

  it('exige el documento que respalda la cesión del personal', () => {
    const r = configuracionMuseo.safeParse({ ...ve, cesionPersonal: { documentada: true } });
    expect(r.error?.issues[0]?.path).toEqual(['cesionPersonal', 'referencia']);
  });
});

describe('nuevoRegistro', () => {
  it('rellena institución, colección y tipo de pieza desde la configuración', () => {
    const r = nuevoRegistro(ve, { coleccion: 'pal', id: '6f1c2a54-3b1e-4c1a-9d2e-8f7a6b5c4d3e', ahora: '2026-11-27T10:00:00Z' });
    expect(r.perfil).toBe('paleontologico');
    expect(r.institucion).toEqual({ nombre: 'Museo de Ciencias Naturales de Ejemplo', codigo: 'MCNE' });
    expect(r.coleccion).toEqual({ nombre: 'Colección Paleontológica', codigo: 'PAL' });
    expect(validarBorrador(r).ok).toBe(true);
  });

  it('falla con una colección desconocida o sin tipo de pieza', () => {
    expect(() => nuevoRegistro(ve, { coleccion: 'XYZ' })).toThrow(/no está/);
    expect(() => nuevoRegistro(ve)).toThrow(/tipo de pieza/);
  });
});

describe('derechos con la configuración', () => {
  const foto = { tipoToma: 'fotografia', autoriaToma: 'personal_museo', contenido: 'natural' } as const;

  it('el museo venezolano con cesión documentada no pide autorización foto por foto', () => {
    const e = entradaDerechosPredeterminada(ve, foto);
    expect(e.jurisdiccion).toBe('VE');
    expect(e.cesionToma).toBe(true);
    expect(evaluarDerechos(e).recomendada).toBe('cc-by-4.0');
  });

  it('el museo mexicano sin cesión documentada queda restringido hasta tener la autorización', () => {
    const e = entradaDerechosPredeterminada(mx, foto);
    expect(e.jurisdiccion).toBe('MX');
    expect(evaluarDerechos(e).recomendada).toBe('restringido');
    expect(evaluarDerechos({ ...e, cesionToma: true }).recomendada).toBe('cc-by-sa-4.0');
  });

  it('la misma ficha se evalúa con la ley del país del museo', () => {
    const ficha = {
      tipoToma: 'reproduccion_plana', autoriaToma: 'personal_museo', contenido: 'documento',
      autorContenido: { tipo: 'persona', anioFallecimiento: 1965 },
    } as const;
    expect(evaluarDerechos(entradaDerechosPredeterminada(ve, ficha), { anioActual: 2026 }).estadoContenido).toBe('dominio_publico');
    expect(evaluarDerechos(entradaDerechosPredeterminada(mx, ficha), { anioActual: 2026 }).estadoContenido).toBe('protegido');
  });

  it('crédito y titular según el formato del museo', () => {
    expect(creditoFoto(ve, 'Ana Pérez')).toBe('Foto: Ana Pérez / Museo de Ciencias Naturales de Ejemplo');
    expect(titularDerechos(mx)).toBe('Museo Regional de Historia Natural de Ejemplo');
  });
});

describe('exportación y coherencia', () => {
  it('la licencia del conjunto de datos de GBIF sale de la configuración', () => {
    const r = validarParaExportar(cargarEjemplo('biologico-valido'));
    if (!r.ok || !esPerfilGbif(r.datos)) throw new Error('ejemplo');
    expect(aFilaDarwinCore(r.datos, opcionesExportacion(mx)).license).toBe('https://creativecommons.org/licenses/by/4.0/');
  });

  it('avisa si un registro no coincide con el museo', () => {
    const r = validarParaExportar(cargarEjemplo('biologico-valido'));
    if (!r.ok) throw new Error('ejemplo');
    expect(revisarCoherenciaConMuseo(r.datos, ve)).toEqual([]);
    const avisos = revisarCoherenciaConMuseo(r.datos, mx);
    expect(avisos.join(' ')).toMatch(/MRHNE/);
    expect(avisos.join(' ')).toMatch(/ley de Venezuela/);
  });
});
