/**
 * Exportar: muestra qué piezas aprobadas pueden ir a cada destino y descarga
 * el ZIP con todos los archivos (src/export/zipBuilder.ts).
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { evaluarPublicacion } from '../../schema/index.ts';
import { listarRegistros } from '../../db/database.ts';
import { descargarBlob, generarPaqueteExportacion, type ResultadoExportacion } from '../../export/zipBuilder.ts';
import { Aviso, Boton, Encabezado, Tarjeta } from '../componentes/basicos.tsx';
import { diccionarioIncluido } from '../datos-demo.ts';
import { tituloRegistro } from '../utilidades.ts';

export function Exportar() {
  const aprobadas = useLiveQuery(() => listarRegistros({ estado: 'aprobado' }), []);
  const [resultado, setResultado] = useState<ResultadoExportacion>();
  const [error, setError] = useState<string>();
  const [generando, setGenerando] = useState(false);

  async function exportar() {
    setGenerando(true);
    setError(undefined);
    try {
      const diccionario = diccionarioIncluido();
      const r = await generarPaqueteExportacion(diccionario ? { diccionario } : {});
      setResultado(r);
      descargarBlob(r.zipBlob, r.nombreArchivoZip);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo generar el paquete.');
    } finally {
      setGenerando(false);
    }
  }

  return (
    <div className="space-y-5">
      <Encabezado titulo="Exportar">
        Prepara un archivo .zip con todo lo necesario para Wikimedia Commons, Wikidata, GBIF y catálogos en línea.
      </Encabezado>

      {aprobadas && aprobadas.length === 0 && (
        <Aviso tipo="alerta" titulo="No hay piezas aprobadas">
          Solo se exportan las piezas que una persona revisora aprobó. Abre una pieza y usa la sección «Revisión».
        </Aviso>
      )}

      {aprobadas && aprobadas.length > 0 && (
        <Tarjeta className="space-y-3">
          <h2 className="text-lg font-bold">{aprobadas.length} {aprobadas.length === 1 ? 'pieza aprobada' : 'piezas aprobadas'}</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-tinta/10">
                  <th className="py-2 pr-3">Pieza</th>
                  <th className="px-2 text-center">Commons</th>
                  <th className="px-2 text-center">Wikidata</th>
                  <th className="px-2 text-center">GBIF</th>
                </tr>
              </thead>
              <tbody>
                {aprobadas.map((r) => {
                  const d = evaluarPublicacion(r).destinos;
                  const marca = (ok: boolean) => (ok ? '✅' : '—');
                  return (
                    <tr key={r.id} className="border-b border-tinta/5">
                      <td className="py-2 pr-3">
                        <a className="font-semibold underline-offset-2 hover:underline" href={`#/pieza/${encodeURIComponent(r.id)}`}>{tituloRegistro(r)}</a>
                        <span className="block text-tinta/60">{r.numeroCatalogo}</span>
                      </td>
                      <td className="px-2 text-center">{marca(d.commons.apto)}</td>
                      <td className="px-2 text-center">{marca(d.wikidata.apto)}</td>
                      <td className="px-2 text-center">{marca(d.gbif.apto)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Boton className="w-full text-lg" disabled={generando} onClick={() => void exportar()}>
            {generando ? 'Preparando…' : '⬇ Descargar paquete .zip'}
          </Boton>
        </Tarjeta>
      )}

      {error && <Aviso tipo="error" titulo="No se pudo exportar">{error}</Aviso>}

      {resultado && (
        <Aviso tipo="exito" titulo={`Listo: ${resultado.nombreArchivoZip}`}>
          <ul className="list-disc pl-5">
            <li>{resultado.resumen.imagenesIncluidasCommons} imágenes para Wikimedia Commons</li>
            <li>{resultado.resumen.itemsWikidata} piezas para Wikidata</li>
            <li>{resultado.resumen.filasDarwinCore} especímenes para GBIF</li>
          </ul>
          <p className="mt-2">Dentro del .zip, el archivo <strong>LEEME.txt</strong> explica qué hacer con cada archivo y en qué orden.</p>
        </Aviso>
      )}
    </div>
  );
}
