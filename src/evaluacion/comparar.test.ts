import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { compararRegistro, evaluarPruebaDeUso, informeMarkdown } from './comparar.ts';

const dir = join(import.meta.dirname, '..', '..', 'data', 'prueba-uso');
const leer = (sub: string) =>
  readdirSync(join(dir, sub)).filter((f) => f.endsWith('.json')).sort().map((f) => JSON.parse(readFileSync(join(dir, sub, f), 'utf8')));
const referencia = leer('referencia');
const participante = leer('participante-ejemplo');

describe('evaluación de la prueba de uso', () => {
  const r = evaluarPruebaDeUso(referencia, participante);

  it('un registro idéntico a la referencia tiene 100 %', () => {
    const c = compararRegistro(referencia[0], structuredClone(referencia[0]));
    expect(c.conteo.precision).toBe(1);
    expect(c.conteo.incorrecto + c.conteo.faltante).toBe(0);
  });

  it('detecta cada error introducido en el participante de ejemplo', () => {
    const errores = r.registros.flatMap((reg) =>
      reg.campos.filter((c) => c.resultado === 'incorrecto' || c.resultado === 'faltante').map((c) => `${reg.clave}:${c.ruta}`),
    );
    expect(errores.sort()).toEqual(
      [
        'MAM-0104:dwc.eventDate',
        'MAM-0104:dwc.decimalLongitude',
        'MAM-0104:archivos.especimen.licencia',
        'PAL-0012:dwc.formation',
        'GEO-0450:muestra.dimensiones',
        'HIST-0031:dc.medium',
      ].sort(),
    );
  });

  it('las diferencias de mayúsculas o acentos cuentan como "casi", no como error', () => {
    const casi = r.registros.flatMap((reg) => reg.campos.filter((c) => c.resultado === 'casi').map((c) => c.ruta));
    expect(casi.sort()).toEqual(['dc.type', 'dwc.locality']);
  });

  it('no cuenta lo que rellena la configuración ni las casillas sin marcar', () => {
    const rutas = r.registros.flatMap((reg) => reg.campos.map((c) => c.ruta));
    expect(rutas.some((x) => x.startsWith('institucion') || x.startsWith('coleccion') || x === 'perfil')).toBe(false);
    expect(rutas).not.toContain('sensibilidad.restosHumanos');
  });

  it('una pieza no registrada cuenta todos sus campos como faltantes', () => {
    const e = evaluarPruebaDeUso(referencia, participante.slice(1));
    const falta = e.registros.find((x) => !x.encontrado);
    expect(falta?.conteo.precision).toBe(0);
  });

  it('el informe usa nombres legibles y no rompe las tablas', () => {
    const md = informeMarkdown(r);
    expect(md).toContain('Fecha de colecta');
    expect(md).toContain('Licencia de: Foto de la pieza');
    expect(md).toContain('latón \\| vidrio');
    expect(md).toMatch(/Precisión global: \d+ %/);
  });
});
