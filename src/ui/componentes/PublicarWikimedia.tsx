/**
 * Subida directa a Wikimedia Commons y Wikidata (entorno público) en lenguaje claro:
 * - Conexión simple con la cuenta de Wikimedia (configuración técnica oculta en desplegable).
 * - Selección de lote con «Seleccionar todas / Deseleccionar todas» y resumen de licencias.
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
  crearClienteWikimediaReal,
  ejecutarTrabajoPublicacion,
  guardarConfiguracionPuente,
  leerConfiguracionPuente,
  leerSesionWikimedia,
  obtenerRedirectUriOAuth,
  prepararTrabajoPublicacion,
  validarLimiteLote,
  type SesionWikimedia,
  type TrabajoPublicacion,
} from '../../wikimedia/index.ts';
import { diccionarioIncluido } from '../datos-demo.ts';
import { esNombreCientifico, tituloRegistro } from '../utilidades.ts';
import { Aviso, Boton, CLASE_ENTRADA, Campo, MiniaturaPieza, Tarjeta } from './basicos.tsx';

const ENTORNO_PUBLICO = 'produccion' as const;

interface Props {
  aprobadas: Registro[];
  avisoOAuth?: { tipo: 'exito' | 'error'; texto: string };
  onDescartarAvisoOAuth?: () => void;
}

export function PublicarWikimedia({ aprobadas, avisoOAuth, onDescartarAvisoOAuth }: Props) {
  const trabajos = useLiveQuery(listarTrabajosPublicacion, []) ?? [];
  const [sesion, setSesion] = useState<SesionWikimedia | null>(() => leerSesionWikimedia());
  const [puente, setPuente] = useState(() => leerConfiguracionPuente());
  const [enLinea, setEnLinea] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));

  const [seleccionadas, setSeleccionadas] = useState<Record<string, boolean>>({});
  const [confirmoProduccion, setConfirmoProduccion] = useState(false);

  const [conectando, setConectando] = useState(false);
  const [ejecutando, setEjecutando] = useState(false);
  const [progresoLote, setProgresoLote] = useState<{ actual: number; total: number } | null>(null);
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
      const next: Record<string, boolean> = {};
      for (const r of aprobadas) next[r.id] = prev[r.id] ?? true;
      return next;
    });
  }, [aprobadas]);

  const infoEntorno = ENTORNOS_WIKIMEDIA[ENTORNO_PUBLICO];
  const sesionValida = Boolean(sesion) && sesion?.entorno === ENTORNO_PUBLICO;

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
  const todasSeleccionadas = aprobadas.length > 0 && piezasMarcadas.length === aprobadas.length;
  const totalFotosLote = piezasMarcadas.reduce((acc, e) => acc + (e.pub.destinos.commons.apto ? e.fotosAptas : 0), 0);
  const totalExcluidasLote = piezasMarcadas.reduce((acc, e) => acc + e.fotosExcluidas, 0);
  const totalWikidataLote = piezasMarcadas.filter((e) => e.pub.destinos.wikidata.apto).length;
  const totalSubidasLote = totalFotosLote + totalWikidataLote;
  const validacionLote = validarLimiteLote(totalSubidasLote);

  function alternarTodas() {
    const marcar = !todasSeleccionadas;
    const next: Record<string, boolean> = {};
    for (const item of evaluaciones) next[item.registro.id] = marcar;
    setSeleccionadas(next);
  }

  async function conectarCuenta() {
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
        entorno: ENTORNO_PUBLICO,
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

    if (!enLinea) {
      setErrorAccion('No hay conexión a internet. Recupera la señal para subir directamente a Wikimedia.');
      return;
    }
    if (!sesionValida) {
      setErrorAccion('Conecta primero tu cuenta de Wikimedia para publicar.');
      return;
    }
    if (!confirmoProduccion) {
      setErrorAccion('Marca la casilla de confirmación antes de publicar de forma pública y permanente.');
      return;
    }

    setEjecutando(true);
    setProgresoLote({ actual: 0, total: piezasMarcadas.length });
    try {
      const diccionario = diccionarioIncluido();
      const cliente = crearClienteWikimediaReal(sesion!);

      const nuevosTrabajos: TrabajoPublicacion[] = [];
      for (const item of piezasMarcadas) {
        const trabajo = prepararTrabajoPublicacion(item.registro, {
          entorno: ENTORNO_PUBLICO,
          incluirWikidata: item.pub.destinos.wikidata.apto,
          ...(diccionario ? { diccionario } : {}),
        });
        await guardarTrabajoPublicacion(trabajo);
        nuevosTrabajos.push(trabajo);
      }

      for (let i = 0; i < nuevosTrabajos.length; i++) {
        setProgresoLote({ actual: i + 1, total: nuevosTrabajos.length });
        await ejecutarTrabajoPublicacion(nuevosTrabajos[i]!, cliente, {
          ...(diccionario ? { diccionario } : {}),
        });
      }
      setConfirmoProduccion(false);
    } catch (e) {
      setErrorAccion(e instanceof Error ? e.message : 'Ocurrió un problema durante la subida.');
    } finally {
      setEjecutando(false);
      setProgresoLote(null);
    }
  }

  async function reanudarTrabajos(lista: TrabajoPublicacion[]) {
    if (lista.length === 0) return;
    setErrorAccion(undefined);
    if (!enLinea) {
      setErrorAccion('Recupera la conexión a internet para continuar la subida.');
      return;
    }
    if (!sesionValida) {
      setErrorAccion('Conecta tu cuenta de Wikimedia para continuar la subida.');
      return;
    }

    setEjecutando(true);
    setProgresoLote({ actual: 0, total: lista.length });
    try {
      const diccionario = diccionarioIncluido();
      const cliente = crearClienteWikimediaReal(sesion!);
      for (let i = 0; i < lista.length; i++) {
        setProgresoLote({ actual: i + 1, total: lista.length });
        await ejecutarTrabajoPublicacion(lista[i]!, cliente, {
          ...(diccionario ? { diccionario } : {}),
        });
      }
    } catch (e) {
      setErrorAccion(e instanceof Error ? e.message : 'No se pudo continuar la subida.');
    } finally {
      setEjecutando(false);
      setProgresoLote(null);
    }
  }

  const trabajosPublicos = trabajos.filter((t) => t.entorno === ENTORNO_PUBLICO);
  const hayCompletados = trabajosPublicos.some((t) => t.estado === 'completado');
  const pendientesReintento = trabajosPublicos.filter((t) => t.estado === 'error' || t.estado === 'en_cola');

  const motivoBloqueo = ejecutando
    ? undefined
    : !enLinea
      ? 'Necesitas conexión a internet para subir a Wikimedia.'
      : !sesionValida
        ? 'Conecta tu cuenta de Wikimedia en el paso 1 para habilitar la subida.'
        : piezasMarcadas.length === 0
          ? 'Selecciona al menos una pieza de la lista.'
          : !validacionLote.ok
            ? `Reduce la selección a ${LIMITE_SUBIDAS_POR_LOTE} subidas o menos.`
            : !confirmoProduccion
              ? 'Marca la casilla de confirmación pública para continuar.'
              : undefined;

  return (
    <div className="space-y-6">
      {avisoOAuth && (
        <Aviso tipo={avisoOAuth.tipo} titulo={avisoOAuth.tipo === 'exito' ? 'Cuenta de Wikimedia conectada' : 'No se completó el inicio de sesión'}>
          <p>{avisoOAuth.texto}</p>
        </Aviso>
      )}

      {/* 1. Tu cuenta de Wikimedia */}
      <Tarjeta className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-borde pb-3">
          <div>
            <h2 className="font-serif text-xl font-medium text-tinta">1. Tu cuenta de Wikimedia</h2>
            <p className="mt-0.5 text-sm text-tinta-suave">
              Publicación real en <strong>Wikimedia Commons</strong> (fotos autorizadas) y <strong>Wikidata</strong> (fichas aptas).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-terracota-borde bg-terracota-claro px-2.5 py-1 font-mono text-xs font-semibold uppercase text-terracota">
              Público
            </span>
            <span
              className={`rounded-full border px-3 py-1 font-mono text-xs font-semibold ${
                enLinea
                  ? 'border-herbario-borde bg-herbario-claro text-herbario'
                  : 'border-ambar-borde bg-ambar-claro text-ambar-tinta'
              }`}
            >
              {enLinea ? 'Con internet' : 'Sin internet'}
            </span>
          </div>
        </div>

        {sesionValida && sesion ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-herbario-borde bg-herbario-claro/55 px-4 py-3.5">
            <div className="space-y-0.5">
              <p className="text-base font-bold text-tinta">
                Conectado como <span className="font-mono text-herbario">{sesion.usuario}</span>
              </p>
              <p className="text-sm text-tinta-suave">
                Destino público · Tu sesión se cerrará sola al cerrar esta pestaña.{' '}
                <a
                  href={infoEntorno.revocarAccesoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-herbario underline decoration-herbario/45 underline-offset-4 hover:text-tinta"
                >
                  Administrar permisos ↗
                </a>
              </p>
            </div>
            <Boton variante="secundario" className="min-h-11 px-4" onClick={desconectar}>
              Cerrar sesión
            </Boton>
          </div>
        ) : (
          <div className="space-y-4 rounded-xl border border-borde bg-papel/65 p-4">
            {sesion && sesion.entorno !== ENTORNO_PUBLICO && (
              <Aviso tipo="alerta" titulo="Tu sesión anterior corresponde a otro entorno">
                Vuelve a conectar tu cuenta para autorizar la publicación pública en Wikimedia.
              </Aviso>
            )}

            <p className="text-sm leading-relaxed text-tinta-suave">
              Al pulsar el botón se abrirá la página oficial de Wikimedia para autorizar la subida con tu usuario. Nunca te pediremos tu contraseña aquí.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <Boton disabled={conectando || !enLinea} onClick={() => void conectarCuenta()}>
                {conectando ? 'Abriendo Wikimedia…' : 'Conectar cuenta de Wikimedia'}
              </Boton>
              <a
                href={infoEntorno.revocarAccesoUrl}
                target="_blank"
                rel="noreferrer"
                className="text-sm font-semibold text-herbario underline decoration-herbario/45 underline-offset-4 hover:text-tinta"
              >
                Administrar permisos ↗
              </a>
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

      {/* 2. Resumen previo del lote */}
      <Tarjeta className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borde pb-3">
          <div>
            <h2 className="font-serif text-xl font-medium text-tinta">2. Revisa qué piezas vas a subir</h2>
            <p className="mt-0.5 text-sm text-tinta-suave">
              Marca o desmarca las piezas del lote. Las fotos autorizadas suben a Commons y las fichas aptas se enlazan en Wikidata automáticamente.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-xs font-medium tabular-nums text-tinta-suave">
              {piezasMarcadas.length}/{aprobadas.length} {aprobadas.length === 1 ? 'seleccionada' : 'seleccionadas'}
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

        <ul className="divide-y divide-borde overflow-hidden rounded-xl border border-borde bg-marfil">
          {evaluaciones.map(({ registro: r, pub, fotosAptas, fotosExcluidas }) => {
            const marcada = Boolean(seleccionadas[r.id]);
            const cientifico = esNombreCientifico(r);
            return (
              <li
                key={r.id}
                className={`flex items-center gap-3 p-3.5 transition-colors sm:p-4 ${
                  marcada ? 'bg-marfil hover:bg-papel/50' : 'bg-papel/45 opacity-70'
                }`}
              >
                <label className="inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center">
                  <input
                    type="checkbox"
                    aria-label={`Incluir ${tituloRegistro(r)} en la subida`}
                    className="size-5 cursor-pointer accent-herbario"
                    checked={marcada}
                    onChange={(e) => setSeleccionadas((prev) => ({ ...prev, [r.id]: e.target.checked }))}
                  />
                </label>

                <MiniaturaPieza
                  archivo={r.archivos.find((a) => a.rol === 'especimen') ?? r.archivos[0]}
                  registro={r}
                  perfil={r.perfil}
                  tamano="sm"
                  conSigla
                />

                <div className="min-w-0 flex-1">
                  <a
                    href={`#/pieza/${encodeURIComponent(r.id)}`}
                    className={`block truncate font-serif text-base font-medium text-tinta underline-offset-4 hover:text-herbario hover:underline ${
                      cientifico ? 'italic' : ''
                    }`}
                  >
                    {tituloRegistro(r)}
                  </a>
                  <p className="font-mono text-xs text-tinta-suave">
                    {r.numeroCatalogo ?? 'Sin catálogo'} · {fotosAptas} {fotosAptas === 1 ? 'foto a Commons' : 'fotos a Commons'}
                    {fotosExcluidas > 0 ? ` · ${fotosExcluidas} privada${fotosExcluidas === 1 ? '' : 's'} (no sube)` : ''}
                    {pub.destinos.wikidata.apto
                      ? r.enlaces.wikidataQid
                        ? ` · actualiza Wikidata (${r.enlaces.wikidataQid})`
                        : ' · ficha en Wikidata'
                      : ' · solo Commons'}
                  </p>
                </div>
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

        {errorAccion && (
          <Aviso tipo="error" titulo="Revisa antes de continuar">
            {errorAccion}
          </Aviso>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Boton
            disabled={Boolean(motivoBloqueo) || ejecutando}
            onClick={() => void iniciarLote()}
          >
            {ejecutando && progresoLote
              ? `Subiendo ${progresoLote.actual} de ${progresoLote.total}…`
              : ejecutando
                ? 'Subiendo piezas…'
                : `Subir a Wikimedia (${piezasMarcadas.length} ${piezasMarcadas.length === 1 ? 'pieza' : 'piezas'})`}
          </Boton>
          <p className="text-sm text-tinta-suave">
            {motivoBloqueo ??
              'Si se corta internet a mitad del proceso, podrás continuar desde donde quedó sin repetir fotos.'}
          </p>
        </div>
      </Tarjeta>

      {/* 3. Avance de la subida */}
      {trabajosPublicos.length > 0 && (
        <Tarjeta className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borde pb-3">
            <div>
              <h2 className="font-serif text-xl font-medium text-tinta">Avance de la subida ({trabajosPublicos.length})</h2>
              <p className="mt-0.5 text-sm text-tinta-suave">
                El progreso se guarda en este equipo. Si alguna pieza falló por falta de señal, pulsa «Continuar».
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {pendientesReintento.length > 1 && (
                <Boton
                  variante="secundario"
                  className="min-h-10 px-4"
                  disabled={ejecutando || !enLinea || !sesionValida}
                  onClick={() => void reanudarTrabajos(pendientesReintento)}
                >
                  Reintentar pendientes ({pendientesReintento.length})
                </Boton>
              )}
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
          </div>

          <ul className="space-y-3">
            {trabajosPublicos.map((t) => (
              <TarjetaTrabajo
                key={t.id}
                trabajo={t}
                ocupado={ejecutando}
                onReanudar={() => void reanudarTrabajos([t])}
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
