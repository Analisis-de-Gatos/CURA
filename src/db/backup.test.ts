import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cargarEjemplo } from '../schema/ejemplos.test-util.ts';

vi.mock('./fileUtils.ts', async (original) => {
  const real = await original<typeof import('./fileUtils.ts')>();
  return {
    ...real,
    generarMiniatura: async (b: Blob) => b,
    procesarArchivoCapturado: async (file: Blob) => ({ sha256: await real.calcularSha256(file), original: file, miniatura: file, tamanoBytes: file.size, mime: file.type }),
  };
});

const { db, guardarConfiguracionMuseo, guardarRegistro, obtenerConfiguracionActiva, listarRegistros, obtenerImagenesOriginales } = await import('./database.ts');
const { exportarRespaldoCompleto, importarRespaldoCompleto } = await import('./backup.ts');

const config = JSON.parse(readFileSync(join(import.meta.dirname, '..', '..', 'data', 'configuracion', 'museo-venezuela.json'), 'utf8'));
const vaciar = async () => Promise.all([db.registros.clear(), db.binarios.clear(), db.configuracion.clear()]);

describe('respaldo completo', () => {
  beforeEach(vaciar);

  it('guarda y restaura piezas, imágenes y configuración del museo', async () => {
    await guardarConfiguracionMuseo(config);
    const r = cargarEjemplo('cultural-valido') as { id: string; archivos: { id: string }[] };
    await guardarRegistro(r, [{ archivoId: r.archivos[0]!.id, file: new Blob([new Uint8Array([7, 8, 9])], { type: 'image/jpeg' }) }]);

    const zip = await exportarRespaldoCompleto();
    await vaciar(); // como si fuera otro dispositivo

    const res = await importarRespaldoCompleto(zip);
    expect(res).toMatchObject({ registrosImportados: 1, archivosImportados: 1, rechazados: [], configuracionRestaurada: true });
    expect((await obtenerConfiguracionActiva())?.institucion.codigo).toBe('MCNE');
    expect((await listarRegistros()).map((x) => x.id)).toEqual([r.id]);
    expect([...((await obtenerImagenesOriginales([r.id])).get(r.archivos[0]!.id) ?? [])]).toEqual([7, 8, 9]);
  });

  it('al añadir (sin reemplazar) no cambia la configuración que ya existe', async () => {
    await guardarConfiguracionMuseo(config);
    const zip = await exportarRespaldoCompleto();
    await guardarConfiguracionMuseo({ ...config, id: crypto.randomUUID(), institucion: { nombre: 'Otro museo', codigo: 'OTRO' } });
    const res = await importarRespaldoCompleto(zip, false);
    expect(res.configuracionRestaurada).toBe(false);
    expect((await obtenerConfiguracionActiva())?.institucion.codigo).toBe('OTRO');
  });
});
