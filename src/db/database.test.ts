import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cargarEjemplo, nombresEjemplos } from '../schema/ejemplos.test-util.ts';

// La miniatura usa canvas (solo existe en el navegador): en las pruebas se simula.
// Se simula con una pausa real (setTimeout), como el canvas del navegador, para comprobar
// que el procesamiento ocurre FUERA de la transacción de Dexie.
vi.mock('./fileUtils.ts', async (original) => {
  const real = await original<typeof import('./fileUtils.ts')>();
  return {
    ...real,
    generarMiniatura: async (b: Blob) => {
      await new Promise((r) => setTimeout(r, 5));
      return b;
    },
    procesarArchivoCapturado: async (file: Blob) => {
      await new Promise((r) => setTimeout(r, 5));
      return { sha256: await real.calcularSha256(file), original: file, miniatura: file, tamanoBytes: file.size, mime: file.type };
    },
  };
});

const {
  db, ErrorValidacion, contarPorEstado, eliminarRegistro, guardarConfiguracionMuseo, guardarRegistro, listarRegistros,
  obtenerConfiguracionActiva, obtenerImagenesOriginales, obtenerRegistroCompleto, precargarRegistrosJson,
} = await import('./database.ts');

const config = JSON.parse(
  readFileSync(join(import.meta.dirname, '..', '..', 'data', 'configuracion', 'museo-venezuela.json'), 'utf8'),
);

beforeEach(async () => {
  await db.registros.clear();
  await db.binarios.clear();
  await db.configuracion.clear();
});

describe('base de datos local', () => {
  it('guarda un registro con su imagen, calcula la huella y la asocia al archivo', async () => {
    const r = structuredClone(cargarEjemplo('biologico-valido')) as { id: string; archivos: { id: string; sha256?: string }[] };
    const foto = r.archivos[0]!;
    delete foto.sha256;
    const blob = new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' });

    await guardarRegistro(r, [{ archivoId: foto.id, file: blob }]);

    const completo = await obtenerRegistroCompleto(r.id);
    expect(completo?.registro.archivos[0]?.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(completo?.binarios.get(foto.id)?.registroId).toBe(r.id);
    const bytes = await obtenerImagenesOriginales([r.id]);
    expect([...(bytes.get(foto.id) ?? [])]).toEqual([1, 2, 3]);
  });

  it('rechaza un registro con formato incorrecto y explica por qué', async () => {
    const malo = { ...cargarEjemplo('biologico-valido'), dwc: { decimalLatitude: 95 } };
    await expect(guardarRegistro(malo)).rejects.toBeInstanceOf(ErrorValidacion);
    await guardarRegistro(malo).catch((e: InstanceType<typeof ErrorValidacion>) => {
      expect(e.errores[0]?.mensaje).toMatch(/latitud/i);
    });
  });

  it('guarda borradores incompletos (sin exigir campos obligatorios)', async () => {
    await guardarRegistro({ id: crypto.randomUUID(), perfil: 'cultural', creado: new Date().toISOString(), modificado: new Date().toISOString() });
    expect((await listarRegistros()).length).toBe(1);
  });

  it('precarga las muestras, filtra por estado y cuenta', async () => {
    const datos = nombresEjemplos().map(cargarEjemplo);
    const r = await precargarRegistrosJson(datos);
    expect(r.importados).toBe(datos.length - 1);
    expect(r.rechazados).toHaveLength(1); // el ejemplo inválido (fecha futura)
    expect((await listarRegistros({ estado: 'aprobado' })).length).toBe(5);
    expect((await listarRegistros({ perfil: 'cultural' })).length).toBe(1);
    expect((await contarPorEstado()).aprobado).toBe(5);
  });

  it('elimina un registro con sus imágenes', async () => {
    const r = cargarEjemplo('cultural-valido') as { id: string; archivos: { id: string }[] };
    await guardarRegistro(r, [{ archivoId: r.archivos[0]!.id, file: new Blob(['x'], { type: 'image/jpeg' }) }]);
    await eliminarRegistro(r.id);
    expect(await db.binarios.count()).toBe(0);
  });

  it('guarda una sola configuración de museo válida', async () => {
    await guardarConfiguracionMuseo(config);
    await guardarConfiguracionMuseo({ ...config, id: crypto.randomUUID() });
    expect(await db.configuracion.count()).toBe(1);
    expect((await obtenerConfiguracionActiva())?.jurisdiccion).toBe('VE');
    await expect(guardarConfiguracionMuseo({ ...config, jurisdiccion: 'XX' })).rejects.toBeInstanceOf(ErrorValidacion);
  });
});
