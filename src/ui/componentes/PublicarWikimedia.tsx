/**
 * Subida directa a Wikimedia Commons y Wikidata en lenguaje claro:
 * - Selector de destino (Simulación sin internet / Pruebas / Público).
 * - Conexión simple con la cuenta de Wikimedia (configuración técnica oculta en desplegable).
 * - Resumen previo del lote respetando licencias por archivo y notabilidad.
 * - Cola de avance reanudable si se corta la conexión.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'react';
import { aptitudDeLicencia, evaluarPublicacion, type Registro } from '../../schema/index.ts';
import {
  eliminarTrabajoPublicacion,
  guardarTrabajoPublicacion,
  limpiarTrabajosCompletados,
  listarTrabajosPublicacion,
} from '../../db/database.ts';
import {
  ENTORNOS_WIKIMEDIA,
  LIMITE_SUBIDAS_POR_LOTE,
  cerrarSesionWikimedia,
  construirInicioOAuthWikimedia,
  crearClienteSimulado,
  crearClienteWikimediaReal,
  ejecutarTrabajoPublicacion,
  guardarConfiguracionPuente,
  leerConfiguracionPuente,
  leerSesionWikimedia,
  obtenerRedirectUriOAuth,
  prepararTrabajoPublicacion,
  validarLimiteLote,
  type EntornoWikimedia,
  type SesionWikimedia,
  type TrabajoPublicacion,
} from '../../wikimedia/index.ts';
import { diccionarioIncluido } from '../datos-demo.ts';
import { esNombreCientifico, tituloRegistro } from '../utilidades.ts';
import { Aviso, Boton, CLASE_ENTRADA, Campo, MiniaturaPieza, Tarjeta } from './basicos.tsx';

interface Props {
  aprobadas: Registro[];
  avisoOAuth?: { tipo: 'exito' | 'error'; texto: string };
  onDescartarAvisoOAuth?: () => void;
}

export function PublicarWikimedia({ aprobadas, avisoOAuth, onDescartarAvisoOAuth }: Props) {
  const trabajos = useLiveQuery(listarTrabajosPublicacion, []) ?? [];
  const [sesion, setSesion] = useState<SesionWikimedia | null>(() => leerSesionWikimedia());
  const [entorno, setEntorno] = useState<EntornoWikimedia>(() => sesion?.entorno ?? 'simulacion');
  const [puente, setPuente] = useState(() => leerConfiguracionPuente());
  const [enLinea, setEnLinea] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));

  const [seleccionadas, setSeleccionadas] = useState<Record<string, boolean>>({});
  const [conWikidata, setConWikidata] = useState<Record<string, boolean>>({});
  const [confirmoProduccion, setConfirmoProduccion] = useState(false);

  const [conectando, setConectando] = useState(false);
  const [ejecutando, setEjecutando] = useState(false);
  const [errorAccion, setErrorAccion] = useState<string>();

  useEffect(() => {
    const actualizarRed = () => setEnLinea(navigator.onLine);
    window.addEventListener('online', actualizarRed);
    window.addEventListener('offline', actualizarRed);
    return () => {
      window.removeEventListener('online', actualizarRed);
      window.removeEventListener('offline', actualizarRed);
    };
  }, []);

  // Sincronizar selección por defecto cuando cambian las piezas aprobadas.
  useEffect(() => {
    setSeleccionadas((prev) => {
      const next = { ...prev };
      for (const r of aprobadas) next[r.id] ??= true;
      return next;
    });
    setConWikidata((prev) => {
      const next = { ...prev };
      for (const r of aprobadas) {
        if (next[r.id] === undefined) next[r.id] = evaluarPublicacion(r).destinos.wikidata.apto;
      }
      return next;
    });
  }, [aprobadas]);

  const infoEntorno = ENTORNOS_WIKIMEDIA[entorno];
  const sesionValidaParaEntorno =
    entorno === 'simulacion' || (Boolean(sesion) && sesion?.entorno === entorno);

  const evaluaciones = useMemo(
    () =>
      aprobadas.map((r) => {
        const pub = evaluarPublicacion(r);
        const fotosAptas = r.archivos.filter((a) => a.licencia && aptitudDeLicencia(a.licencia.id).commons).length;
        const fotosExcluidas = r.archivos.length - fotosAptas;
        return { registro: r, pub, fotosAptas, fotosExcluidas };
      }),
    [aprobadas],
  );

  const piezasMarcadas = evaluaciones.filter((e) => seleccionadas[e.registro.id]);
  const totalFotosLote = piezasMarcadas.reduce((acc, e) => acc + (e.pub.destinos.commons.apto ? e.fotosAptas : 0), 0);
  const totalExcluidasLote = piezasMarcadas.reduce((acc, e) => acc + e.fotosExcluidas, 0);
  const totalWikidataLote = piezasMarcadas.filter(
    (e) => conWikidata[e.registro.id] && e.pub.destinos.wikidata.apto,
  ).length;
  const totalSubidasLote = totalFotosLote + totalWikidataLote;
  const validacionLote = validarLimiteLote(totalSubidasLote);

  async function conectarCuenta() {
    if (entorno === 'simulacion') return;
    setErrorAccion(undefined);

    const limpia = guardarConfiguracionPuente(puente);
    setPuente(limpia);
    if (!limpia.proxyUrl || !limpia.clientId) {
      setErrorAccion(
        'Esta instalación todavía no tiene configurada la conexión con Wikimedia. Abre «Configuración técnica (solo soporte)» o pide ayuda al equipo técnico.',
      );
      return;
    }

    setConectando(true);
    try {
      const url = await construirInicioOAuthWikimedia({
        entorno,
        proxyUrl: limpia.proxyUrl,
        clientId: limpia.clientId,
      });
      window.location.assign(url);
    } catch (e) {
      setErrorAccion(e instanceof Error ? e.message : 'No se pudo abrir el inicio de sesión de Wikimedia.');
      setConectando(false);
    }
  }

  function desconectar() {
    cerrarSesionWikimedia();
    setSesion(null);
    setErrorAccion(undefined);
    onDescartarAvisoOAuth?.();
  }

  async function iniciarLote() {
    if (piezasMarcadas.length === 0) return;
    setErrorAccion(undefined);

    if (!validacionLote.ok) {
      setErrorAccion(validacionLote.mensaje);
      return;
    }

    if (entorno !== 'simulacion' && !enLinea) {
      setErrorAccion('No hay conexión a internet. Puedes usar el modo Simulación o esperar a recuperar la red.');
      return;
    }
    if (entorno !== 'simulacion' && !sesionValidaParaEntorno) {
      setErrorAccion(`Conecta primero tu cuenta de Wikimedia para subir en «${infoEntorno.etiquetaCorta}».`);
      return;
    }
    if (entorno === 'produccion' && !confirmoProduccion) {
      setErrorAccion('Marca la casilla de confirmación antes de publicar de forma pública y permanente.');
      return;
    }

    setEjecutando(true);
    try {
      const diccionario = diccionarioIncluido();
      const cliente =
        entorno === 'simulacion'
          ? crearClienteSimulado()
          : crearClienteWikimediaReal(sesion!);

      const nuevosTrabajos: TrabajoPublicacion[] = [];
      for (const item of piezasMarcadas) {
        const trabajo = prepararTrabajoPublicacion(item.registro, {
          entorno,
          incluirWikidata: Boolean(conWikidata[item.registro.id]),
          ...(diccionario ? { diccionario } : {}),
        });
        await guardarTrabajoPublicacion(trabajo);
        nuevosTrabajos.push(trabajo);
      }

      for (const trabajo of nuevosTrabajos) {
        await ejecutarTrabajoPublicacion(trabajo, cliente, {
          ...(diccionario ? { diccionario } : {}),
        });
      }
      setConfirmoProduccion(false);
    } catch (e) {
      setErrorAccion(e instanceof Error ? e.message : 'Ocurrió un problema durante la subida.');
    } finally {
      setEjecutando(false);
    }
  }

  async function reanudarTrabajo(trabajo: TrabajoPublicacion) {
    setErrorAccion(undefined);
    if (trabajo.entorno !== 'simulacion') {
      if (!enLinea) {
        setErrorAccion('Recupera la conexión a internet para continuar esta subida.');
        return;
      }
      if (!sesion || sesion.entorno !== trabajo.entorno) {
        setErrorAccion(`Conecta tu cuenta de Wikimedia en «${ENTORNOS_WIKIMEDIA[trabajo.entorno].etiquetaCorta}» para continuar.`);
        return;
      }
    }

    setEjecutando(true);
    try {
      const diccionario = diccionarioIncluido();
      const cliente =
        trabajo.entorno === 'simulacion'
          ? crearClienteSimulado()
          : crearClienteWikimediaReal(sesion!);
      await ejecutarTrabajoPublicacion(trabajo, cliente, {
        ...(diccionario ? { diccionario } : {}),
      });
    } catch (e) {
      setErrorAccion(e instanceof Error ? e.message : 'No se pudo continuar la subida.');
    } finally {
      setEjecutando(false);
    }
  }

  const hayCompletados = trabajos.some((t) => t.estado === 'completado');

  return (
    <div className="space-y-6">
      {avisoOAuth && (
        <Aviso tipo={avisoOAuth.tipo} titulo={avisoOAuth.tipo === 'exito' ? 'Cuenta de Wikimedia conectada' : 'No se completó el inicio de sesión'}>
          <p>{avisoOAuth.texto}</p>
        </Aviso>
      )}

      {/* 1. Selector de destino */}
      <Tarjeta className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-borde pb-3">
          <div>
            <h2 className="font-serif text-xl font-medium text-tinta">1. Elige dónde quieres subir</h2>
            <p className="mt-0.5 text-sm text-tinta-suave">
              Primero se suben las fotos autorizadas a <strong>Wikimedia Commons</strong> y después se enlaza la ficha en <strong>Wikidata</strong>.
            </p>
          </div>
          <span
            className={`rounded-full border px-3 py-1 font-mono text-xs font-semibold ${
              enLinea
                ? 'border-herbario-borde bg-herbario-claro text-herbario'
                : 'border-ambar-borde bg-ambar-claro text-ambar-tinta'
            }`}
          >
            {enLinea ? 'Con internet' : 'Sin internet (solo simulación)'}
          </span>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          {(['simulacion', 'pruebas', 'produccion'] as const).map((id) => {
            const cfg = ENTORNOS_WIKIMEDIA[id];
            const activo = entorno === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={activo}
                onClick={() => {
                  setEntorno(id);
                  setErrorAccion(undefined);
                  setConfirmoProduccion(false);
                }}
                className={`flex cursor-pointer flex-col items-start gap-2 rounded-xl border p-4 text-left transition-[background-color,border-color,box-shadow,transform] duration-150 active:scale-[0.98] ${
                  activo
                    ? id === 'produccion'
                      ? 'border-terracota bg-terracota-claro/45 shadow-[inset_0_0_0_1px_var(--color-terracota)]'
                      : 'border-herbario bg-herbario-claro/55 shadow-[inset_0_0_0_1px_var(--color-herbario)]'
                    : 'border-borde-fuerte/70 bg-papel/55 hover:border-borde-fuerte hover:bg-marfil'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-base font-bold text-tinta">{cfg.etiquetaCorta}</span>
                  <span
                    className={`rounded border px-2 py-0.5 font-mono text-xs font-semibold uppercase ${
                      id === 'simulacion'
                        ? 'border-herbario-borde bg-marfil text-herbario'
                        : id === 'pruebas'
                          ? 'border-exportar-borde bg-exportar-claro text-exportar'
                          : 'border-terracota-borde bg-terracota-claro text-terracota'
                    }`}
                  >
                    {id === 'simulacion' ? 'Sin internet' : id === 'pruebas' ? 'Ensayo' : 'Público'}
                  </span>
                </div>
                <p className="text-sm leading-relaxed text-tinta-suave">{cfg.descripcion}</p>
              </button>
            );
          })}
        </div>
      </Tarjeta>

      {/* 2. Tu cuenta de Wikimedia */}
      <Tarjeta className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borde pb-3">
          <h2 className="font-serif text-xl font-medium text-tinta">2. Tu cuenta de Wikimedia</h2>
          <a
            href={infoEntorno.revocarAccesoUrl}
            target="_blank"
            rel="noreferrer"
            className="text-sm font-semibold text-herbario underline decoration-herbario/45 underline-offset-4 hover:text-tinta"
          >
            Administrar permisos en Wikimedia ↗
          </a>
        </div>

        {entorno === 'simulacion' ? (
          <Aviso tipo="exito" titulo="Modo simulación activo: no necesitas cuenta ni internet">
            Puedes probar todo el recorrido paso a paso y ver qué fotos se protegerían en este equipo sin cambiar nada en Wikimedia.
          </Aviso>
        ) : sesion && sesion.entorno === entorno ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-herbario-borde bg-herbario-claro/55 px-4 py-3.5">
            <div className="space-y-0.5">
              <p className="text-base font-bold text-tinta">
                Conectado como <span className="font-mono text-herbario">{sesion.usuario}</span>
              </p>
              <p className="text-sm text-tinta-suave">
                Destino: {ENTORNOS_WIKIMEDIA[sesion.entorno].etiquetaCorta} · Tu sesión se cerrará sola al cerrar esta pestaña.
              </p>
            </div>
            <Boton variante="secundario" className="min-h-11 px-4" onClick={desconectar}>
              Cerrar sesión
            </Boton>
          </div>
        ) : (
          <div className="space-y-4 rounded-xl border border-borde bg-papel/65 p-4">
            {sesion && sesion.entorno !== entorno && (
              <Aviso tipo="alerta" titulo={`Tu sesión actual es para «${ENTORNOS_WIKIMEDIA[sesion.entorno].etiquetaCorta}»`}>
                Vuelve a conectar para autorizar el destino <strong>{infoEntorno.etiquetaCorta}</strong>.
              </Aviso>
            )}

            <p className="text-sm leading-relaxed text-tinta-suave">
              Al pulsar el botón se abrirá la página oficial de Wikimedia para autorizar la subida con tu usuario. Nunca te pediremos tu contraseña aquí.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <Boton disabled={conectando || !enLinea} onClick={() => void conectarCuenta()}>
                {conectando ? 'Abriendo Wikimedia…' : `Conectar cuenta de Wikimedia (${infoEntorno.etiquetaCorta})`}
              </Boton>
              {!enLinea && (
                <span className="text-sm font-medium text-ambar-tinta">
                  Necesitas internet para iniciar sesión en Wikimedia.
                </span>
              )}
            </div>

            <details className="acordeon-gabinete group rounded-lg border border-borde bg-marfil/70">
              <summary className="flex min-h-11 cursor-pointer items-center gap-2 px-3.5 py-2 text-sm font-medium text-tinta-suave hover:text-tinta">
                <span aria-hidden className="font-mono text-xs text-herbario transition-transform duration-200 group-open:rotate-90">
                  ›
                </span>
                <span>Configuración técnica de conexión (solo soporte)</span>
              </summary>
              <div className="grid gap-3 border-t border-borde p-4 sm:grid-cols-2">
                <Campo
                  etiqueta="Dirección del servicio puente"
                  ayuda="Sin barra al final. Uso exclusivo del equipo técnico."
                >
                  {(p) => (
                    <input
                      {...p}
                      type="url"
                      placeholder="https://puente-wikimedia.tu-cuenta.workers.dev"
                      className={`${CLASE_ENTRADA} font-mono text-sm`}
                      value={puente.proxyUrl}
                      onChange={(e) => setPuente((prev) => ({ ...prev, proxyUrl: e.target.value }))}
                    />
                  )}
                </Campo>
                <Campo
                  etiqueta="Identificador de aplicación"
                  ayuda={`Dirección de retorno: ${obtenerRedirectUriOAuth()}`}
                >
                  {(p) => (
                    <input
                      {...p}
                      className={`${CLASE_ENTRADA} font-mono text-sm`}
                      placeholder="Identificador asignado en Wikimedia"
                      value={puente.clientId}
                      onChange={(e) => setPuente((prev) => ({ ...prev, clientId: e.target.value }))}
                    />
                  )}
                </Campo>
              </div>
            </details>
          </div>
        )}
      </Tarjeta>

      {/* 3. Resumen previo del lote */}
      <Tarjeta className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-borde pb-3">
          <div>
            <h2 className="font-serif text-xl font-medium text-tinta">3. Revisa qué piezas vas a subir</h2>
            <p className="mt-0.5 text-sm text-tinta-suave">
              Marca las piezas que deseas incluir. Desmarca «Publicar en Wikidata» si alguna pieza solo debe llevar fotos en Commons.
            </p>
          </div>
          <span className="font-mono text-sm font-medium tabular-nums text-tinta-suave">
            {piezasMarcadas.length}/{aprobadas.length} seleccionadas
          </span>
        </div>

        <ul className="divide-y divide-borde overflow-hidden rounded-xl border border-borde bg-marfil">
          {evaluaciones.map(({ registro: r, pub, fotosAptas, fotosExcluidas }) => {
            const marcada = Boolean(seleccionadas[r.id]);
            const wdActivo = Boolean(conWikidata[r.id]) && pub.destinos.wikidata.apto;
            const cientifico = esNombreCientifico(r);
            return (
              <li key={r.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                  <input
                    type="checkbox"
                    className="size-5 shrink-0 cursor-pointer accent-herbario"
                    checked={marcada}
                    onChange={(e) => setSeleccionadas((prev) => ({ ...prev, [r.id]: e.target.checked }))}
                  />
                  <div className="flex min-w-0 items-center gap-3">
                    <MiniaturaPieza
                      archivo={r.archivos.find((a) => a.rol === 'especimen') ?? r.archivos[0]}
                      registro={r}
                      perfil={r.perfil}
                      tamano="sm"
                      conSigla
                    />
                    <div className="min-w-0">
                      <p className={`truncate font-serif text-base font-medium text-tinta ${cientifico ? 'italic' : ''}`}>
                        {tituloRegistro(r)}
                      </p>
                      <p className="font-mono text-xs text-tinta-suave">
                        {r.numeroCatalogo ?? 'Sin catálogo'} · {fotosAptas} {fotosAptas === 1 ? 'foto a Commons' : 'fotos a Commons'}
                        {fotosExcluidas > 0 ? ` · ${fotosExcluidas} privada${fotosExcluidas === 1 ? '' : 's'} (no sube)` : ''}
                        {r.enlaces.wikidataQid ? ` · ya enlazada (${r.enlaces.wikidataQid})` : ''}
                      </p>
                    </div>
                  </div>
                </label>

                <label
                  className={`inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded-lg border px-3.5 text-sm font-semibold ${
                    !pub.destinos.wikidata.apto
                      ? 'cursor-not-allowed border-borde bg-papel/50 text-tinta-suave/60'
                      : wdActivo
                        ? 'cursor-pointer border-exportar-borde bg-exportar-claro/70 text-exportar'
                        : 'cursor-pointer border-borde-fuerte/70 bg-papel/60 text-tinta-suave'
                  }`}
                >
                  <input
                    type="checkbox"
                    className="size-4.5 cursor-pointer accent-exportar"
                    disabled={!pub.destinos.wikidata.apto || !marcada}
                    checked={wdActivo}
                    onChange={(e) => setConWikidata((prev) => ({ ...prev, [r.id]: e.target.checked }))}
                  />
                  <span>{r.enlaces.wikidataQid ? 'Actualizar Wikidata' : 'Publicar en Wikidata'}</span>
                </label>
              </li>
            );
          })}
        </ul>

        {/* Resumen numérico del lote */}
        <div className="grid gap-3 rounded-xl border border-borde bg-papel/70 p-4 font-mono text-sm tabular-nums sm:grid-cols-4">
          <div>
            <span className="text-tinta-suave">Wikimedia Commons:</span>{' '}
            <strong className="text-herbario">{totalFotosLote} fotos</strong>
          </div>
          <div>
            <span className="text-tinta-suave">Privadas (se quedan aquí):</span>{' '}
            <strong className="text-terracota">{totalExcluidasLote}</strong>
          </div>
          <div>
            <span className="text-tinta-suave">Wikidata:</span>{' '}
            <strong className="text-exportar">{totalWikidataLote} fichas</strong>
          </div>
          <div>
            <span className="text-tinta-suave">Total de subidas:</span>{' '}
            <strong className={validacionLote.ok ? 'text-tinta' : 'text-terracota'}>
              {totalSubidasLote}/{LIMITE_SUBIDAS_POR_LOTE}
            </strong>
          </div>
        </div>

        {!validacionLote.ok && (
          <Aviso tipo="alerta" titulo="Este lote supera el límite de 49 subidas por tanda">
            {validacionLote.mensaje}
          </Aviso>
        )}

        {entorno === 'produccion' && (
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-terracota-borde bg-terracota-claro/55 p-4 text-sm">
            <input
              type="checkbox"
              className="mt-0.5 size-5 shrink-0 cursor-pointer accent-terracota"
              checked={confirmoProduccion}
              onChange={(e) => setConfirmoProduccion(e.target.checked)}
            />
            <span className="leading-relaxed text-tinta">
              <strong>Confirmo la publicación pública:</strong> entiendo que las fotos y fichas seleccionadas se publicarán de forma abierta en Wikimedia Commons y Wikidata con las licencias revisadas.
            </span>
          </label>
        )}

        {errorAccion && (
          <Aviso tipo="error" titulo="Revisa antes de continuar">
            {errorAccion}
          </Aviso>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Boton
            disabled={
              ejecutando ||
              piezasMarcadas.length === 0 ||
              !validacionLote.ok ||
              (entorno !== 'simulacion' && (!sesionValidaParaEntorno || !enLinea)) ||
              (entorno === 'produccion' && !confirmoProduccion)
            }
            onClick={() => void iniciarLote()}
          >
            {ejecutando
              ? 'Subiendo piezas…'
              : entorno === 'simulacion'
                ? `Probar subida (${piezasMarcadas.length} ${piezasMarcadas.length === 1 ? 'pieza' : 'piezas'})`
                : `Subir a ${infoEntorno.etiquetaCorta} (${piezasMarcadas.length} ${piezasMarcadas.length === 1 ? 'pieza' : 'piezas'})`}
          </Boton>
          <p className="text-sm text-tinta-suave">
            Si se corta internet a mitad del proceso, podrás continuar desde donde quedó sin repetir fotos.
          </p>
        </div>
      </Tarjeta>

      {/* 4. Avance de la subida */}
      {trabajos.length > 0 && (
        <Tarjeta className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borde pb-3">
            <div>
              <h2 className="font-serif text-xl font-medium text-tinta">Avance de la subida ({trabajos.length})</h2>
              <p className="mt-0.5 text-sm text-tinta-suave">
                El progreso se guarda en este equipo. Si alguna pieza falló por falta de señal, pulsa «Continuar».
              </p>
            </div>
            {hayCompletados && (
              <Boton
                variante="secundario"
                className="min-h-10 px-4"
                disabled={ejecutando}
                onClick={() => void limpiarTrabajosCompletados()}
              >
                Limpiar terminadas
              </Boton>
            )}
          </div>

          <ul className="space-y-3">
            {trabajos.map((t) => (
              <TarjetaTrabajo
                key={t.id}
                trabajo={t}
                ocupado={ejecutando}
                onReanudar={() => void reanudarTrabajo(t)}
                onEliminar={() => void eliminarTrabajoPublicacion(t.id)}
              />
            ))}
          </ul>
        </Tarjeta>
      )}
    </div>
  );
}

function TarjetaTrabajo({
  trabajo: t,
  ocupado,
  onReanudar,
  onEliminar,
}: {
  trabajo: TrabajoPublicacion;
  ocupado: boolean;
  onReanudar: () => void;
  onEliminar: () => void;
}) {
  const estiloEstado =
    t.estado === 'completado'
      ? 'border-herbario-borde bg-herbario-claro text-herbario'
      : t.estado === 'error'
        ? 'border-terracota-borde bg-terracota-claro text-terracota'
        : t.estado === 'publicando'
          ? 'border-exportar-borde bg-exportar-claro text-exportar'
          : 'border-ambar-borde bg-ambar-claro text-ambar-tinta';

  const textoEstado =
    t.estado === 'completado'
      ? 'Completado'
      : t.estado === 'error'
        ? 'Pendiente de reintento'
        : t.estado === 'publicando'
          ? 'Subiendo…'
          : 'En espera';

  return (
    <li className="space-y-3 rounded-xl border border-borde bg-papel/65 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded border border-borde-fuerte bg-marfil px-2 py-0.5 font-mono text-xs font-semibold uppercase text-tinta-suave">
              {ENTORNOS_WIKIMEDIA[t.entorno].etiquetaCorta}
            </span>
            <p className="truncate font-serif text-base font-semibold text-tinta">{t.titulo}</p>
            {t.numeroCatalogo && <span className="font-mono text-xs text-tinta-suave">· {t.numeroCatalogo}</span>}
          </div>
        </div>
        <span className={`rounded-full border px-3 py-0.5 font-mono text-xs font-semibold ${estiloEstado}`}>
          {textoEstado}
        </span>
      </div>

      {/* Paso 1: Archivos en Commons */}
      <ul className="space-y-2 text-sm">
        {t.archivos.map((a) => (
          <li
            key={a.archivoId}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-borde/80 bg-marfil/90 px-3.5 py-2.5"
          >
            <div className="min-w-0 flex-1">
              <span className="font-semibold text-tinta">Foto ({a.rol})</span>{' '}
              <span className="font-mono text-xs text-tinta-suave">{a.nombreOriginal}</span>
              {a.motivoExclusion && <p className="mt-0.5 text-xs text-tinta-suave">{a.motivoExclusion}</p>}
              {a.error && <p className="mt-0.5 text-xs font-medium text-terracota">{a.error}</p>}
            </div>
            <div className="flex shrink-0 items-center gap-2.5">
              {a.urlCommons && t.entorno !== 'simulacion' ? (
                <a
                  href={a.urlCommons}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-semibold text-herbario underline underline-offset-4"
                >
                  Ver en Commons ↗
                </a>
              ) : null}
              <BadgeArchivo estado={a.estado} />
            </div>
          </li>
        ))}

        {/* Paso 2: Ficha en Wikidata */}
        <li className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-borde/80 bg-marfil/90 px-3.5 py-2.5">
          <div className="min-w-0 flex-1">
            <span className="font-semibold text-tinta">Ficha en Wikidata</span>
            {t.wikidata.error && <p className="mt-0.5 text-xs font-medium text-terracota">{t.wikidata.error}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-2.5">
            {t.wikidata.qid && t.wikidata.url && t.entorno !== 'simulacion' ? (
              <a
                href={t.wikidata.url}
                target="_blank"
                rel="noreferrer"
                className="font-mono text-xs font-semibold text-exportar underline underline-offset-4"
              >
                {t.wikidata.qid} ↗
              </a>
            ) : t.wikidata.qid ? (
              <span className="font-mono text-xs text-exportar">{t.wikidata.qid} (simulado)</span>
            ) : null}
            <BadgeWikidata estado={t.wikidata.estado} />
          </div>
        </li>
      </ul>

      {t.ultimoError && <p className="text-sm font-medium text-terracota">{t.ultimoError}</p>}

      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
        {(t.estado === 'error' || t.estado === 'en_cola') && (
          <Boton variante="secundario" className="min-h-10 px-4" disabled={ocupado} onClick={onReanudar}>
            Continuar subida
          </Boton>
        )}
        {t.estado !== 'publicando' && (
          <Boton variante="enlacePeligro" className="min-h-10 px-2" disabled={ocupado} onClick={onEliminar}>
            Quitar de la lista
          </Boton>
        )}
      </div>
    </li>
  );
}

function BadgeArchivo({ estado }: { estado: TrabajoPublicacion['archivos'][number]['estado'] }) {
  const mapa: Record<typeof estado, { texto: string; clase: string }> = {
    pendiente: { texto: 'Pendiente', clase: 'border-borde bg-papel text-tinta-suave' },
    subiendo: { texto: 'Subiendo…', clase: 'border-exportar-borde bg-exportar-claro text-exportar' },
    subido: { texto: 'Subida', clase: 'border-herbario-borde bg-herbario-claro text-herbario' },
    duplicado_reutilizado: { texto: 'Ya existía (enlazada)', clase: 'border-herbario-borde bg-herbario-claro text-herbario' },
    excluido: { texto: 'Privada (no sube)', clase: 'border-ambar-borde bg-ambar-claro text-ambar-tinta' },
    error: { texto: 'Error', clase: 'border-terracota-borde bg-terracota-claro text-terracota' },
  };
  const m = mapa[estado];
  return <span className={`rounded-full border px-2.5 py-0.5 font-mono text-xs font-semibold ${m.clase}`}>{m.texto}</span>;
}

function BadgeWikidata({ estado }: { estado: TrabajoPublicacion['wikidata']['estado'] }) {
  const mapa: Record<typeof estado, { texto: string; clase: string }> = {
    pendiente: { texto: 'Pendiente', clase: 'border-borde bg-papel text-tinta-suave' },
    omitido: { texto: 'Omitida', clase: 'border-borde bg-papel text-tinta-suave' },
    subiendo: { texto: 'Guardando…', clase: 'border-exportar-borde bg-exportar-claro text-exportar' },
    creado: { texto: 'Ficha creada', clase: 'border-herbario-borde bg-herbario-claro text-herbario' },
    actualizado: { texto: 'Ficha actualizada', clase: 'border-herbario-borde bg-herbario-claro text-herbario' },
    error: { texto: 'Error', clase: 'border-terracota-borde bg-terracota-claro text-terracota' },
  };
  const m = mapa[estado];
  return <span className={`rounded-full border px-2.5 py-0.5 font-mono text-xs font-semibold ${m.clase}`}>{m.texto}</span>;
}
