/**
 * Subida directa a Wikimedia Commons y Wikidata en lenguaje claro:
 * - Selector de destino: Sitio oficial de pruebas (test.commons / test.wikidata) o Público real.
 * - Flujo directo: elegir piezas → conectar cuenta OAuth 2.0 (conservando selección) → subir → verificar con enlaces directos.
 * - Cola de avance reanudable en IndexedDB que permanece visible al finalizar para verificar en Commons y Wikidata.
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
  completarPruebaSoloFotos,
  construirInicioOAuthWikimedia,
  crearClienteWikimediaReal,
  ejecutarTrabajoPublicacion,
  leerConfiguracionPuente,
  leerSesionWikimedia,
  prepararTrabajoPublicacion,
  validarLimiteLote,
  type EntornoWikimedia,
  type SesionWikimedia,
  type TrabajoPublicacion,
} from '../../wikimedia/index.ts';
import { diccionarioIncluido } from '../datos-demo.ts';
import { esNombreCientifico, tituloRegistro } from '../utilidades.ts';
import { Aviso, Boton, MiniaturaPieza, Tarjeta } from './basicos.tsx';

type EntornoReal = Exclude<EntornoWikimedia, 'simulacion'>;

const CLAVE_BORRADOR_LOTE = 'wikimedia_lote_pendiente_v1';

interface BorradorLote {
  entorno: EntornoReal;
  seleccionIds: string[];
}

function leerBorradorLote(): BorradorLote | null {
  try {
    const raw = sessionStorage.getItem(CLAVE_BORRADOR_LOTE);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<BorradorLote>;
    if ((data.entorno !== 'pruebas' && data.entorno !== 'produccion') || !Array.isArray(data.seleccionIds)) {
      return null;
    }
    return { entorno: data.entorno, seleccionIds: data.seleccionIds.filter((x): x is string => typeof x === 'string') };
  } catch {
    return null;
  }
}

function guardarBorradorLote(borrador: BorradorLote): void {
  try {
    sessionStorage.setItem(CLAVE_BORRADOR_LOTE, JSON.stringify(borrador));
  } catch {
    // Ignorar si sessionStorage está restringido.
  }
}

function limpiarBorradorLote(): void {
  try {
    sessionStorage.removeItem(CLAVE_BORRADOR_LOTE);
  } catch {
    // Ignorar.
  }
}

interface Props {
  aprobadas: Registro[];
  avisoOAuth?: { tipo: 'exito' | 'error'; texto: string };
  onDescartarAvisoOAuth?: () => void;
}

export function PublicarWikimedia({ aprobadas, avisoOAuth, onDescartarAvisoOAuth }: Props) {
  const trabajos = useLiveQuery(listarTrabajosPublicacion, []) ?? [];
  const [sesion, setSesion] = useState<SesionWikimedia | null>(() => leerSesionWikimedia());
  const [entorno, setEntorno] = useState<EntornoReal>(() => {
    const s = leerSesionWikimedia();
    if (s) return s.entorno;
    const borrador = leerBorradorLote();
    if (borrador) return borrador.entorno;
    return 'pruebas';
  });
  const [puente] = useState(() => leerConfiguracionPuente());
  const [enLinea, setEnLinea] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));

  const [seleccionadas, setSeleccionadas] = useState<Record<string, boolean>>({});
  const [confirmoProduccion, setConfirmoProduccion] = useState(false);

  const [conectando, setConectando] = useState(false);
  const [ejecutando, setEjecutando] = useState(false);
  const [progresoLote, setProgresoLote] = useState<{ actual: number; total: number } | null>(null);
  const [errorAccion, setErrorAccion] = useState<string>();
  const [wikisPendientesActivar, setWikisPendientesActivar] = useState<Array<{ host: string; urlLogin: string }>>([]);
  const [pruebasRequiereCaptchaWd, setPruebasRequiereCaptchaWd] = useState(false);
  const [verificandoPerfiles, setVerificandoPerfiles] = useState(false);
  const [marcaVerificacion, setMarcaVerificacion] = useState(0);

  useEffect(() => {
    const actualizarRed = () => setEnLinea(navigator.onLine);
    const alMostrarPagina = () => setConectando(false);
    window.addEventListener('online', actualizarRed);
    window.addEventListener('offline', actualizarRed);
    window.addEventListener('pageshow', alMostrarPagina);
    return () => {
      window.removeEventListener('online', actualizarRed);
      window.removeEventListener('offline', actualizarRed);
      window.removeEventListener('pageshow', alMostrarPagina);
    };
  }, []);

  // Sincronizar sesión si el callback OAuth terminó después del montaje inicial.
  useEffect(() => {
    const actual = leerSesionWikimedia();
    setSesion(actual);
    if (actual) setEntorno(actual.entorno);
  }, [avisoOAuth]);

  // Sincronizar selección por defecto (respetando la selección previa al salto OAuth si existe).
  useEffect(() => {
    const borrador = leerBorradorLote();
    if (borrador && aprobadas.length > 0) {
      const conjunto = new Set(borrador.seleccionIds);
      const restaurada: Record<string, boolean> = {};
      for (const r of aprobadas) restaurada[r.id] = conjunto.has(r.id);
      setSeleccionadas(restaurada);
      limpiarBorradorLote();
      return;
    }
    setSeleccionadas((prev) => {
      const next: Record<string, boolean> = {};
      for (const r of aprobadas) next[r.id] = prev[r.id] ?? true;
      return next;
    });
  }, [aprobadas]);

  const infoEntorno = ENTORNOS_WIKIMEDIA[entorno];
  // El token OAuth 2.0 de Meta-Wiki (applicable_project: *) sirve tanto en Sitio de pruebas como en Publicación real.
  const sesionValida = Boolean(sesion);
  const sesionActiva: SesionWikimedia | null = sesion ? { ...sesion, entorno } : null;
  const requiereConfirmacionPublica = entorno === 'produccion';

  // Comprobar si la cuenta global de Wikimedia ya tiene perfil local creado en los wikis destino (SUL CentralAuth)
  // y, en Sitio de pruebas, si test.wikidata.org requerirá captcha humano (cuentas sin permiso `skipcaptcha`).
  useEffect(() => {
    if (!sesionValida || !sesion || !enLinea || sesion.usuario === 'Usuario Wikimedia') {
      setWikisPendientesActivar([]);
      setPruebasRequiereCaptchaWd(false);
      return;
    }
    let cancelado = false;
    const comprobar = async () => {
      setVerificandoPerfiles(true);
      try {
        const objetivos = [
          {
            tipo: 'commons' as const,
            host: infoEntorno.commonsHost,
            apiUrl: infoEntorno.commonsApiUrl,
            urlLogin: `${infoEntorno.commonsWikiUrl}Special:UserLogin`,
          },
          {
            tipo: 'wikidata' as const,
            host: infoEntorno.wikidataHost,
            apiUrl: infoEntorno.wikidataApiUrl,
            urlLogin: `${infoEntorno.wikidataWikiUrl}Special:UserLogin`,
          },
        ];
        const resultados = await Promise.all(
          objetivos.map(async (obj) => {
            try {
              const u = `${obj.apiUrl}?action=query&list=users&ususers=${encodeURIComponent(sesion.usuario)}&usprop=rights|editcount&format=json&formatversion=2&origin=*`;
              const resp = await fetch(u);
              if (!resp.ok) return { tipo: obj.tipo, falta: false, sinSkipCaptcha: false, host: obj.host, urlLogin: obj.urlLogin };
              const data = (await resp.json()) as {
                query?: { users?: Array<{ missing?: boolean; rights?: string[] }> };
              };
              const usuario = data.query?.users?.[0];
              const falta = Boolean(usuario?.missing);
              const sinSkipCaptcha = !falta && Array.isArray(usuario?.rights) && !usuario.rights.includes('skipcaptcha');
              return { tipo: obj.tipo, falta, sinSkipCaptcha, host: obj.host, urlLogin: obj.urlLogin };
            } catch {
              return { tipo: obj.tipo, falta: false, sinSkipCaptcha: false, host: obj.host, urlLogin: obj.urlLogin };
            }
          }),
        );
        if (!cancelado) {
          setWikisPendientesActivar(
            resultados.filter((r) => r.falta).map((r) => ({ host: r.host, urlLogin: r.urlLogin })),
          );
          const wd = resultados.find((r) => r.tipo === 'wikidata');
          setPruebasRequiereCaptchaWd(entorno === 'pruebas' && Boolean(wd?.sinSkipCaptcha));
        }
      } finally {
        if (!cancelado) setVerificandoPerfiles(false);
      }
    };
    void comprobar();
    const alVolver = () => {
      void comprobar();
    };
    window.addEventListener('focus', alVolver);
    return () => {
      cancelado = true;
      window.removeEventListener('focus', alVolver);
    };
  }, [sesionValida, sesion, enLinea, infoEntorno, entorno, marcaVerificacion]);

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

    if (!puente.proxyUrl || !puente.clientId) {
      setErrorAccion(
        'La conexión con Wikimedia todavía no está activada en este servidor. Falta configurar VITE_WIKIMEDIA_PROXY_URL y VITE_WIKIMEDIA_CLIENT_ID.',
      );
      return;
    }

    guardarBorradorLote({
      entorno,
      seleccionIds: piezasMarcadas.map((p) => p.registro.id),
    });

    setConectando(true);
    try {
      const url = await construirInicioOAuthWikimedia({
        entorno,
        proxyUrl: puente.proxyUrl,
        clientId: puente.clientId,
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
      await conectarCuenta();
      return;
    }
    if (requiereConfirmacionPublica && !confirmoProduccion) {
      setErrorAccion('Marca la casilla de confirmación antes de publicar de forma pública y permanente.');
      return;
    }

    setEjecutando(true);
    setProgresoLote({ actual: 0, total: piezasMarcadas.length });
    try {
      const diccionario = diccionarioIncluido();
      const cliente = crearClienteWikimediaReal(sesionActiva!);

      const nuevosTrabajos: TrabajoPublicacion[] = [];
      for (const item of piezasMarcadas) {
        const trabajo = prepararTrabajoPublicacion(item.registro, {
          entorno,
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
      setErrorAccion('Conecta tu cuenta de Wikimedia en este entorno para continuar la subida.');
      return;
    }

    setEjecutando(true);
    setProgresoLote({ actual: 0, total: lista.length });
    try {
      const diccionario = diccionarioIncluido();
      const cliente = crearClienteWikimediaReal(sesionActiva!);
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

  const trabajosEntorno = trabajos.filter((t) => t.entorno === entorno);
  const trabajosCompletados = trabajosEntorno.filter((t) => t.estado === 'completado');
  const hayCompletados = trabajosCompletados.length > 0;
  const pendientesReintento = trabajosEntorno.filter((t) => t.estado === 'error' || t.estado === 'en_cola');

  const urlSubidasUsuario = sesionValida && sesion
    ? `${infoEntorno.commonsWikiUrl}Special:ListFiles/${encodeURIComponent(sesion.usuario.replace(/ /g, '_'))}`
    : undefined;

  const motivoBloqueo = ejecutando
    ? undefined
    : !enLinea
      ? 'Necesitas conexión a internet para subir a Wikimedia.'
      : sesionValida && wikisPendientesActivar.length > 0
        ? 'Activa primero tu perfil en el aviso del paso 1 (solo hace falta la primera vez).'
        : piezasMarcadas.length === 0
          ? 'Selecciona al menos una pieza de la lista.'
          : !validacionLote.ok
            ? `Reduce la selección a ${LIMITE_SUBIDAS_POR_LOTE} subidas o menos.`
            : sesionValida && requiereConfirmacionPublica && !confirmoProduccion
              ? 'Marca la casilla de confirmación pública para continuar.'
              : undefined;

  return (
    <div className="space-y-6">
      {avisoOAuth && (
        <Aviso
          tipo={avisoOAuth.tipo}
          titulo={avisoOAuth.tipo === 'exito' ? 'Cuenta de Wikimedia conectada' : 'No se completó el inicio de sesión'}
        >
          <p>{avisoOAuth.texto}</p>
        </Aviso>
      )}

      {/* 1. Destino y cuenta de Wikimedia */}
      <Tarjeta className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-borde pb-3">
          <div>
            <h2 className="font-serif text-xl font-medium text-tinta">1. Destino y cuenta de Wikimedia</h2>
            <p className="mt-0.5 text-sm text-tinta-suave">
              Tu app sube cada foto por la API oficial de <strong>Wikimedia Commons</strong> y crea o actualiza la ficha en{' '}
              <strong>Wikidata</strong> sin programas externos.
            </p>
          </div>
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

        {/* Selector claro de entorno: Pruebas oficiales vs Público real */}
        <div className="grid gap-2.5 sm:grid-cols-2" role="radiogroup" aria-label="Entorno de publicación Wikimedia">
          {(['pruebas', 'produccion'] as const).map((id) => {
            const cfg = ENTORNOS_WIKIMEDIA[id];
            const activo = entorno === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={activo}
                disabled={ejecutando}
                onClick={() => {
                  setEntorno(id);
                  setConfirmoProduccion(false);
                  setErrorAccion(undefined);
                }}
                className={`cursor-pointer rounded-xl border p-3.5 text-left transition-colors ${
                  activo
                    ? id === 'produccion'
                      ? 'border-terracota-borde bg-terracota-claro/45 ring-1 ring-terracota/30'
                      : 'border-herbario-borde bg-herbario-claro/55 ring-1 ring-herbario/30'
                    : 'border-borde bg-papel/50 hover:bg-papel'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-tinta">
                    {id === 'pruebas' ? 'Sitio de pruebas (recomendado primero)' : 'Publicación real (público)'}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                      id === 'produccion'
                        ? 'border-terracota-borde bg-terracota-claro text-terracota'
                        : 'border-herbario-borde bg-herbario-claro text-herbario'
                    }`}
                  >
                    {cfg.etiquetaCorta}
                  </span>
                </div>
                <p className="mt-1 font-mono text-[11px] text-tinta-suave">
                  {cfg.commonsHost} · {cfg.wikidataHost}
                </p>
              </button>
            );
          })}
        </div>

        {sesionValida && sesion ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-herbario-borde bg-herbario-claro/55 px-4 py-3.5">
              <div className="space-y-0.5">
                <p className="text-base font-bold text-tinta">
                  Conectado como <span className="font-mono text-herbario">{sesion.usuario}</span>
                </p>
                <p className="text-sm text-tinta-suave">
                  Destino: <strong>{infoEntorno.commonsHost}</strong> · Tu sesión se cierra al cerrar esta pestaña.{' '}
                  {urlSubidasUsuario && (
                    <>
                      <a
                        href={urlSubidasUsuario}
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold text-herbario underline decoration-herbario/45 underline-offset-4 hover:text-tinta"
                      >
                        Ver mis subidas en Commons ↗
                      </a>
                      {' · '}
                    </>
                  )}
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

            {wikisPendientesActivar.length > 0 && (
              <Aviso
                tipo="alerta"
                titulo="Paso único de Wikimedia: activa tu cuenta en este wiki antes de subir"
              >
                <p className="text-sm leading-relaxed text-tinta">
                  Tu cuenta global <strong className="font-mono">{sesion.usuario}</strong> todavía nunca ha entrado a{' '}
                  {wikisPendientesActivar.map((w) => w.host).join(' ni a ')}. Wikimedia exige abrir cada wiki{' '}
                  <strong>una sola vez</strong> con tu sesión iniciada para crear tu perfil local allí; al volver a esta pestaña se verificará solo.
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  {wikisPendientesActivar.map((w) => (
                    <a
                      key={w.host}
                      href={w.urlLogin}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-9 items-center rounded-lg border border-ambar-borde bg-marfil px-3 text-xs font-semibold text-tinta transition-colors hover:border-herbario hover:text-herbario"
                    >
                      Activar perfil en {w.host} ↗
                    </a>
                  ))}
                  <button
                    type="button"
                    disabled={verificandoPerfiles}
                    onClick={() => setMarcaVerificacion((n) => n + 1)}
                    className="inline-flex min-h-9 cursor-pointer items-center rounded-lg border border-herbario-borde bg-herbario-claro px-3 text-xs font-semibold text-herbario hover:bg-herbario hover:text-marfil disabled:opacity-50"
                  >
                    {verificandoPerfiles ? 'Comprobando…' : 'Ya los abrí, comprobar'}
                  </button>
                </div>
              </Aviso>
            )}

            {wikisPendientesActivar.length === 0 && pruebasRequiereCaptchaWd && (
              <Aviso tipo="info" titulo="Sobre el sitio de pruebas con cuentas nuevas">
                <p>
                  <strong>Tus fotos subirán automáticamente</strong> a <strong>test.wikipedia.org</strong> (ajustadas en memoria a menos de 90 KB para cumplir el filtro de pruebas de Wikimedia).
                </p>
                <p className="mt-1">
                  En cambio, <strong>test.wikidata.org</strong> exige resolver su captcha humano en cuentas nuevas: al terminar cada foto te daremos un botón de 1 clic con la ficha prellenada para crearla allí y verificarla. En{' '}
                  <strong>Publicación real</strong> (commons.wikimedia.org y www.wikidata.org) tanto las fotos en calidad original como las fichas de Wikidata se crean automáticamente sin este paso extra.
                </p>
              </Aviso>
            )}
          </div>
        ) : (
          <div className="space-y-4 rounded-xl border border-borde bg-papel/65 p-4">
            {sesion && sesion.entorno !== entorno && (
              <Aviso tipo="alerta" titulo={`Tu sesión actual es para ${ENTORNOS_WIKIMEDIA[sesion.entorno].etiquetaCorta}`}>
                Pulsa «Conectar cuenta de Wikimedia» para autorizar la subida en <strong>{infoEntorno.commonsHost}</strong>.
              </Aviso>
            )}

            <p className="text-sm leading-relaxed text-tinta-suave">
              Al pulsar el botón se abrirá la página oficial de Wikimedia para autorizar la subida con tu usuario. Nunca te pediremos tu contraseña aquí y al volver mantendremos tus piezas seleccionadas.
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
          </div>
        )}
      </Tarjeta>

      {/* 2. Resumen previo del lote (solo si hay piezas aprobadas pendientes de subir) */}
      {aprobadas.length > 0 ? (
        <Tarjeta className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borde pb-3">
            <div>
              <h2 className="font-serif text-xl font-medium text-tinta">2. Revisa qué piezas vas a subir</h2>
              <p className="mt-0.5 text-sm text-tinta-suave">
                Marca o desmarca las piezas del lote. Las fotos autorizadas suben primero a Commons y luego se crea o actualiza su ficha en Wikidata.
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

          {requiereConfirmacionPublica && (
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-terracota-borde bg-terracota-claro/55 p-4 text-sm">
              <input
                type="checkbox"
                className="mt-0.5 size-5 shrink-0 cursor-pointer accent-terracota"
                checked={confirmoProduccion}
                onChange={(e) => setConfirmoProduccion(e.target.checked)}
              />
              <span className="leading-relaxed text-tinta">
                <strong>Confirmo la publicación pública:</strong> entiendo que las fotos y fichas seleccionadas se publicarán de forma abierta y permanente en Wikimedia Commons y Wikidata con las licencias revisadas.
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
              disabled={Boolean(motivoBloqueo) || ejecutando || conectando}
              onClick={() => void iniciarLote()}
            >
              {ejecutando && progresoLote
                ? `Subiendo ${progresoLote.actual} de ${progresoLote.total}…`
                : ejecutando
                  ? 'Subiendo piezas…'
                  : !sesionValida
                    ? `Conectar con Wikimedia y preparar subida (${piezasMarcadas.length})`
                    : entorno === 'pruebas'
                      ? `Subir a Wikimedia Pruebas (${piezasMarcadas.length} ${piezasMarcadas.length === 1 ? 'pieza' : 'piezas'})`
                      : `Subir a Wikimedia (${piezasMarcadas.length} ${piezasMarcadas.length === 1 ? 'pieza' : 'piezas'})`}
            </Boton>
            <p className="text-sm text-tinta-suave">
              {motivoBloqueo ??
                (!sesionValida
                  ? 'Al pulsar iniciarás sesión en Wikimedia y volverás aquí con tu selección lista.'
                  : 'Si se corta internet a mitad del proceso, podrás continuar desde donde quedó sin repetir fotos.')}
            </p>
          </div>
        </Tarjeta>
      ) : (
        <Aviso
          tipo={hayCompletados ? 'exito' : 'alerta'}
          titulo={
            hayCompletados
              ? 'Todas las piezas aprobadas de este lote ya fueron subidas'
              : 'No hay piezas aprobadas pendientes por subir'
          }
        >
          {hayCompletados
            ? 'Abajo tienes los enlaces directos para verificar cada foto en Wikimedia Commons y cada ficha en Wikidata. Si necesitas llevar estas piezas a GBIF o a otro catálogo, puedes descargar el paquete .zip en la otra pestaña.'
            : 'Aprueba primero tus piezas en el paso «Revisar» para habilitar la subida directa.'}
        </Aviso>
      )}

      {/* 3. Avance y verificación en Wikimedia Commons y Wikidata */}
      {trabajosEntorno.length > 0 && (
        <Tarjeta className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borde pb-3">
            <div>
              <h2 className="font-serif text-xl font-medium text-tinta">
                Avance y verificación en Wikimedia ({trabajosEntorno.length})
              </h2>
              <p className="mt-0.5 text-sm text-tinta-suave">
                Abre los enlaces de cada fila para comprobar directamente tus fotos en <strong>{infoEntorno.commonsHost}</strong> y tus fichas en <strong>{infoEntorno.wikidataHost}</strong>.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {urlSubidasUsuario && hayCompletados && (
                <a
                  href={urlSubidasUsuario}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-10 items-center rounded-lg border border-herbario-borde bg-herbario-claro px-3.5 text-xs font-semibold text-herbario transition-colors hover:bg-herbario hover:text-marfil"
                >
                  Ver mis subidas en Commons ↗
                </a>
              )}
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
            {trabajosEntorno.map((t) => (
              <TarjetaTrabajo
                key={t.id}
                trabajo={t}
                ocupado={ejecutando}
                onReanudar={() => void reanudarTrabajos([t])}
                onOmitirPruebaWd={() => void completarPruebaSoloFotos(t)}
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
  onOmitirPruebaWd,
  onEliminar,
}: {
  trabajo: TrabajoPublicacion;
  ocupado: boolean;
  onReanudar: () => void;
  onOmitirPruebaWd: () => void;
  onEliminar: () => void;
}) {
  const esperaCaptchaWd = t.estado === 'error' && t.wikidata.estado === 'requiere_captcha';
  const todasFotosListas = t.archivos.every(
    (a) => a.estado === 'subido' || a.estado === 'duplicado_reutilizado' || a.estado === 'excluido',
  );

  const estiloEstado =
    t.estado === 'completado'
      ? 'border-herbario-borde bg-herbario-claro text-herbario'
      : esperaCaptchaWd
        ? 'border-ambar-borde bg-ambar-claro text-ambar-tinta'
        : t.estado === 'error'
          ? 'border-terracota-borde bg-terracota-claro text-terracota'
          : t.estado === 'publicando'
            ? 'border-exportar-borde bg-exportar-claro text-exportar'
            : 'border-ambar-borde bg-ambar-claro text-ambar-tinta';

  const textoEstado =
    t.estado === 'completado'
      ? 'Completado'
      : esperaCaptchaWd
        ? 'Falta captcha en Wikimedia'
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
                  className="text-xs font-semibold text-herbario underline underline-offset-4 hover:text-tinta"
                >
                  Verificar en Commons ↗
                </a>
              ) : null}
              <BadgeArchivo estado={a.estado} />
            </div>
          </li>
        ))}

        {/* Paso 2: Ficha en Wikidata */}
        <li className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-borde/80 bg-marfil/90 px-3.5 py-2.5">
          <div className="min-w-0 flex-1 space-y-1.5">
            <span className="font-semibold text-tinta">Ficha en Wikidata</span>
            {t.wikidata.error && (
              <p
                className={`text-xs font-medium ${
                  t.wikidata.estado === 'requiere_captcha' ? 'text-ambar-tinta' : 'text-terracota'
                }`}
              >
                {t.wikidata.error}
              </p>
            )}
            {t.wikidata.estado === 'requiere_captcha' && t.wikidata.urlManual && (
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <a
                  href={t.wikidata.urlManual}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-9 items-center rounded-lg border border-herbario-borde bg-herbario-claro px-3 text-xs font-semibold text-herbario transition-colors hover:bg-herbario hover:text-marfil"
                >
                  Crear ficha en {ENTORNOS_WIKIMEDIA[t.entorno].wikidataHost} (prellenada) ↗
                </a>
              </div>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2.5">
            {t.wikidata.qid && t.wikidata.url && t.entorno !== 'simulacion' ? (
              <a
                href={t.wikidata.url}
                target="_blank"
                rel="noreferrer"
                className="font-mono text-xs font-semibold text-exportar underline underline-offset-4 hover:text-tinta"
              >
                Verificar en Wikidata ({t.wikidata.qid}) ↗
              </a>
            ) : t.wikidata.qid && t.entorno === 'simulacion' ? (
              <span className="font-mono text-xs text-exportar">{t.wikidata.qid} (simulado)</span>
            ) : null}
            <BadgeWikidata estado={t.wikidata.estado} />
          </div>
        </li>
      </ul>

      {t.ultimoError && t.ultimoError !== t.wikidata.error && (
        <p className="text-sm font-medium text-terracota">{t.ultimoError}</p>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
        {esperaCaptchaWd && t.entorno === 'pruebas' && todasFotosListas && (
          <Boton variante="enlace" className="min-h-10 px-2" disabled={ocupado} onClick={onOmitirPruebaWd}>
            Omitir ficha en pruebas
          </Boton>
        )}
        {(t.estado === 'error' || t.estado === 'en_cola') && (
          <Boton variante="secundario" className="min-h-10 px-4" disabled={ocupado} onClick={onReanudar}>
            {esperaCaptchaWd ? 'Ya la creé, verificar' : 'Continuar subida'}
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
    requiere_captcha: { texto: 'Requiere captcha', clase: 'border-ambar-borde bg-ambar-claro text-ambar-tinta' },
    error: { texto: 'Error', clase: 'border-terracota-borde bg-terracota-claro text-terracota' },
  };
  const m = mapa[estado];
  return <span className={`rounded-full border px-2.5 py-0.5 font-mono text-xs font-semibold ${m.clase}`}>{m.texto}</span>;
}
