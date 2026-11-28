/**
 * Exportar: resumen de cobertura por destino (Commons, Wikidata, GBIF),
 * tabla de piezas aprobadas y banda destacada de descarga .zip sin servidor.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { evaluarPublicacion } from '../../schema/index.ts';
import { listarRegistros } from '../../db/database.ts';
import { descargarBlob, generarPaqueteExportacion, type ResultadoExportacion } from '../../export/zipBuilder.ts';
import { Aviso, Encabezado, SelloPerfil, Tarjeta } from '../componentes/basicos.tsx';
import { diccionarioIncluido } from '../datos-demo.ts';
import { esNombreCientifico, tituloRegistro } from '../utilidades.ts';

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

  const evaluaciones = aprobadas?.map((r) => ({ registro: r, destinos: evaluarPublicacion(r).destinos })) ?? [];
  const total = evaluaciones.length;
  const aptasCommons = evaluaciones.filter((x) => x.destinos.commons.apto).length;
  const aptasWikidata = evaluaciones.filter((x) => x.destinos.wikidata.apto).length;
  const aptasGbif = evaluaciones.filter((x) => x.destinos.gbif.apto).length;

  return (
    <div className="space-y-6">
      <Encabezado titulo="Exportar paquete ZIP">
        Genera en tu navegador (costo $0, sin servidor) los archivos listos para Wikimedia Commons, Wikidata y GBIF, excluyendo automáticamente toda imagen restringida.
      </Encabezado>

      {aprobadas && total === 0 && (
        <Aviso tipo="alerta" titulo="Aún no hay piezas aprobadas para exportar">
          Solo se incluyen las piezas aprobadas en revisión. Abre cualquier pieza del catálogo, verifica sus derechos y apruébala en el paso «Revisar».
        </Aviso>
      )}

      {aprobadas && total > 0 && (
        <>
          {/* Resumen visual de cobertura por destino */}
          <div className="grid gap-3.5 sm:grid-cols-3">
            <TarjetaDestino
              nombre="Wikimedia Commons"
              archivo="OpenRefine + wikitexto"
              aptas={aptasCommons}
              total={total}
              tono="herbario"
            />
            <TarjetaDestino
              nombre="Wikidata"
              archivo="QuickStatements + P18"
              aptas={aptasWikidata}
              total={total}
              tono="exportar"
            />
            <TarjetaDestino
              nombre="GBIF"
              archivo="darwin_core.csv"
              aptas={aptasGbif}
              total={total}
              tono="ambar"
            />
          </div>

          {/* Banda destacada herbario de generación y descarga */}
          <section className="banda-herbario flex flex-col justify-between gap-5 rounded-2xl p-5 text-marfil sm:flex-row sm:items-center sm:p-6">
            <div className="space-y-1.5">
              <h2 className="font-serif text-2xl font-medium leading-tight text-marfil">
                {total} {total === 1 ? 'pieza aprobada lista' : 'piezas aprobadas listas'} para descargar
              </h2>
              <p className="max-w-xl text-sm leading-relaxed text-marfil/85">
                El paquete incluye CSV Darwin Core, wikitexto con licencias individuales, QuickStatements con QIDs y únicamente las fotos verificadas.
              </p>
            </div>
            <button
              type="button"
              disabled={generando}
              onClick={() => void exportar()}
              className="inline-flex min-h-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-marfil px-6 text-sm font-bold text-tinta shadow-[0_2px_10px_rgba(14,34,41,0.25)] transition-[transform,background-color,box-shadow] duration-150 hover:bg-papel active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-55"
            >
              {generando ? 'Empaquetando archivos…' : 'Descargar paquete .zip'}
            </button>
          </section>

          {error && (
            <Aviso tipo="error" titulo="No se pudo generar el paquete">
              {error}
            </Aviso>
          )}

          {resultado && (
            <Aviso tipo="exito" titulo={`Paquete descargado: ${resultado.nombreArchivoZip}`}>
              <ul className="mt-1 space-y-1 font-mono text-xs tabular-nums text-tinta">
                <li>— {resultado.resumen.imagenesIncluidasCommons} imágenes aptas para Wikimedia Commons</li>
                <li>— {resultado.resumen.itemsWikidata} registros preparados para Wikidata (QuickStatements)</li>
                <li>— {resultado.resumen.filasDarwinCore} especímenes en darwin_core.csv (GBIF)</li>
              </ul>
              <p className="mt-2">
                Dentro del .zip, el archivo <strong className="font-mono text-tinta">LEEME.txt</strong> detalla el orden recomendado: primero subir imágenes a Commons y luego enlazar ítems en Wikidata.
              </p>
            </Aviso>
          )}

          {/* Detalle pieza por pieza */}
          <Tarjeta className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-borde pb-3">
              <h2 className="font-serif text-xl font-medium text-tinta">Detalle del lote aprobado</h2>
              <span className="font-mono text-xs tabular-nums text-tinta-suave">
                {total} {total === 1 ? 'registro' : 'registros'}
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-borde">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-borde bg-archivo/85 font-mono text-[11px] uppercase tracking-[0.08em] text-tinta-suave">
                    <th className="px-4 py-2.5 font-semibold">Pieza</th>
                    <th className="px-3 py-2.5 text-center font-semibold">Commons</th>
                    <th className="px-3 py-2.5 text-center font-semibold">Wikidata</th>
                    <th className="px-3 py-2.5 text-center font-semibold">GBIF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-borde bg-marfil">
                  {evaluaciones.map(({ registro: r, destinos: d }) => {
                    const cientifico = esNombreCientifico(r);
                    return (
                      <tr key={r.id} className="transition-colors hover:bg-papel/70">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <SelloPerfil perfil={r.perfil} tamano="sm" />
                            <div className="min-w-0">
                              <a
                                className={`block truncate font-serif text-base font-medium text-tinta underline-offset-4 hover:text-herbario hover:underline ${
                                  cientifico ? 'italic' : ''
                                }`}
                                href={`#/pieza/${encodeURIComponent(r.id)}`}
                              >
                                {tituloRegistro(r)}
                              </a>
                              <span className="block font-mono text-[11px] text-tinta-suave">{r.numeroCatalogo}</span>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-center">
                          <CeldaDestino ok={d.commons.apto} />
                        </td>
                        <td className="px-3 py-3 text-center">
                          <CeldaDestino ok={d.wikidata.apto} />
                        </td>
                        <td className="px-3 py-3 text-center">
                          <CeldaDestino ok={d.gbif.apto} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Tarjeta>
        </>
      )}
    </div>
  );
}

