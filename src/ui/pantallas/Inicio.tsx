/**
 * Inicio: mesa curatorial de gabinete con encabezado compacto en tinta petróleo,
 * acción primaria de registro integrada, barra unificada de estado/búsqueda/filtros
 * y cuadrícula de fichas elevadas (3 columnas en escritorio, 2 en tableta, 1 en móvil).
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useDeferredValue, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import {
  ESTADOS_REVISION,
  ETIQUETAS_PERFIL,
  PERFILES,
  aptitudDeLicencia,
  nuevoRegistro,
  type Archivo,
  type ConfiguracionMuseo,
  type EstadoRevision,
  type Perfil,
  type Registro,
} from '../../schema/index.ts';
import { ErrorValidacion, guardarConfiguracionMuseo, guardarRegistro, listarRegistros } from '../../db/database.ts';
import {
  Aviso,
  Boton,
  CLASE_ENTRADA,
  Campo,
  EtiquetaEstado,
} from '../componentes/basicos.tsx';
import { CargarMuestras } from '../componentes/Muestras.tsx';
import { usePreviaArchivo } from '../previsualizacion.ts';
import {
  CRITERIOS_INICIALES,
  OPCIONES_CALIDAD,
  OPCIONES_ORDEN,
  contarFiltrosSecundarios,
  filtrarSinEstado,
  filtrarYOrdenarCatalogo,
  opcionesColeccion,
  tieneFiltrosActivos,
  type CriteriosCatalogo,
  type FiltroCalidad,
  type OrdenCatalogo,
  type PerfilFiltro,
} from '../catalogo-filtro.ts';
import { navegar } from '../navegacion.ts';
import {
  ESTILO_SIGLA_PERFIL,
  ETIQUETAS_ESTADO,
  SIGLA_PERFIL,
  esNombreCientifico,
  fechaRelativa,
  subtituloRegistro,
  tituloRegistro,
} from '../utilidades.ts';

/** Retrasos no uniformes (< 280 ms en total) solo en la apertura inicial del catálogo. */
const RETRASOS_INICIALES = [0, 35, 65, 90, 110, 125] as const;
const CLAVE_FILTROS_SESION = 'catalogo_filtros_v1';

function leerCriteriosGuardados(): CriteriosCatalogo {
  try {
    const raw = sessionStorage.getItem(CLAVE_FILTROS_SESION);
    if (!raw) return CRITERIOS_INICIALES;
    const parsed = JSON.parse(raw) as Partial<CriteriosCatalogo>;
    return { ...CRITERIOS_INICIALES, ...parsed };
  } catch {
    return CRITERIOS_INICIALES;
  }
}

