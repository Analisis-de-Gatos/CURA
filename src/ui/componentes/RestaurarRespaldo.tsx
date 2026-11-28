/** Restaurar un respaldo .zip (piezas, imágenes y configuración del museo). */
import { useState } from 'react';
import { importarRespaldoCompleto } from '../../db/backup.ts';
import { Aviso, Boton } from './basicos.tsx';

export function RestaurarRespaldo({ primerUso = false }: { primerUso?: boolean }) {
  const [archivo, setArchivo] = useState<File>();
  const [reemplazar, setReemplazar] = useState(primerUso);
  const [trabajando, setTrabajando] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: 'exito' | 'error' | 'alerta'; texto: string }>();

  async function restaurar() {
    if (!archivo) return;
    setTrabajando(true);
    setMensaje(undefined);
    try {
      const r = await importarRespaldoCompleto(archivo, reemplazar);
      const partes = [`${r.registrosImportados} piezas y ${r.archivosImportados} imágenes restauradas`];
      if (r.configuracionRestaurada) partes.push('también la configuración del museo');
      if (r.rechazados.length) partes.push(`${r.rechazados.length} piezas no válidas se omitieron`);
      setMensaje({ tipo: r.rechazados.length ? 'alerta' : 'exito', texto: partes.join('; ') + '.' });
      setArchivo(undefined);
    } catch (e) {
      setMensaje({ tipo: 'error', texto: e instanceof Error ? e.message : 'No se pudo restaurar el respaldo.' });
    } finally {
      setTrabajando(false);
    }
  }

  return (
    <div className="space-y-3.5">
      <input
        type="file"
        accept=".zip,application/zip"
        aria-label="Archivo de respaldo"
        className="block w-full text-sm text-tinta-suave file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-md file:border file:border-borde-fuerte file:bg-marfil file:px-4 file:font-semibold file:text-tinta file:transition hover:file:bg-archivo"
        onChange={(e) => setArchivo(e.target.files?.[0])}
      />
      {!primerUso && (
        <fieldset className="space-y-2">
          <legend className="sr-only">Cómo restaurar</legend>
          <label className={`flex cursor-pointer gap-3 rounded-md border p-3 text-sm transition ${!reemplazar ? 'border-herbario bg-herbario-claro/45' : 'border-borde bg-marfil'}`}>
            <input type="radio" name="modo-restaurar" className="mt-0.5 size-4.5 accent-herbario" checked={!reemplazar} onChange={() => setReemplazar(false)} />
            <span>
              <strong className="text-tinta">Añadir</strong>{' '}
              <span className="text-tinta-suave">a lo que ya hay (las piezas con el mismo identificador se actualizan)</span>
            </span>
          </label>
          <label className={`flex cursor-pointer gap-3 rounded-md border p-3 text-sm transition ${reemplazar ? 'border-terracota bg-terracota-claro/50' : 'border-borde bg-marfil'}`}>
            <input type="radio" name="modo-restaurar" className="mt-0.5 size-4.5 accent-terracota" checked={reemplazar} onChange={() => setReemplazar(true)} />
            <span>
              <strong className="text-tinta">Reemplazar todo:</strong>{' '}
              <span className="text-tinta-suave">borra lo de este dispositivo y deja solo el respaldo</span>
            </span>
          </label>
        </fieldset>
      )}
      {reemplazar && !primerUso && (
        <Aviso tipo="alerta">Se borrarán todas las piezas y fotos de este dispositivo antes de restaurar.</Aviso>
      )}
      <Boton
        variante={reemplazar && !primerUso ? 'peligro' : 'secundario'}
        disabled={!archivo || trabajando}
        onClick={() => void restaurar()}
      >
        {trabajando ? 'Restaurando…' : 'Restaurar respaldo'}
      </Boton>
      {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}
    </div>
  );
}
