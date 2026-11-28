import { describe, expect, it } from 'vitest';
import { sugerirCodigoPais, sugerirFechaIso } from './normalizacion.ts';

describe('sugerirFechaIso', () => {
  it.each([
    ['marzo 1948', '1948-03'],
    ['Marzo de 1948', '1948-03'],
    ['14 de mayo de 1987', '1987-05-14'],
    ['14/05/1987', '1987-05-14'],
    ['14-V-1987', '1987-05-14'],
    ['14.v.1987', '1987-05-14'],
    ['V-1987', '1987-05'],
    ['1950-1959', '1950/1959'],
    ['1987-05-14', '1987-05-14'],
    ['1948', '1948'],
    ['sept. 1960', '1960-09'],
  ])('%s → %s', (texto, esperado) => expect(sugerirFechaIso(texto)?.valor).toBe(esperado));

  it('avisa cuando el año tiene 2 cifras', () => {
    expect(sugerirFechaIso('3 mar 48')).toEqual({ valor: '1948-03-03', nota: expect.stringMatching(/19/) });
  });

  it.each(['ca. 1950', 'hacia 1890', 'primavera', '31/02/1987', '2099', 'siglo XIX', ''])('no inventa nada con «%s»', (t) =>
    expect(sugerirFechaIso(t)).toBeUndefined(),
  );
});

describe('sugerirCodigoPais', () => {
  it.each([['Venezuela', 'VE'], ['méxico', 'MX'], ['  República Dominicana ', 'DO'], ['Atlántida', undefined]])(
    '%s → %s',
    (n, c) => expect(sugerirCodigoPais(n)).toBe(c),
  );
});
