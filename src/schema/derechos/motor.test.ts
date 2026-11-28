import { describe, expect, it } from 'vitest';
import { evaluarDerechos, type EntradaDerechos } from '../index.ts';

const ANIO = 2026;
const fotoPersonal: EntradaDerechos = {
  tipoToma: 'fotografia',
  autoriaToma: 'personal_museo',
  cesionToma: true,
  contenido: 'natural',
};

describe('motor de derechos', () => {
  it('foto de espécimen por personal con cesión → licencias libres, recomienda CC BY 4.0', () => {
    const r = evaluarDerechos(fotoPersonal, { anioActual: ANIO });
    expect(r.estadoContenido).toBe('sin_derechos');
    expect(r.licenciasPermitidas).toEqual(['cc0-1.0', 'cc-by-4.0', 'cc-by-sa-4.0', 'cc-by-nc-4.0', 'restringido']);
    expect(r.recomendada).toBe('cc-by-4.0');
    expect(r.plantillasCommons).toEqual(['Cc-by-4.0']);
    expect(r.aptoPara).toEqual({ commons: true, wikidata: true, gbif: true });
  });

  it('respeta la licencia preferida si es posible', () => {
    const r = evaluarDerechos({ ...fotoPersonal, licenciaPreferida: 'cc-by-sa-4.0' }, { anioActual: ANIO });
    expect(r.recomendada).toBe('cc-by-sa-4.0');
    expect(r.aptoPara.gbif).toBe(false); // GBIF no acepta BY-SA
  });

  it('CC BY-NC sirve para GBIF pero no para Commons/Wikidata', () => {
    const r = evaluarDerechos({ ...fotoPersonal, licenciaPreferida: 'cc-by-nc-4.0' }, { anioActual: ANIO });
    expect(r.aptoPara).toEqual({ commons: false, wikidata: false, gbif: true });
  });

  it('sin cesión del fotógrafo → restringido', () => {
    const r = evaluarDerechos({ ...fotoPersonal, cesionToma: false }, { anioActual: ANIO });
    expect(r.licenciasPermitidas).toEqual(['restringido']);
    expect(r.motivos.join(' ')).toMatch(/autorización escrita/);
  });

  it('fotógrafo desconocido → restringido', () => {
    const r = evaluarDerechos({ ...fotoPersonal, autoriaToma: 'desconocida' }, { anioActual: ANIO });
    expect(r.recomendada).toBe('restringido');
  });

  describe('escaneo de ficha (Venezuela, 60 años post mortem)', () => {
    const escaneo = (anioFallecimiento?: number): EntradaDerechos => ({
      tipoToma: 'reproduccion_plana',
      autoriaToma: 'personal_museo',
      contenido: 'documento',
      autorContenido: { tipo: 'persona', anioFallecimiento },
    });
    it('autor fallecido en 1965 → dominio público desde 2026', () => {
      const r = evaluarDerechos(escaneo(1965), { anioActual: ANIO });
      expect(r.estadoToma).toBe('sin_derechos');
      expect(r.estadoContenido).toBe('dominio_publico');
      expect(r.recomendada).toBe('dominio-publico');
      expect(r.plantillasCommons).toContain('PD-Venezuela');
    });
    it('autor fallecido en 1966 → aún protegido (libre en 2027)', () => {
      const r = evaluarDerechos(escaneo(1966), { anioActual: ANIO });
      expect(r.estadoContenido).toBe('protegido');
      expect(r.licenciasPermitidas).toEqual(['restringido']);
    });
    it('protegido pero con autorización del titular → licencias libres', () => {
      const r = evaluarDerechos({ ...escaneo(1990), autorizacionContenido: true }, { anioActual: ANIO });
      expect(r.recomendada).toBe('cc-by-4.0');
      expect(r.alertas.join(' ')).toMatch(/autorización del contenido/);
    });
    it('sin año de fallecimiento → indeterminado y restringido', () => {
      const r = evaluarDerechos(escaneo(undefined), { anioActual: ANIO });
      expect(r.estadoContenido).toBe('indeterminado');
      expect(r.recomendada).toBe('restringido');
    });
    it('avisa de revisar el estado en EE. UU. para Commons', () => {
      const r = evaluarDerechos(escaneo(1950), { anioActual: ANIO });
      expect(r.alertas.join(' ')).toMatch(/EE\. UU\./);
    });
  });

  it('fotografía antigua: 60 años desde su publicación', () => {
    const r = evaluarDerechos(
      {
        tipoToma: 'reproduccion_plana',
        autoriaToma: 'personal_museo',
        contenido: 'obra_2d',
        autorContenido: { tipo: 'persona', esFotografia: true, anioPublicacion: 1960, anioFallecimiento: 2000 },
      },
      { anioActual: ANIO },
    );
    expect(r.estadoContenido).toBe('dominio_publico');
  });

  it('personas reconocibles sin consentimiento → restringido', () => {
    const r = evaluarDerechos({ ...fotoPersonal, personasIdentificables: true }, { anioActual: ANIO });
    expect(r.recomendada).toBe('restringido');
  });

  it('restos humanos bloquean la publicación', () => {
    const r = evaluarDerechos(fotoPersonal, {
      anioActual: ANIO,
      sensibilidad: { especieAmenazada: false, restosHumanos: true, patrimonioIndigenaOComunitario: false, consentimientoComunitario: false },
    });
    expect(r.licenciasPermitidas).toEqual(['restringido']);
  });

  it('especie amenazada: permite licenciar pero avisa de quitar el GPS', () => {
    const r = evaluarDerechos(fotoPersonal, {
      anioActual: ANIO,
      sensibilidad: { especieAmenazada: true, restosHumanos: false, patrimonioIndigenaOComunitario: false, consentimientoComunitario: false },
    });
    expect(r.recomendada).toBe('cc-by-4.0');
    expect(r.alertas.join(' ')).toMatch(/GPS/);
  });

  it('entrada inválida → restringido, sin lanzar', () => {
    const r = evaluarDerechos({ contenido: 'natural' } as EntradaDerechos, { anioActual: ANIO });
    expect(r.recomendada).toBe('restringido');
  });

  describe('México (vida + 100, no retroactivo antes de 1952)', () => {
    const ficha = (autorContenido: EntradaDerechos['autorContenido']): EntradaDerechos => ({
      jurisdiccion: 'MX',
      tipoToma: 'reproduccion_plana',
      autoriaToma: 'personal_museo',
      contenido: 'documento',
      autorContenido,
    });
    it('autor fallecido en 1940 → dominio público por la regla transitoria', () => {
      const r = evaluarDerechos(ficha({ tipo: 'persona', anioFallecimiento: 1940 }), { anioActual: ANIO });
      expect(r.estadoContenido).toBe('dominio_publico');
      expect(r.plantillasCommons).toContain('PD-Mexico');
    });
    it('autor fallecido en 1960 → protegido hasta 2060', () => {
      const r = evaluarDerechos(ficha({ tipo: 'persona', anioFallecimiento: 1960 }), { anioActual: ANIO });
      expect(r.estadoContenido).toBe('protegido');
      expect(r.motivos.join(' ')).toMatch(/2060/);
    });
    it('obra anónima → libre mientras no se identifique al autor, con alerta', () => {
      const r = evaluarDerechos(ficha({ tipo: 'desconocido' }), { anioActual: ANIO });
      expect(r.estadoContenido).toBe('dominio_publico');
      expect(r.alertas.join(' ')).toMatch(/identificar al autor/);
    });
    it('la misma ficha anónima en Venezuela necesita el año de publicación', () => {
      const r = evaluarDerechos({ ...ficha({ tipo: 'desconocido' }), jurisdiccion: 'VE' }, { anioActual: ANIO });
      expect(r.estadoContenido).toBe('indeterminado');
    });
  });

  it('obra de un organismo público venezolano → dominio público con PD-VenezuelaGov', () => {
    const r = evaluarDerechos(
      { tipoToma: 'reproduccion_plana', autoriaToma: 'personal_museo', contenido: 'documento', autorContenido: { tipo: 'gobierno' } },
      { anioActual: ANIO },
    );
    expect(r.plantillasCommons).toContain('PD-VenezuelaGov');
  });
});
