import { describe, expect, it } from 'vitest';
import {
  evaluarPublicacion, transicionar, validarBorrador, validarParaExportar, type Registro,
} from '../index.ts';
import { cargarEjemplo, nombresEjemplos } from '../ejemplos.test-util.ts';

const VALIDOS = nombresEjemplos().filter((n) => !n.includes('invalido'));
const clonar = <T>(x: T): T => structuredClone(x);

describe('ejemplos de data/ejemplos', () => {
  it.each(VALIDOS)('%s es publicable', (nombre) => {
    const r = validarParaExportar(cargarEjemplo(nombre));
    expect(r.errores).toEqual([]);
    expect(r.ok).toBe(true);
  });

  it('el ejemplo inválido falla con mensajes en español y nombres de campo legibles', () => {
    const r = validarParaExportar(cargarEjemplo('biologico-invalido'));
    expect(r.ok).toBe(false);
    const campos = r.errores.map((e) => e.campo);
    expect(campos).toEqual(
      expect.arrayContaining(['Fecha de colecta', 'Longitud (decimal)', 'Nombre científico', 'Fotos y escaneos › n.º 1 › Licencia']),
    );
  });
});

describe('dos niveles de validación', () => {
  const minimo = {
    id: '6f1c2a54-3b1e-4c1a-9d2e-8f7a6b5c4d3e',
    perfil: 'biologico',
    creado: '2026-11-20T10:00:00-04:00',
    modificado: '2026-11-20T10:00:00-04:00',
  };

  it('un borrador casi vacío se puede guardar', () => {
    const r = validarBorrador(minimo);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.datos.revision.estado).toBe('borrador');
      expect(r.datos.sensibilidad.especieAmenazada).toBe(false);
    }
  });

  it('el mismo borrador no es publicable y dice qué falta', () => {
    const r = validarParaExportar(minimo);
    expect(r.ok).toBe(false);
    const mensajes = r.errores.map((e) => e.mensaje).join(' ');
    expect(mensajes).toMatch(/número de catálogo/);
    expect(mensajes).toMatch(/nombre científico/);
    expect(mensajes).toMatch(/al menos una foto/);
    // Los campos opcionales también muestran su nombre legible.
    expect(r.errores.find((e) => e.ruta === 'procedencia')?.campo).toBe('Procedencia de los datos');
  });

  it('el borrador sí rechaza formatos imposibles', () => {
    const r = validarBorrador({ ...minimo, dwc: { decimalLatitude: 95, decimalLongitude: 0 } });
    expect(r.ok).toBe(false);
  });

  it('rechaza un perfil desconocido', () => {
    expect(validarBorrador({ ...minimo, perfil: 'astronomico' }).ok).toBe(false);
  });

  it('el perfil cultural exige nombre y descripción del objeto', () => {
    const r = validarParaExportar({ ...cargarEjemplo('cultural-valido'), dc: {} });
    expect(r.errores.map((e) => e.ruta)).toEqual(expect.arrayContaining(['dc.type', 'dc.description']));
  });

  it('una licencia BY sin crédito no es publicable', () => {
    const d = clonar(cargarEjemplo('biologico-valido')) as { archivos: { licencia: { atribucion?: string } }[] };
    delete d.archivos[0]!.licencia.atribucion;
    const r = validarParaExportar(d);
    expect(r.errores.map((e) => e.ruta)).toContain('archivos.0.licencia.atribucion');
  });
});

describe('flujo de revisión', () => {
  it('permite borrador → en_revision → aprobado y guarda historial', () => {
    let rev = { estado: 'borrador' as const, historial: [] };
    const r1 = transicionar(rev, 'en_revision', 'María');
    const r2 = transicionar(r1, 'aprobado', 'Luis', undefined, '2026-11-21T10:00:00Z');
    expect(r2.estado).toBe('aprobado');
    expect(r2.historial).toHaveLength(2);
    expect(() => transicionar(rev, 'exportado', 'María')).toThrow();
  });
  it('devolver exige comentario', () => {
    expect(() => transicionar({ estado: 'en_revision', historial: [] }, 'devuelto', 'Luis')).toThrow(/explicar/);
  });
});

describe('evaluarPublicacion', () => {
  const cargar = (n: string): Registro => {
    const r = validarParaExportar(cargarEjemplo(n));
    if (!r.ok) throw new Error(n);
    return r.datos;
  };

  it('biológico aprobado puede ir a GBIF, Wikidata y Commons', () => {
    const e = evaluarPublicacion(cargar('biologico-valido'));
    expect(e.bloqueos).toEqual([]);
    expect([e.destinos.gbif.apto, e.destinos.wikidata.apto, e.destinos.commons.apto]).toEqual([true, true, true]);
  });

  it('cultural y geológico no van a GBIF', () => {
    expect(evaluarPublicacion(cargar('cultural-valido')).destinos.gbif.apto).toBe(false);
    expect(evaluarPublicacion(cargar('geologico-valido')).destinos.gbif.apto).toBe(false);
  });

  it('un registro no aprobado queda bloqueado', () => {
    const r = cargar('biologico-valido');
    const e = evaluarPublicacion({ ...r, revision: { estado: 'en_revision', historial: [] } });
    expect(e.destinos.wikidata.apto).toBe(false);
  });

  it('patrimonio indígena sin consentimiento bloquea todos los destinos', () => {
    const r = cargar('cultural-valido');
    const e = evaluarPublicacion({ ...r, sensibilidad: { ...r.sensibilidad, patrimonioIndigenaOComunitario: true } });
    expect(Object.values(e.destinos).every((d) => !d.apto)).toBe(true);
  });
});
