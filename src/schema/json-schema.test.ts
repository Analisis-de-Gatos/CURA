import { Ajv2020 } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { registroBorrador } from './index.ts';
import { cargarEjemplo, nombresEjemplos } from './ejemplos.test-util.ts';

describe('JSON Schema exportado', () => {
  const json = z.toJSONSchema(registroBorrador, { io: 'input', unrepresentable: 'any', target: 'draft-2020-12' });
  const ajv = new Ajv2020({ strict: false, allErrors: true });
  addFormats.default(ajv);
  const validar = ajv.compile(json);

  it.each(nombresEjemplos().filter((n) => !n.includes('invalido')))('%s valida también con Ajv', (n) => {
    const ok = validar(cargarEjemplo(n));
    expect(validar.errors ?? []).toEqual([]);
    expect(ok).toBe(true);
  });

  it('rechaza un perfil desconocido', () => {
    expect(validar({ ...cargarEjemplo('biologico-valido'), perfil: 'astronomico' })).toBe(false);
  });
});
