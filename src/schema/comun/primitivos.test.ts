import { describe, expect, it } from 'vitest';
import { codigoPais, fechaIso, qid, rangoDeFecha } from '../index.ts';

describe('fechaIso (dwc:eventDate)', () => {
  it.each(['1987', '1987-05', '1987-05-14', '1950/1959', '1987-05-14/1987-05-20', '2024-02-29'])(
    'acepta %s',
    (v) => expect(fechaIso.safeParse(v).success).toBe(true),
  );
  it.each(['ca. 1950', '1987-13', '2023-02-29', '14/05/1987', '1990/1980', '2999-01-01'])(
    'rechaza %s',
    (v) => expect(fechaIso.safeParse(v).success).toBe(false),
  );
  it('calcula el rango cubierto por fechas parciales', () => {
    expect(rangoDeFecha('1987-02')).toEqual({ inicio: '1987-02-01', fin: '1987-02-28' });
    expect(rangoDeFecha('1950/1959')).toEqual({ inicio: '1950-01-01', fin: '1959-12-31' });
  });
});

describe('identificadores', () => {
  it('valida QIDs de Wikidata', () => {
    expect(qid.safeParse('Q717').success).toBe(true);
    expect(qid.safeParse('q717').success).toBe(false);
    expect(qid.safeParse('Q0').success).toBe(false);
  });
  it('normaliza el código de país a mayúsculas', () => {
    expect(codigoPais.parse(' ve ')).toBe('VE');
    expect(codigoPais.safeParse('VEN').success).toBe(false);
  });
});
