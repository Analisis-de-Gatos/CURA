import { describe, expect, it } from 'vitest';
import { SEMILLAS, conValor, leer } from './rutas.ts';

describe('conValor', () => {
  const base = { dwc: { eventDate: '1948', recordedBy: [{ nombre: 'A' }] }, n: 1 };

  it('cambia un valor anidado sin modificar el original', () => {
    const r = conValor(base, ['dwc', 'eventDate'], '1948-03');
    expect(r.dwc.eventDate).toBe('1948-03');
    expect(base.dwc.eventDate).toBe('1948');
    expect(r.dwc.recordedBy).toBe(base.dwc.recordedBy); // lo no tocado se comparte
  });

  it('borra la clave si el valor queda vacío', () => {
    expect('eventDate' in conValor(base, ['dwc', 'eventDate'], '  ').dwc).toBe(false);
  });

  it('edita elementos de listas por posición', () => {
    expect(leer(conValor(base, ['dwc', 'recordedBy', 0, 'nombre'], 'B'), ['dwc', 'recordedBy', 0, 'nombre'])).toBe('B');
  });

  it('crea objetos intermedios con sus valores obligatorios', () => {
    const r = conValor({}, ['procedencia', 'transcripcion'], 'texto', SEMILLAS) as Record<string, Record<string, unknown>>;
    expect(r.procedencia).toMatchObject({ fuente: 'ficha_papel', metodo: 'transcripcion_manual', transcripcion: 'texto' });
  });
});

describe('ayudaLlana', async () => {
  const { ayudaLlana } = await import('./campos.tsx');
  it('quita las referencias técnicas de las ayudas', () => {
    expect(ayudaLlana('Número que identifica la pieza en el museo (dwc:catalogNumber, Wikidata P217).')).toBe(
      'Número que identifica la pieza en el museo.',
    );
    expect(ayudaLlana('dcterms:type. En palabras simples: "microscopio".')).toBe('En palabras simples: "microscopio".');
    expect(ayudaLlana('Texto sin referencias (p. ej. 3 cm).')).toBe('Texto sin referencias (p. ej. 3 cm).');
    expect(ayudaLlana('Se exporta en dcterms:medium junto a los materiales.')).toBeUndefined();
    expect(ayudaLlana('Tal como aparece en la ficha, p. ej. "ca. 1890". Se exporta en dcterms:created si no hay fecha normalizada.')).toBe(
      'Tal como aparece en la ficha, p. ej. "ca. 1890".',
    );
  });
});

describe('guardar lo válido de un borrador con errores', async () => {
  const { quitarRuta, sinCamposInvalidos } = await import('./rutas.ts');
  const { validarBorrador } = await import('../../schema/index.ts');
  const validar = (r: unknown) => {
    const v = validarBorrador(r);
    return { ok: v.ok, rutasConError: v.errores.map((e) => e.ruta) };
  };

  it('quitarRuta elimina el elemento de lista completo', () => {
    expect(quitarRuta({ a: [{ x: 1 }, { x: 2 }] }, ['a', 0, 'x'])).toEqual({ a: [{ x: 2 }] });
    expect(quitarRuta({ a: { b: 1, c: 2 } }, ['a', 'b'])).toEqual({ a: { c: 2 } });
  });

  it('una medida vacía no impide guardar el nombre del objeto', () => {
    const borrador = {
      id: crypto.randomUUID(), perfil: 'cultural', creado: '2026-11-28T10:00:00Z', modificado: '2026-11-28T10:00:00Z',
      dc: { type: 'microscopio', medium: [{ nombre: 'latón' }], extent: [{ tipo: 'alto', unidad: 'cm' }] },
    };
    expect(validar(borrador).ok).toBe(false);
    const guardable = sinCamposInvalidos(borrador, validar) as typeof borrador;
    expect(guardable.dc).toEqual({ type: 'microscopio', medium: [{ nombre: 'latón' }], extent: [] });
  });

  it('una fecha mal escrita se omite y lo demás se guarda', () => {
    const borrador = {
      id: crypto.randomUUID(), perfil: 'biologico', creado: '2026-11-28T10:00:00Z', modificado: '2026-11-28T10:00:00Z',
      numeroCatalogo: 'X-1', dwc: { scientificName: 'Didelphis marsupialis', eventDate: 'marzo 1948' },
    };
    const guardable = sinCamposInvalidos(borrador, validar) as typeof borrador;
    expect(guardable.dwc).toEqual({ scientificName: 'Didelphis marsupialis' });
    expect(guardable.numeroCatalogo).toBe('X-1');
  });
});
