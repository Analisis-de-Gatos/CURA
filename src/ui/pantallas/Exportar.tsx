/**
 * Exportar y publicar:
 * - Pestaña 1 (Subir directo a Wikimedia): flujo principal 1-clic con OAuth 2.0 + verificación en Commons y Wikidata.
 * - Pestaña 2 (Descargar paquete .zip): respaldo offline y archivos listos al descomprimir para GBIF, Omeka S, Tainacan y DSpace.
 *   Incluye piezas aprobadas y también las ya publicadas en Wikimedia para descargar antes o después de subir.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'react';
import { evaluarPublicacion } from '../../schema/index.ts';
import { listarRegistros } from '../../db/database.ts';
import { descargarBlob, generarPaqueteExportacion, type ResultadoExportacion } from '../../export/zipBuilder.ts';
import { Aviso, Encabezado, MiniaturaPieza, Tarjeta } from '../componentes/basicos.tsx';
import { PublicarWikimedia } from '../componentes/PublicarWikimedia.tsx';
import { diccionarioIncluido } from '../datos-demo.ts';
import { esNombreCientifico, tituloRegistro } from '../utilidades.ts';

export type AvisoOAuth = { tipo: 'exito' | 'error'; texto: string };

export function Exportar({
  avisoOAuth,
  onDescartarAvisoOAuth,
}: {
  avisoOAuth?: AvisoOAuth;
  onDescartarAvisoOAuth?: () => void;
}) {
  const todosRegistros = useLiveQuery(() => listarRegistros(), []);
  const aprobadas = useMemo(
    () => todosRegistros?.filter((r) => r.revision.estado === 'aprobado'),
    [todosRegistros],
  );
  const exportablesZip = useMemo(
    () => todosRegistros?.filter((r) => r.revision.estado === 'aprobado' || r.revision.estado === 'exportado'),
    [todosRegistros],
  );

  const [modo, setModo] = useState<'zip' | 'wikimedia'>(() => (avisoOAuth ? 'wikimedia' : 'wikimedia'));
  const [seleccionadas, setSeleccionadas] = useState<Record<string, boolean>>({});
  const [resultado, setResultado] = useState<ResultadoExportacion>();
  const [error, setError] = useState<string>();
  const [generando, setGenerando] = useState(false);

  useEffect(() => {
    if (avisoOAuth) setModo('wikimedia');
  }, [avisoOAuth]);

  useEffect(() => {
    if (!exportablesZip) return;
    setSeleccionadas((prev) => {
      const next: Record<string, boolean> = {};
      let cambio = Object.keys(prev).length !== exportablesZip.length;
      for (const r of exportablesZip) {
        const val = prev[r.id] ?? true;
        next[r.id] = val;
        if (prev[r.id] !== val) cambio = true;
      }
      return cambio ? next : prev;
    });
  }, [exportablesZip]);

  const evaluacionesZip = exportablesZip?.map((r) => ({ registro: r, destinos: evaluarPublicacion(r).destinos })) ?? [];
  const totalZip = evaluacionesZip.length;
  const elegidas = evaluacionesZip.filter((x) => seleccionadas[x.registro.id]);
  const totalElegidas = elegidas.length;
  const todasSeleccionadas = totalZip > 0 && totalElegidas === totalZip;
  const aptasCommons = elegidas.filter((x) => x.destinos.commons.apto).length;
  const aptasWikidata = elegidas.filter((x) => x.destinos.wikidata.apto).length;
  const aptasGbif = elegidas.filter((x) => x.destinos.gbif.apto).length;

  function alternarTodas() {
    const marcar = !todasSeleccionadas;
    const next: Record<string, boolean> = {};
    for (const item of evaluacionesZip) next[item.registro.id] = marcar;
    setSeleccionadas(next);
  }

  function alternarUna(id: string, marcada: boolean) {
    setSeleccionadas((prev) => ({ ...prev, [id]: marcada }));
  }

  async function exportar() {
    if (totalElegidas === 0) return;
    setGenerando(true);
    setError(undefined);
    try {
      const diccionario = diccionarioIncluido();
      const registroIds = elegidas.map((x) => x.registro.id);
      const r = await generarPaqueteExportacion({
        registroIds,
        ...(diccionario ? { diccionario } : {}),
      });
      setResultado(r);
      descargarBlob(r.zipBlob, r.nombreArchivoZip);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo generar el paquete.');
    } finally {
      setGenerando(false);
    }
  }

  return (
    <div className="space-y-6">
      <Encabezado titulo="Exportar y publicar">
        Sube directamente a Wikimedia Commons y Wikidata desde aquí, o descarga el paquete <code className="font-mono">.zip</code> antes o después de subir para respaldo y otras plataformas.
      </Encabezado>

      {/* Selector de modalidad: Subida directa Wikimedia vs Paquete ZIP para otras páginas/respaldo */}
      <div role="tablist" aria-label="Modalidad de exportación" className="bandeja-gabinete grid grid-cols-2 gap-1.5 rounded-xl p-1.5">
        <button
          type="button"
          role="tab"
          aria-selected={modo === 'wikimedia'}
          onClick={() => setModo('wikimedia')}
          className={`min-h-12 cursor-pointer rounded-lg px-3.5 text-sm font-semibold transition-[background-color,color,box-shadow,transform] duration-150 active:scale-[0.98] ${
            modo === 'wikimedia'
              ? 'bg-marfil text-tinta shadow-[0_1px_3px_rgba(20,45,53,0.12)] ring-1 ring-borde-fuerte/60'
              : 'text-tinta-suave hover:bg-marfil/55 hover:text-tinta'
          }`}
        >
          Subir directo a Wikimedia
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={modo === 'zip'}
          onClick={() => setModo('zip')}
          className={`min-h-12 cursor-pointer rounded-lg px-3.5 text-sm font-semibold transition-[background-color,color,box-shadow,transform] duration-150 active:scale-[0.98] ${
            modo === 'zip'
              ? 'bg-marfil text-tinta shadow-[0_1px_3px_rgba(20,45,53,0.12)] ring-1 ring-borde-fuerte/60'
              : 'text-tinta-suave hover:bg-marfil/55 hover:text-tinta'
          }`}
        >
          Descargar .zip (respaldo y otras páginas)
        </button>
      </div>

      {/* Siempre montamos PublicarWikimedia en su pestaña para no perder la lista de verificación al terminar de subir */}
      {aprobadas && modo === 'wikimedia' && (
        <PublicarWikimedia
          aprobadas={aprobadas}
          {...(avisoOAuth ? { avisoOAuth } : {})}
          {...(onDescartarAvisoOAuth ? { onDescartarAvisoOAuth } : {})}
        />
      )}

      {exportablesZip && totalZip === 0 && modo === 'zip' && (
        <Aviso tipo="alerta" titulo="Aún no hay piezas aprobadas para exportar">
          Solo se incluyen las piezas aprobadas en revisión (y las ya publicadas). Abre cualquier pieza del catálogo, verifica sus derechos y apruébala en el paso «Revisar».
        </Aviso>
      )}

      {exportablesZip && totalZip > 0 && modo === 'zip' && (
        <>
          {/* Guía clara de cuándo descargar el .zip y cómo usarlo al descomprimir */}
          <Aviso tipo="info" titulo="¿Cuándo descargar el .zip y cómo usarlo en otras páginas?">
            <ul className="mt-1 space-y-1.5 text-sm leading-relaxed text-tinta">
              <li>
                <strong>Descárgalo antes o después de subir a Wikimedia:</strong> puedes bajarlo <strong>antes</strong> como respaldo offline o para llevar tus datos ya mismo a <strong>GBIF, Omeka S, Tainacan o DSpace</strong>; o volver a descargarlo <strong>después</strong> de subir a Wikimedia para que el archivo de GBIF (<code className="font-mono text-xs">multimedia.csv</code>) incluya los enlaces públicos de tus fotos.
              </li>
              <li>
                <strong>No subas el .zip cerrado:</strong> ninguna plataforma acepta el <code className="font-mono text-xs">.zip</code> comprimido. <strong>Descomprímelo primero</strong> en tu equipo y usa la carpeta del destino que necesites: <code className="font-mono text-xs">darwin-core/</code> (GBIF), <code className="font-mono text-xs">dublin-core/</code> (Omeka S, Tainacan, DSpace) o <code className="font-mono text-xs">imagenes/</code> + <code className="font-mono text-xs">commons/</code> si subes sin conexión.
              </li>
            </ul>
          </Aviso>

          {/* Resumen visual de cobertura por destino (refleja la selección actual) */}
          <div className="grid gap-3.5 sm:grid-cols-3">
            <TarjetaDestino
              nombre="Wikimedia Commons"
              archivo="imagenes/ + wikitexto"
              aptas={aptasCommons}
              total={totalElegidas}
              tono="herbario"
            />
            <TarjetaDestino
              nombre="Wikidata"
              archivo="quickstatements.txt"
              aptas={aptasWikidata}
              total={totalElegidas}
              tono="exportar"
            />
            <TarjetaDestino
              nombre="GBIF y catálogos"
              archivo="darwin-core/ · dublin-core/"
              aptas={aptasGbif}
              total={totalElegidas}
              tono="ambar"
            />
          </div>

          {/* Banda destacada herbario de generación y descarga */}
          <section className="banda-herbario flex flex-col justify-between gap-5 rounded-2xl p-5 text-marfil sm:flex-row sm:items-center sm:p-6">
            <div className="min-w-0 space-y-1.5">
              <h2 className="font-serif text-2xl font-medium leading-tight text-marfil">
                {totalElegidas === 0
                  ? 'Selecciona al menos una pieza para exportar'
                  : totalElegidas === totalZip
                    ? `${totalZip} ${totalZip === 1 ? 'pieza lista' : 'piezas listas'} para descargar`
                    : `${totalElegidas} de ${totalZip} piezas seleccionadas para el .zip`}
              </h2>
              <p className="max-w-xl text-sm leading-relaxed text-marfil/85">
                Al descomprimirlo tendrás <code className="font-mono text-xs">LEEME.txt</code>, CSV Darwin Core (GBIF), CSV y XML Dublin Core (Omeka S / Tainacan / DSpace), wikitexto, QuickStatements y las fotos verificadas.
              </p>
            </div>
            <button
              type="button"
              disabled={generando || totalElegidas === 0}
              onClick={() => void exportar()}
              className="inline-flex min-h-12 w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-marfil px-6 text-sm font-bold text-tinta shadow-[0_2px_10px_rgba(14,34,41,0.25)] transition-[transform,background-color,box-shadow] duration-150 hover:bg-papel active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-55 sm:w-auto"
            >
              {generando
                ? 'Empaquetando archivos…'
                : totalElegidas === totalZip
                  ? 'Descargar paquete .zip'
                  : `Descargar .zip (${totalElegidas})`}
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
                <li>— {resultado.resumen.imagenesIncluidasCommons} fotos con licencia libre listas en imagenes/</li>
                <li>— {resultado.resumen.itemsWikidata} registros preparados en wikidata/quickstatements.txt</li>
                <li>— {resultado.resumen.filasDarwinCore} especímenes en darwin-core/occurrence.csv (GBIF)</li>
              </ul>
              <p className="mt-2">
                Descomprime el archivo y revisa <strong className="font-mono text-tinta">LEEME.txt</strong> para ver la carpeta exacta de cada plataforma.
              </p>
            </Aviso>
          )}

          {/* Detalle pieza por pieza: tarjetas adaptables en móvil y tabla limpia en escritorio */}
          <Tarjeta className="min-w-0 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borde pb-3">
              <div>
                <h2 className="font-serif text-xl font-medium text-tinta">Detalle del lote exportable</h2>
                <p className="mt-0.5 text-xs text-tinta-suave">
                  Incluye piezas aprobadas y también las ya publicadas en Wikimedia, para que puedas generar el <code className="font-mono">.zip</code> antes o después de subir.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-mono text-xs font-medium tabular-nums text-tinta-suave">
                  {totalElegidas}/{totalZip} {totalZip === 1 ? 'seleccionada' : 'seleccionadas'}
                </span>
                <button
                  type="button"
                  onClick={alternarTodas}
                  className="inline-flex min-h-9 cursor-pointer items-center rounded-lg border border-borde-fuerte/70 bg-papel px-3 text-xs font-semibold text-tinta transition-colors hover:border-herbario hover:text-herbario"
                >
                  {todasSeleccionadas ? 'Deseleccionar todas' : 'Seleccionar todas'}
                </button>
              </div>
            </div>

            {/* Vista móvil/tableta compacta: tarjetas apiladas sin scroll horizontal */}
            <ul className="divide-y divide-borde overflow-hidden rounded-xl border border-borde bg-marfil md:hidden">
              {evaluacionesZip.map(({ registro: r, destinos: d }) => {
                const marcada = Boolean(seleccionadas[r.id]);
                const cientifico = esNombreCientifico(r);
                const yaPublicada = r.revision.estado === 'exportado';
                const archivoPrincipal = r.archivos.find((a) => a.rol === 'especimen') ?? r.archivos[0];
                return (
                  <li
                    key={r.id}
                    className={`space-y-3 p-3.5 transition-colors ${marcada ? 'bg-marfil' : 'bg-papel/50 opacity-75'}`}
                  >
                    <div className="flex items-start gap-3">
                      <label className="inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center">
                        <input
                          type="checkbox"
                          aria-label={`Incluir ${tituloRegistro(r)} en el .zip`}
                          className="size-5 cursor-pointer accent-herbario"
                          checked={marcada}
                          onChange={(e) => alternarUna(r.id, e.target.checked)}
                        />
                      </label>
                      <MiniaturaPieza archivo={archivoPrincipal} registro={r} perfil={r.perfil} tamano="sm" conSigla />
                      <div className="min-w-0 flex-1">
                        <a
                          className={`block break-words font-serif text-base font-medium leading-snug text-tinta underline-offset-4 hover:text-herbario hover:underline ${
                            cientifico ? 'italic' : ''
                          }`}
                          href={`#/pieza/${encodeURIComponent(r.id)}`}
                        >
                          {tituloRegistro(r)}
                        </a>
                        <span className="mt-0.5 block truncate font-mono text-[11px] text-tinta-suave">
                          {r.numeroCatalogo ?? 'Sin n.° catálogo'}
                          {yaPublicada ? ' · Ya publicada en Wikimedia' : ''}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 border-t border-borde/70 pt-2.5 text-center">
                      <PillDestinoMovil nombre="Commons" ok={d.commons.apto} />
                      <PillDestinoMovil nombre="Wikidata" ok={d.wikidata.apto} />
                      <PillDestinoMovil nombre="GBIF" ok={d.gbif.apto} />
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Vista escritorio: tabla completa y proporcionada sin desborde */}
            <div className="hidden overflow-hidden rounded-xl border border-borde md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-borde bg-archivo/85 font-mono text-[11px] uppercase tracking-[0.08em] text-tinta-suave">
                    <th className="w-12 px-3 py-2.5 text-center">
                      <input
                        type="checkbox"
                        aria-label={todasSeleccionadas ? 'Deseleccionar todas las piezas' : 'Seleccionar todas las piezas'}
                        className="size-4.5 cursor-pointer accent-herbario"
                        checked={todasSeleccionadas}
                        onChange={alternarTodas}
                      />
                    </th>
                    <th className="px-3 py-2.5 font-semibold">Pieza</th>
                    <th className="w-28 px-3 py-2.5 text-center font-semibold">Commons</th>
                    <th className="w-28 px-3 py-2.5 text-center font-semibold">Wikidata</th>
                    <th className="w-28 px-3 py-2.5 text-center font-semibold">GBIF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-borde bg-marfil">
                  {evaluacionesZip.map(({ registro: r, destinos: d }) => {
                    const marcada = Boolean(seleccionadas[r.id]);
                    const cientifico = esNombreCientifico(r);
                    const yaPublicada = r.revision.estado === 'exportado';
                    const archivoPrincipal = r.archivos.find((a) => a.rol === 'especimen') ?? r.archivos[0];
                    return (
                      <tr
                        key={r.id}
                        className={`transition-colors hover:bg-papel/70 ${marcada ? '' : 'bg-papel/45 opacity-70'}`}
                      >
                        <td className="px-3 py-3 text-center">
                          <input
                            type="checkbox"
                            aria-label={`Incluir ${tituloRegistro(r)} en el .zip`}
                            className="size-4.5 cursor-pointer accent-herbario"
                            checked={marcada}
                            onChange={(e) => alternarUna(r.id, e.target.checked)}
                          />
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <MiniaturaPieza
                              archivo={archivoPrincipal}
                              registro={r}
                              perfil={r.perfil}
                              tamano="sm"
                              conSigla
                            />
                            <div className="min-w-0">
                              <a
                                className={`block truncate font-serif text-base font-medium text-tinta underline-offset-4 hover:text-herbario hover:underline ${
                                  cientifico ? 'italic' : ''
                                }`}
                                href={`#/pieza/${encodeURIComponent(r.id)}`}
                              >
                                {tituloRegistro(r)}
                              </a>
                              <span className="block font-mono text-[11px] text-tinta-suave">
                                {r.numeroCatalogo ?? 'Sin n.° catálogo'}
                                {yaPublicada ? ' · Ya publicada en Wikimedia' : ''}
                              </span>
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

function PillDestinoMovil({ nombre, ok }: { nombre: string; ok: boolean }) {
  return (
    <div
      className={`rounded-lg border px-2 py-1.5 ${
        ok ? 'border-herbario-borde bg-herbario-claro/65 text-herbario' : 'border-borde bg-papel/70 text-tinta-suave/70'
      }`}
    >
      <span className="block font-mono text-[10px] font-semibold uppercase tracking-[0.06em]">{nombre}</span>
      <span className="block font-mono text-[11px] font-bold">{ok ? 'Apto' : '—'}</span>
    </div>
  );
}