export function Inicio({ config }: { config: ConfiguracionMuseo }) {
  const [criterios, setCriterios] = useState<CriteriosCatalogo>(leerCriteriosGuardados);
  const [filtrosAbiertos, setFiltrosAbiertos] = useState(() => contarFiltrosSecundarios(leerCriteriosGuardados()) > 0);
  const [errorCreacion, setErrorCreacion] = useState<string>();
  const [modalColeccionAbierto, setModalColeccionAbierto] = useState(false);
  const [coleccionRecienCreada, setColeccionRecienCreada] = useState<{ nombre: string; codigo: string }>();
  const buscadorRef = useRef<HTMLInputElement>(null);
  const yaAnimoLista = useRef(false);

  const todosRegistros = useLiveQuery(() => listarRegistros(), []);
  const consultaDiferida = useDeferredValue(criterios.consulta);

  const coleccionesDisponibles = useMemo(
    () => opcionesColeccion(todosRegistros ?? [], config),
    [todosRegistros, config],
  );
  const coleccionesDelMuseo = useMemo(
    () => coleccionesDisponibles.filter((c) => c.delMuseo),
    [coleccionesDisponibles],
  );
  const otrasColecciones = useMemo(
    () => coleccionesDisponibles.filter((c) => !c.delMuseo),
    [coleccionesDisponibles],
  );

  const coleccionValida =
    criterios.coleccion === 'todas' ||
    todosRegistros === undefined ||
    coleccionesDisponibles.some((c) => c.valor === criterios.coleccion);

  const criteriosVigentes = useMemo<CriteriosCatalogo>(
    () => (coleccionValida ? criterios : { ...criterios, coleccion: 'todas' }),
    [criterios, coleccionValida],
  );

  const criteriosEfectivos = useMemo<CriteriosCatalogo>(
    () => ({ ...criteriosVigentes, consulta: consultaDiferida }),
    [criteriosVigentes, consultaDiferida],
  );

  useEffect(() => {
    if (!coleccionValida) {
      setCriterios((prev) => ({ ...prev, coleccion: 'todas' }));
    }
  }, [coleccionValida]);

  useEffect(() => {
    try {
      sessionStorage.setItem(CLAVE_FILTROS_SESION, JSON.stringify(criteriosVigentes));
    } catch {
      // Ignorar si sessionStorage no está disponible.
    }
  }, [criteriosVigentes]);

  // Atajo "/" para saltar al buscador sin estorbar cuando se escribe en otro campo.
  useEffect(() => {
    const alPulsar = (ev: KeyboardEvent) => {
      if (ev.key !== '/' || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const activo = document.activeElement;
      if (
        activo instanceof HTMLInputElement ||
        activo instanceof HTMLTextAreaElement ||
        activo instanceof HTMLSelectElement ||
        (activo instanceof HTMLElement && activo.isContentEditable)
      ) {
        return;
      }
      if (!buscadorRef.current) return;
      ev.preventDefault();
      buscadorRef.current.focus();
    };
    window.addEventListener('keydown', alPulsar);
    return () => window.removeEventListener('keydown', alPulsar);
  }, []);

  const total = todosRegistros?.length ?? 0;
  const naturales = useMemo(
    () => todosRegistros?.filter((r) => r.perfil !== 'cultural').length ?? 0,
    [todosRegistros],
  );
  const culturales = useMemo(
    () => todosRegistros?.filter((r) => r.perfil === 'cultural').length ?? 0,
    [todosRegistros],
  );

  const baseSinEstado = useMemo(
    () => filtrarSinEstado(todosRegistros ?? [], criteriosEfectivos),
    [todosRegistros, criteriosEfectivos],
  );

  const conteoEstado = useMemo(() => {
    const mapa: Record<EstadoRevision, number> = {
      borrador: 0,
      en_revision: 0,
      devuelto: 0,
      aprobado: 0,
      exportado: 0,
    };
    for (const r of baseSinEstado) mapa[r.revision.estado] += 1;
    return mapa;
  }, [baseSinEstado]);

  const registros = useMemo(
    () => (todosRegistros ? filtrarYOrdenarCatalogo(todosRegistros, criteriosEfectivos) : undefined),
    [todosRegistros, criteriosEfectivos],
  );

  const secundariosActivos = contarFiltrosSecundarios(criteriosVigentes);
  const hayFiltros = tieneFiltrosActivos(criteriosVigentes);

  const actualizar = <K extends keyof CriteriosCatalogo>(clave: K, valor: CriteriosCatalogo[K]) =>
    setCriterios((prev) => ({ ...prev, [clave]: valor }));

  const limpiarTodo = () => {
    setCriterios(CRITERIOS_INICIALES);
    buscadorRef.current?.focus();
  };

  async function crearPieza(coleccionCodigo?: string) {
    setErrorCreacion(undefined);
    try {
      const registro = nuevoRegistro(
        config,
        coleccionCodigo ? { coleccion: coleccionCodigo } : { perfil: 'biologico' },
      );
      const id = await guardarRegistro(registro);
      navegar({ pantalla: 'pieza', id, paso: 'fotos' });
    } catch (e) {
      setErrorCreacion(e instanceof Error ? e.message : 'No se pudo crear la pieza.');
    }
  }

  useEffect(() => {
    if (registros && registros.length > 0) {
      yaAnimoLista.current = true;
    }
  }, [registros]);

  const animarEntrada = !yaAnimoLista.current && !hayFiltros;

  return (
    <div className="space-y-5">
      {/* Encabezado curatorial compacto: identidad + resumen esencial + acción primaria */}
      <section className="banda-petroleo rounded-2xl px-5 py-5 text-papel sm:px-6 sm:py-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1 space-y-1">
            <h1 className="text-2xl font-bold tracking-[-0.025em] text-papel sm:text-[30px] sm:leading-[1.15]">
              Catálogo de piezas
            </h1>
            <p className="text-sm leading-relaxed text-papel/80">
              {total === 0 ? (
                'Aún no hay piezas en este dispositivo. Registra la primera o carga una muestra real para probar el flujo.'
              ) : (
                <>
                  <span>{config.institucion.nombre}</span>
                  <span aria-hidden className="mx-1.5 opacity-45">
                    ·
                  </span>
                  <span className="tabular-nums">
                    {total} {total === 1 ? 'pieza' : 'piezas'}
                  </span>
                  <span className="ml-1.5 text-papel/65 tabular-nums">
                    ({naturales} nat · {culturales} art)
                  </span>
                </>
              )}
            </p>
            {config.colecciones.length === 0 && (
              <p className="pt-0.5 text-xs text-papel/75">
                Sin colecciones configuradas: crea una aquí mismo o usa el perfil predeterminado.
              </p>
            )}
          </div>

          <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={() => {
                setColeccionRecienCreada(undefined);
                setModalColeccionAbierto(true);
              }}
              className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-papel/30 bg-papel/10 px-4 text-sm font-semibold text-papel transition-[background-color,border-color,transform] duration-150 hover:bg-papel/20 active:scale-[0.97] sm:w-auto"
            >
              + Nueva colección
            </button>
            <BotonRegistrarPieza
              config={config}
              coleccionActiva={criteriosVigentes.coleccion !== 'todas' ? criteriosVigentes.coleccion : undefined}
              onCrear={(codigo) => void crearPieza(codigo)}
              onNuevaColeccion={() => {
                setColeccionRecienCreada(undefined);
                setModalColeccionAbierto(true);
              }}
            />
          </div>
        </div>
      </section>

      {coleccionRecienCreada && (
        <Aviso tipo="exito" titulo={`Colección «${coleccionRecienCreada.nombre}» (${coleccionRecienCreada.codigo}) creada`}>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <Boton
              variante="secundario"
              className="min-h-10 px-3.5 text-xs"
              onClick={() => void crearPieza(coleccionRecienCreada.codigo)}
            >
              + Registrar primera pieza en {coleccionRecienCreada.codigo}
            </Boton>
            <Boton
              variante="enlace"
              className="min-h-9 text-xs"
              onClick={() => setColeccionRecienCreada(undefined)}
            >
              Ocultar aviso
            </Boton>
          </div>
        </Aviso>
      )}

      {errorCreacion && <Aviso tipo="error">{errorCreacion}</Aviso>}

      {total > 0 && (
        <section aria-label="Filtrar y buscar en el catálogo" className="ficha-gabinete space-y-3 rounded-2xl p-3 sm:p-4">
{/* Pestañas de estado editorial: resumen y filtro principal */}
          <div className="relative">
            <nav
              aria-label="Filtrar por estado"
              className="bandeja-gabinete barra-estados-scroll flex gap-1 rounded-xl p-1 pb-2 sm:pb-1"
            >
              <ChipFiltro activo={criterios.estado === 'todas'} onClick={() => actualizar('estado', 'todas')}>
                Todas <span className="ml-1 tabular-nums opacity-70">{baseSinEstado.length}</span>
              </ChipFiltro>
              {ESTADOS_REVISION.map((e) => (
                <ChipFiltro key={e} activo={criterios.estado === e} onClick={() => actualizar('estado', e)}>
                  {ETIQUETAS_ESTADO[e]} <span className="ml-1 tabular-nums opacity-70">{conteoEstado[e]}</span>
                </ChipFiltro>
              ))}
            </nav>

            {/* Indicador visual en móvil de que hay más pestañas hacia la derecha */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-1 right-0 w-9 rounded-r-xl bg-gradient-to-l from-archivo via-archivo/85 to-transparent sm:hidden"
            />
          </div>

          {/* Fila única simétrica: búsqueda instantánea + orden + botón de filtros */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div role="search" className="relative min-w-0 flex-1">
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-tinta-suave/70"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input
                ref={buscadorRef}
                type="search"
                aria-label="Buscar piezas en el catálogo"
                placeholder="Buscar por catálogo, especie, título, localidad o ficha…"
                value={criterios.consulta}
                onChange={(e) => actualizar('consulta', e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && criterios.consulta) {
                    e.preventDefault();
                    actualizar('consulta', '');
                  }
                }}
                className={`${CLASE_ENTRADA} pr-11 pl-10 [&::-webkit-search-cancel-button]:hidden`}
              />
              {criterios.consulta ? (
                <button
                  type="button"
                  aria-label="Limpiar búsqueda"
                  onClick={() => {
                    actualizar('consulta', '');
                    buscadorRef.current?.focus();
                  }}
                  className="absolute top-1/2 right-1.5 inline-grid size-9 -translate-y-1/2 cursor-pointer place-items-center rounded-md text-tinta-suave transition-colors hover:bg-archivo hover:text-tinta active:scale-95"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                    <path d="M18 6 6 18" />
                    <path d="m6 6 12 12" />
                  </svg>
                </button>
              ) : (
                <kbd
                  aria-hidden
                  title="Pulsa / para buscar"
                  className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 rounded border border-borde bg-marfil px-1.5 py-0.5 font-mono text-[11px] font-medium text-tinta-suave/70 sm:inline-block"
                >
                  /
                </kbd>
              )}
            </div>

            <div className="flex items-center gap-2">
              <select
                aria-label="Ordenar piezas"
                value={criterios.orden}
                onChange={(e) => actualizar('orden', e.target.value as OrdenCatalogo)}
                className={`${CLASE_ENTRADA} min-w-0 flex-1 sm:w-52 sm:flex-none`}
              >
                {OPCIONES_ORDEN.map((o) => (
                  <option key={o.valor} value={o.valor}>
                    {o.texto}
                  </option>
                ))}
              </select>

              <button
                type="button"
                aria-expanded={filtrosAbiertos}
                aria-controls="panel-filtros-catalogo"
                onClick={() => setFiltrosAbiertos((v) => !v)}
                className={`inline-flex min-h-12 shrink-0 cursor-pointer items-center gap-2 rounded-lg border px-3.5 text-sm font-semibold transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97] ${
                  filtrosAbiertos || secundariosActivos > 0
                    ? 'border-herbario bg-herbario-claro/65 text-herbario'
                    : 'border-borde-fuerte/80 bg-papel/65 text-tinta hover:border-borde-fuerte hover:bg-marfil'
                }`}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M3 6h18" />
                  <path d="M7 12h10" />
                  <path d="M10 18h4" />
                </svg>
                <span>Filtros</span>
                {secundariosActivos > 0 && (
                  <span className="inline-grid min-w-5 place-items-center rounded-full bg-herbario px-1.5 py-0.5 font-mono text-[11px] font-semibold leading-none tabular-nums text-marfil">
                    {secundariosActivos}
                  </span>
                )}
              </button>
            </div>
          </div>

          {filtrosAbiertos && (
            <div
              id="panel-filtros-catalogo"
              className="grid gap-3 border-t border-borde pt-3.5 sm:grid-cols-3"
            >
              <Campo etiqueta="Tipo de pieza">
                {(p) => (
                  <select
                    {...p}
                    className={CLASE_ENTRADA}
                    value={criterios.perfil}
                    onChange={(e) => actualizar('perfil', e.target.value as PerfilFiltro)}
                  >
                    <option value="todos">Todos los tipos</option>
                    {PERFILES.map((perfil) => (
                      <option key={perfil} value={perfil}>
                        {ETIQUETAS_PERFIL[perfil]}
                      </option>
                    ))}
                  </select>
                )}
              </Campo>

              <Campo etiqueta="Colección">
                {(p) => (
                  <select
                    {...p}
                    className={CLASE_ENTRADA}
                    value={criteriosVigentes.coleccion}
                    onChange={(e) => actualizar('coleccion', e.target.value)}
                  >
                    <option value="todas">Todas las colecciones</option>
                    {otrasColecciones.length > 0 ? (
                      <>
                        {coleccionesDelMuseo.length > 0 && (
                          <optgroup label="Colecciones del museo">
                            {coleccionesDelMuseo.map((c) => (
                              <option key={c.valor} value={c.valor}>
                                {c.texto}
                              </option>
                            ))}
                          </optgroup>
                        )}
                        <optgroup label="Otras con piezas registradas">
                          {otrasColecciones.map((c) => (
                            <option key={c.valor} value={c.valor}>
                              {c.texto}
                            </option>
                          ))}
                        </optgroup>
                      </>
                    ) : (
                      coleccionesDelMuseo.map((c) => (
                        <option key={c.valor} value={c.valor}>
                          {c.texto}
                        </option>
                      ))
                    )}
                  </select>
                )}
              </Campo>

              <Campo etiqueta="Derechos y destino">
                {(p) => (
                  <select
                    {...p}
                    className={CLASE_ENTRADA}
                    value={criterios.calidad}
                    onChange={(e) => actualizar('calidad', e.target.value as FiltroCalidad)}
                  >
                    {OPCIONES_CALIDAD.map((o) => (
                      <option key={o.valor} value={o.valor}>
                        {o.texto}
                      </option>
                    ))}
                  </select>
                )}
              </Campo>
            </div>
          )}

          {/* Resumen discreto cuando hay búsqueda o filtros activos */}
          {hayFiltros && registros && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-borde/70 pt-2.5 text-xs text-tinta-suave">
              <p className="font-mono tabular-nums" aria-live="polite">
                Mostrando <strong className="font-semibold text-tinta">{registros.length}</strong> de{' '}
                <strong className="font-semibold text-tinta">{total}</strong>{' '}
                {total === 1 ? 'pieza' : 'piezas'}
              </p>
              <button
                type="button"
                onClick={limpiarTodo}
                className="cursor-pointer font-semibold text-herbario underline decoration-herbario/45 underline-offset-4 transition-colors hover:text-tinta hover:decoration-tinta"
              >
                Limpiar búsqueda y filtros
              </button>
            </div>
          )}
        </section>
      )}

      {registros && registros.length > 0 && (
        <ul className="rejilla-catalogo">
          {registros.map((r, idx) => (
            <li
              key={r.id}
              className={`min-w-0 ${animarEntrada && idx < RETRASOS_INICIALES.length ? 'ficha-cadencia' : ''}`}
              style={
                animarEntrada && idx < RETRASOS_INICIALES.length
                  ? ({ '--retraso': `${RETRASOS_INICIALES[idx]}ms` } as CSSProperties)
                  : undefined
              }
            >
              <TarjetaPieza registro={r} />
            </li>
          ))}
        </ul>
      )}

      {registros && registros.length === 0 && total > 0 && (
        <div className="bandeja-gabinete space-y-3 rounded-xl px-5 py-12 text-center">
          <p className="font-serif text-lg font-medium text-tinta">
            {criterios.consulta.trim()
              ? `No hay piezas que coincidan con «${criterios.consulta.trim()}»`
              : criterios.estado !== 'todas'
                ? `Sin piezas en «${ETIQUETAS_ESTADO[criterios.estado]}» con estos filtros`
                : 'Ninguna pieza coincide con los filtros actuales'}
          </p>
          <p className="mx-auto max-w-md text-sm text-tinta-suave">
            Prueba con menos palabras, revisa el estado seleccionado o limpia los filtros para volver a ver todo el gabinete.
          </p>
          <div className="pt-1">
            <Boton variante="secundario" onClick={limpiarTodo}>
              Limpiar búsqueda y filtros
            </Boton>
          </div>
        </div>
      )}

      {todosRegistros && total === 0 && <CargarDemostracion />}

      <ModalNuevaColeccion
        abierto={modalColeccionAbierto}
        config={config}
        onCerrar={() => setModalColeccionAbierto(false)}
        onCreada={(nueva) => {
          setModalColeccionAbierto(false);
          setColeccionRecienCreada(nueva);
        }}
      />
    </div>
  );
}

function TarjetaPieza({ registro: r }: { registro: Registro }) {
  const fotoPrincipal = r.archivos.find((a) => a.rol === 'especimen') ?? r.archivos[0];
  const totalFotos = r.archivos.length;
  const aptas = r.archivos.filter((a) => a.licencia && aptitudDeLicencia(a.licencia.id).commons).length;
  const cientifico = esNombreCientifico(r);

  return (
    <a
      href={`#/pieza/${encodeURIComponent(r.id)}`}
      className="tarjeta-catalogo-enlace group focus-visible:rounded-2xl"
    >
      <article className="ficha-gabinete ficha-interactiva overflow-clip rounded-2xl">
        {/* Imagen principal como protagonista visual, con insignia discreta de perfil */}
        <PortadaPieza archivo={fotoPrincipal} registro={r} perfil={r.perfil} />

        {/* Bloque compacto de identificación */}
        <div className="min-w-0 space-y-1 px-4 pt-3.5 pb-3">
          <h2
            className={`line-clamp-2 text-[17px] font-bold leading-snug tracking-[-0.015em] text-[#0E242C] transition-colors duration-150 group-hover:text-herbario ${
              cientifico ? 'italic' : ''
            }`}
          >
            {tituloRegistro(r)}
          </h2>
          <p className="truncate font-mono text-[11.5px] font-medium text-tinta-suave">
            {r.numeroCatalogo ?? 'Sin n.° catálogo'}
          </p>
          <p className="truncate text-xs text-tinta-suave/90">{subtituloRegistro(r)}</p>
        </div>

        {/* Pie con metadatos, iconos, estado y flecha */}
        <footer className="flex flex-col gap-2.5 border-t border-borde/75 px-4 py-3">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-tinta-suave">
            <span className="inline-flex items-center gap-1 tabular-nums">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0 opacity-75">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <path d="M14 2v6h6" />
              </svg>
              <span>
                {totalFotos === 0 ? 'Sin fotos' : `${totalFotos} ${totalFotos === 1 ? 'archivo' : 'archivos'}`}
              </span>
            </span>
            {totalFotos > 0 && (
              <>
                <span aria-hidden className="opacity-35">
                  ·
                </span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0 text-herbario">
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                  <span>{aptas} {aptas === 1 ? 'apto' : 'aptos'}</span>
                </span>
              </>
            )}
            <span aria-hidden className="opacity-35">
              ·
            </span>
            <span className="inline-flex items-center gap-1">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0 opacity-75">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
              </svg>
              <span>{fechaRelativa(r.modificado)}</span>
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <EtiquetaEstado estado={r.revision.estado} />
            <span
              aria-hidden
              className="inline-grid size-7 shrink-0 place-items-center rounded-full bg-archivo text-tinta-suave transition-[transform,background-color,color] duration-150 group-hover:translate-x-0.5 group-hover:bg-herbario-claro group-hover:text-herbario"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14" />
                <path d="m12 5 7 7-7 7" />
              </svg>
            </span>
          </div>
        </footer>
      </article>
    </a>
  );
}

function ChipFiltro({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      onClick={onClick}
      className={`inline-flex min-h-10 shrink-0 cursor-pointer items-center justify-center rounded-lg px-3.5 font-mono text-xs font-medium transition-[background-color,color,box-shadow,transform] duration-150 active:scale-[0.97] sm:flex-1 ${
        activo
          ? 'bg-marfil text-tinta shadow-[0_1px_3px_rgba(20,45,53,0.12)] ring-1 ring-borde-fuerte/45'
          : 'text-tinta-suave hover:bg-marfil/55 hover:text-tinta'
      }`}
    >
      {children}
    </button>
  );
}

/** Portada fotográfica a sangre para la tarjeta del catálogo, con insignia de perfil en la esquina. */
function PortadaPieza({
  archivo,
  registro,
  perfil,
}: {
  archivo?: Archivo;
  registro: Registro;
  perfil: Registro['perfil'];
}) {
  const previa = usePreviaArchivo(archivo, registro);

  return (
    <div className="miniatura-marco relative aspect-[4/3] w-full overflow-clip border-b border-borde/70 bg-[#121D22]">
      {previa.url ? (
        <img
          src={previa.url}
          alt=""
          loading="lazy"
          onError={previa.marcarError}
          className="block size-full object-cover"
        />
      ) : (
        <div className="flex size-full flex-col items-center justify-center gap-2 bg-archivo/85 px-4 text-center text-tinta-suave/70">
          <svg
            width="30"
            height="30"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
            className="opacity-60"
          >
            <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z" />
            <circle cx="12" cy="13" r="3" />
          </svg>
          <span className="font-mono text-[11px] font-medium tracking-[0.04em]">Sin fotografía</span>
        </div>
      )}
      <span
        aria-hidden
        className={`absolute top-2.5 left-2.5 rounded-md border px-2 py-0.5 font-sans text-[11px] font-bold tracking-[0.06em] shadow-[0_2px_6px_rgba(0,0,0,0.28)] ${ESTILO_SIGLA_PERFIL[perfil]}`}
      >
        {SIGLA_PERFIL[perfil]}
      </span>
    </div>
  );
}

function BotonRegistrarPieza({
  config,
  coleccionActiva,
  onCrear,
  onNuevaColeccion,
}: {
  config: ConfiguracionMuseo;
  coleccionActiva?: string;
  onCrear: (coleccionCodigo?: string) => void;
  onNuevaColeccion: () => void;
}) {
  const idBase = useId();
  const triggerId = `${idBase}-trigger`;
  const menuId = `${idBase}-menu`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const groupRef = useRef<HTMLDivElement>(null);
  const abrirConTecladoRef = useRef(false);
  const punteroEnTriggerRef = useRef(false);
  const [abierto, setAbierto] = useState(false);

  const coleccionesOrdenadas = useMemo(() => {
    if (!coleccionActiva) return config.colecciones;
    return [...config.colecciones].sort((a, b) => {
      if (a.codigo === coleccionActiva) return -1;
      if (b.codigo === coleccionActiva) return 1;
      return 0;
    });
  }, [config.colecciones, coleccionActiva]);

  useEffect(() => {
    const pop = popoverRef.current;
    const trigger = triggerRef.current;
    const group = groupRef.current;
    if (!pop || !trigger || !group) return;

    const alAlternar = (ev: Event) => {
      const nuevoEstado = (ev as ToggleEvent).newState;
      const estaAbierto = nuevoEstado === 'open';
      setAbierto(estaAbierto);
      if (!estaAbierto) {
        abrirConTecladoRef.current = false;
        return;
      }

      // Respaldo de posicionamiento solo si CSS Anchor Positioning no está disponible.
      if (!CSS.supports('position-area', 'block-end')) {
        const t = trigger.getBoundingClientRect();
        const m = pop.getBoundingClientRect();
        const espacio = 8;
        const cabeAbajo = t.bottom + espacio + m.height <= window.innerHeight - 8;
        const top = cabeAbajo
          ? t.bottom + espacio
          : Math.max(8, t.top - espacio - m.height);
        const left = Math.max(8, Math.min(t.right - m.width, window.innerWidth - m.width - 8));
        pop.style.top = `${top}px`;
        pop.style.left = `${left}px`;
      }

      if (abrirConTecladoRef.current) {
        const primero = group.querySelector<HTMLButtonElement>('button:not(:disabled)');
        primero?.focus({ preventScroll: true });
        abrirConTecladoRef.current = false;
      }
    };

    const alTeclaEnMenu = (ev: KeyboardEvent) => {
      if (ev.key === 'Tab') {
        pop.hidePopover?.();
        return;
      }
      if (ev.key === 'Escape') {
        pop.hidePopover?.();
        trigger.focus({ preventScroll: true });
      }
    };

    pop.addEventListener('toggle', alAlternar);
    group.addEventListener('keydown', alTeclaEnMenu);

    // Respaldo de focusgroup solo en navegadores sin soporte nativo.
    let limpiarFallbackFocusgroup: (() => void) | undefined;
    if (!('focusGroup' in HTMLElement.prototype)) {
      group.setAttribute('role', 'menu');
      const botones = Array.from(group.querySelectorAll<HTMLButtonElement>('button:not([role])'));
      for (const b of botones) b.setAttribute('role', 'menuitem');

      const alNavegarTeclas = (ev: KeyboardEvent) => {
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(ev.key)) return;
        const items = Array.from(group.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
        if (items.length === 0) return;
        const actual = items.indexOf(document.activeElement as HTMLButtonElement);
        let siguiente = 0;
        if (ev.key === 'Home') siguiente = 0;
        else if (ev.key === 'End') siguiente = items.length - 1;
        else if (actual < 0) siguiente = ev.key === 'ArrowUp' ? items.length - 1 : 0;
        else siguiente = (actual + (ev.key === 'ArrowUp' ? -1 : 1) + items.length) % items.length;
        ev.preventDefault();
        items[siguiente]?.focus({ preventScroll: true });
      };

      group.addEventListener('keydown', alNavegarTeclas, true);
      limpiarFallbackFocusgroup = () => {
        group.removeEventListener('keydown', alNavegarTeclas, true);
      };
    }

    return () => {
      pop.removeEventListener('toggle', alAlternar);
      group.removeEventListener('keydown', alTeclaEnMenu);
      limpiarFallbackFocusgroup?.();
    };
  }, [coleccionesOrdenadas]);

  if (config.colecciones.length <= 1) {
    return (
      <Boton className="w-full sm:w-auto" onClick={() => onCrear(config.colecciones[0]?.codigo)}>
        + Registrar pieza
      </Boton>
    );
  }

  return (
    <div className="relative">
      <button
        id={triggerId}
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={abierto}
        popoverTarget={menuId}
        onPointerDown={() => {
          punteroEnTriggerRef.current = true;
        }}
        onClick={() => {
          if (!punteroEnTriggerRef.current) {
            abrirConTecladoRef.current = true;
          }
          punteroEnTriggerRef.current = false;
        }}
        onKeyDown={(ev) => {
          if (ev.key === 'ArrowDown') {
            ev.preventDefault();
            if (abierto) {
              groupRef.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true });
            } else {
              abrirConTecladoRef.current = true;
              popoverRef.current?.showPopover?.();
            }
          }
        }}
        className="btn-tactil-principal inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold tracking-[0.005em] text-marfil sm:w-auto"
      >
        <span>+ Registrar pieza</span>
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
          className={`opacity-85 transition-transform duration-150 ${abierto ? 'rotate-180' : ''}`}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {/* Inmediatamente después del botón activador para evitar aria-details implícito */}
      <div id={menuId} ref={popoverRef} popover="auto" className="menu-colecciones-popover">
        <p className="px-2.5 pt-1.5 pb-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-tinta-suave/75">
          Elegir colección
        </p>
        <div
          ref={groupRef}
          {...({ focusgroup: 'menu nomemory' } as Record<string, string>)}
          aria-labelledby={triggerId}
          className="space-y-0.5"
        >
          {coleccionesOrdenadas.map((c) => {
            const esActiva = c.codigo === coleccionActiva;
            return (
              <button
                key={c.codigo}
                type="button"
                onClick={() => {
                  popoverRef.current?.hidePopover?.();
                  onCrear(c.codigo);
                }}
                className="flex min-h-10 w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-tinta transition-colors duration-100 hover:bg-herbario-claro/70 hover:text-herbario focus-visible:bg-herbario-claro/70 focus-visible:text-herbario"
              >
                <span className="min-w-0 truncate">{c.nombre}</span>
                <span
                  className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold ${
                    esActiva
                      ? 'bg-herbario text-marfil'
                      : 'bg-archivo text-tinta-suave'
                  }`}
                >
                  {c.codigo}
                </span>
              </button>
            );
          })}
          <div className="mt-1 border-t border-borde/80 pt-1">
            <button
              type="button"
              onClick={() => {
                popoverRef.current?.hidePopover?.();
                onNuevaColeccion();
              }}
              className="flex min-h-10 w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm font-semibold text-herbario transition-colors duration-100 hover:bg-herbario-claro/70"
            >
              <span>+ Crear nueva colección</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ModalNuevaColeccion({
  abierto,
  config,
  onCerrar,
  onCreada,
}: {
  abierto: boolean;
  config: ConfiguracionMuseo;
  onCerrar: () => void;
  onCreada: (coleccion: { nombre: string; codigo: string }) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [nombre, setNombre] = useState('');
  const [codigo, setCodigo] = useState('');
  const [perfil, setPerfil] = useState<Perfil>('biologico');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (abierto && !dialog.open) {
      setNombre('');
      setCodigo('');
      setPerfil('biologico');
      setError(undefined);
      dialog.showModal();
    } else if (!abierto && dialog.open) {
      dialog.close();
    }
  }, [abierto]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const alCerrar = () => onCerrar();
    dialog.addEventListener('close', alCerrar);
    return () => dialog.removeEventListener('close', alCerrar);
  }, [onCerrar]);

  async function guardar(ev: FormEvent) {
    ev.preventDefault();
    setError(undefined);
    const nombreLimpio = nombre.trim();
    const codigoLimpio = codigo.trim().toUpperCase();
    if (!nombreLimpio) {
      setError('Escribe un nombre para la colección.');
      return;
    }
    if (!codigoLimpio || /\s/.test(codigoLimpio)) {
      setError('Escribe unas siglas cortas sin espacios (ej. BOT, MAM, PINT).');
      return;
    }
    if (config.colecciones.some((c) => c.codigo.toUpperCase() === codigoLimpio)) {
      setError(`Ya existe una colección con las siglas «${codigoLimpio}». Elige otras.`);
      return;
    }

    setGuardando(true);
    try {
      await guardarConfiguracionMuseo({
        ...config,
        colecciones: [
          ...config.colecciones,
          {
            nombre: nombreLimpio,
            codigo: codigoLimpio,
            perfilPredeterminado: perfil,
          },
        ],
        modificado: new Date().toISOString(),
      });
      onCreada({ nombre: nombreLimpio, codigo: codigoLimpio });
    } catch (e) {
      if (e instanceof ErrorValidacion) {
        setError(e.errores[0]?.mensaje ?? e.message);
      } else {
        setError(e instanceof Error ? e.message : 'No se pudo guardar la colección.');
      }
    } finally {
      setGuardando(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-label="Crear nueva colección"
      className="modal-terminos"
    >
      <form onSubmit={(ev) => void guardar(ev)} className="flex max-h-[88dvh] flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-borde bg-papel/80 px-5 py-4">
          <div>
            <h2 className="font-serif text-xl font-bold text-tinta">Nueva colección</h2>
            <p className="text-xs text-tinta-suave">
              Agrupa piezas de un mismo tipo para organizar el catálogo y elegirla al registrar.
            </p>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            className="inline-flex min-h-10 cursor-pointer items-center rounded-lg border border-borde bg-marfil px-3 text-xs font-semibold text-tinta-suave hover:text-tinta"
          >
            Cerrar
          </button>
        </header>

        <div className="space-y-4 overflow-y-auto px-5 py-4">
          <div className="grid gap-3.5 sm:grid-cols-[2fr_1fr]">
            <Campo etiqueta="Nombre de la colección" obligatorio>
              {(p) => (
                <input
                  {...p}
                  className={CLASE_ENTRADA}
                  placeholder="Ej. Herbario o Pintura Venezolana"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                />
              )}
            </Campo>
            <Campo etiqueta="Siglas" obligatorio ayuda="Sin espacios.">
              {(p) => (
                <input
                  {...p}
                  className={`${CLASE_ENTRADA} font-mono uppercase`}
                  placeholder="Ej. BOT"
                  value={codigo}
                  autoCapitalize="characters"
                  onChange={(e) => setCodigo(e.target.value)}
                />
              )}
            </Campo>
          </div>

          <Campo etiqueta="Tipo de piezas (perfil predeterminado)">
            {(p) => (
              <select
                {...p}
                className={CLASE_ENTRADA}
                value={perfil}
                onChange={(e) => setPerfil(e.target.value as Perfil)}
              >
                {PERFILES.map((x) => (
                  <option key={x} value={x}>
                    {ETIQUETAS_PERFIL[x]}
                  </option>
                ))}
              </select>
            )}
          </Campo>

          {error && <Aviso tipo="error">{error}</Aviso>}
        </div>

        <footer className="flex flex-wrap items-center justify-end gap-2.5 border-t border-borde bg-papel/75 px-5 py-3.5">
          <Boton variante="secundario" className="min-h-11" onClick={onCerrar}>
            Cancelar
          </Boton>
          <Boton type="submit" className="min-h-11" disabled={guardando}>
            {guardando ? 'Creando…' : 'Crear colección'}
          </Boton>
        </footer>
      </form>
    </dialog>
  );
}

function CargarDemostracion() {
  return (
    <div className="space-y-3">
      <Aviso tipo="info" titulo="¿Quieres probar la herramienta con piezas reales?">
        Carga una muestra rápida (1 pieza real por categoría), los especímenes biológicos y fósiles de Venezuela (GBIF) o las pinturas de la Galería de Arte Nacional (GAN). Más adelante podrás añadirlas o respaldarlas desde «Museo».
      </Aviso>
      <CargarMuestras />
    </div>
  );
}