function TarjetaDestino({
  nombre,
  archivo,
  aptas,
  total,
  tono,
}: {
  nombre: string;
  archivo: string;
  aptas: number;
  total: number;
  tono: 'herbario' | 'exportar' | 'ambar';
}) {
  const pct = total > 0 ? Math.round((aptas / total) * 100) : 0;
  const barra =
    tono === 'herbario' ? 'bg-herbario' : tono === 'exportar' ? 'bg-exportar' : 'bg-ambar';
  return (
    <div className="ficha-gabinete flex flex-col justify-between gap-3 rounded-xl p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-bold text-tinta">{nombre}</p>
          <p className="mt-0.5 font-mono text-[11px] text-tinta-suave">{archivo}</p>
        </div>
        <span className="font-mono text-lg font-semibold tabular-nums text-tinta">
          {aptas}
          <span className="text-xs font-normal text-tinta-suave">/{total}</span>
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-archivo">
        <div
          className={`h-full rounded-full transition-[width] duration-300 ${barra}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function CeldaDestino({ ok }: { ok: boolean }) {
  return ok ? (
    <span className="inline-block rounded-full border border-herbario-borde bg-herbario-claro px-2.5 py-0.5 font-mono text-[11px] font-semibold text-herbario">
      Apto
    </span>
  ) : (
    <span className="font-mono text-xs text-tinta-suave/50">—</span>
  );
}
