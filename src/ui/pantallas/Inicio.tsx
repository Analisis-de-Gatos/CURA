/**
 * Inicio: mesa curatorial de gabinete con resumen en tinta petróleo,
 * creación rápida en bandeja hundida, barra de estado y cuadrícula de fichas
 * elevadas (2 columnas en escritorio, 1 en móvil).
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useDeferredValue, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  ESTADOS_REVISION,
  ETIQUETAS_PERFIL,
  PERFILES,
  aptitudDeLicencia,
  nuevoRegistro,
  type ConfiguracionMuseo,
  type EstadoRevision,
  type Registro,
} from '../../schema/index.ts';
import { guardarRegistro, listarRegistros, obtenerMiniatura } from '../../db/database.ts';
import {
  Aviso,
  Boton,
  CLASE_ENTRADA,
  Campo,
  EtiquetaEstado,
  SelloPerfil,
} from '../componentes/basicos.tsx';
import { CargarMuestras } from '../componentes/Muestras.tsx';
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
  ETIQUETAS_ESTADO,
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
  const buscadorRef = useRef<HTMLInputElement>(null);
  const yaAnimoLista = useRef(false);

  const todosRegistros = useLiveQuery(() => listarRegistros(), []);
  const consultaDiferida = useDeferredValue(criterios.consulta);

  const criteriosEfectivos = useMemo<CriteriosCatalogo>(
    () => ({ ...criterios, consulta: consultaDiferida }),
    [criterios, consultaDiferida],
  );

  useEffect(() => {
    try {
      sessionStorage.setItem(CLAVE_FILTROS_SESION, JSON.stringify(criterios));
    } catch {
      // Ignorar si sessionStorage no está disponible.
    }
  }, [criterios]);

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
  const aprobadas = useMemo(
    () => todosRegistros?.filter((r) => r.revision.estado === 'aprobado').length ?? 0,
    [todosRegistros],
  );
  const naturales = useMemo(
    () => todosRegistros?.filter((r) => r.perfil !== 'cultural').length ?? 0,
    [todosRegistros],
  );
  const culturales = useMemo(
    () => todosRegistros?.filter((r) => r.perfil === 'cultural').length ?? 0,
    [todosRegistros],
  );

  const coleccionesDisponibles = useMemo(
    () => opcionesColeccion(todosRegistros ?? [], config),
    [todosRegistros, config],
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

  const secundariosActivos = contarFiltrosSecundarios(criterios);
  const hayFiltros = tieneFiltrosActivos(criterios);

  const actualizar = <K extends keyof CriteriosCatalogo>(clave: K, valor: CriteriosCatalogo[K]) =>
    setCriterios((prev) => ({ ...prev, [clave]: valor }));

  const limpiarTodo = () => {
    setCriterios(CRITERIOS_INICIALES);
    buscadorRef.current?.focus();
  };

  useEffect(() => {
    if (registros && registros.length > 0) {
      yaAnimoLista.current = true;
    }
  }, [registros]);

  const animarEntrada = !yaAnimoLista.current && !hayFiltros;

  return (
    <div className="space-y-6">
      {/* Banda curatorial de gabinete: contraste profundo petróleo + luz tonal */}
      <section className="banda-petroleo rounded-2xl p-5 text-papel sm:p-7">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div className="min-w-0 flex-1 space-y-2">
            <h1 className="text-3xl font-bold tracking-[-0.025em] text-papel sm:text-[36px] sm:leading-[1.1]">
              Catálogo de piezas
            </h1>
            <p className="max-w-xl text-[15px] leading-relaxed text-papel/75">
              {total === 0
                ? 'Aún no hay piezas en este dispositivo. Registra la primera o carga una muestra real para probar el flujo.'
                : `${config.institucion.nombre} · registros guardados localmente listos para revisión y datos abiertos.`}
            </p>
          </div>

          {total > 0 && (
            <div className="grid shrink-0 grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-2.5">
              <div className="rounded-xl border border-papel/14 bg-papel/8 px-3 py-2.5 sm:px-3.5">
                <p className="font-mono text-xl font-semibold leading-none tabular-nums text-papel sm:text-2xl">{total}</p>
                <p className="mt-1 text-[11px] font-medium text-papel/70">En gabinete</p>
              </div>
              <div className="rounded-xl border border-herbario-borde/30 bg-herbario/30 px-3 py-2.5 sm:px-3.5">
                <p className="font-mono text-xl font-semibold leading-none tabular-nums text-herbario-claro sm:text-2xl">
                  {aprobadas}
                </p>
                <p className="mt-1 text-[11px] font-medium text-herbario-claro/85">Aprobadas</p>
              </div>
              <div className="col-span-2 rounded-xl border border-papel/14 bg-papel/8 px-3 py-2.5 sm:col-span-1 sm:px-3.5">
                <p className="whitespace-nowrap font-mono text-sm font-semibold leading-6 tabular-nums text-papel">
                  {naturales} nat · {culturales} art
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-papel/70">Colecciones</p>
              </div>
            </div>
          )}
        </div>

        {aprobadas > 0 && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-papel/12 pt-4">
            <p className="text-xs text-papel/75">
              Hay <strong className="font-semibold text-papel tabular-nums">{aprobadas}</strong>{' '}
              {aprobadas === 1 ? 'pieza lista' : 'piezas listas'} para empaquetar en Wikimedia Commons, Wikidata y GBIF.
            </p>
            <a
              href="#/exportar"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-papel/20 bg-papel/12 px-3.5 text-xs font-semibold text-papel transition-[background-color,transform] duration-150 hover:bg-papel/20 active:scale-[0.97]"
            >
              <span>Ir a exportar ZIP</span>
              <span aria-hidden>→</span>
            </a>
          </div>
        )}
      </section>

      <NuevaPieza config={config} />

      {total > 0 && (
        <section aria-label="Buscar y filtrar catálogo" className="space-y-3">
          {/* Barra principal: búsqueda instantánea, orden y botón de filtros */}
          <div className="ficha-gabinete space-y-3 rounded-xl p-3.5 sm:p-4">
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
                  className={`${CLASE_ENTRADA} sm:w-52`}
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
                      value={criterios.coleccion}
                      onChange={(e) => actualizar('coleccion', e.target.value)}
                    >
                      <option value="todas">Todas las colecciones</option>
                      {coleccionesDisponibles.map((c) => (
                        <option key={c.valor} value={c.valor}>
                          {c.texto}
                        </option>
                      ))}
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
          </div>

          {/* Barra de estado editorial con conteo sincronizado a la búsqueda */}
          <nav
            aria-label="Filtrar por estado"
            className="bandeja-gabinete flex gap-1 overflow-x-auto rounded-xl p-1.5 [scrollbar-width:none]"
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

          {/* Resumen discreto cuando hay búsqueda o filtros activos */}
          {hayFiltros && registros && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-tinta-suave">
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
        <ul className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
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
    </div>
  );
}

function TarjetaPieza({ registro: r }: { registro: Registro }) {
  const fotoPrincipal = r.archivos.find((a) => a.rol === 'especimen')?.id ?? r.archivos[0]?.id;
  const totalFotos = r.archivos.length;
  const aptas = r.archivos.filter((a) => a.licencia && aptitudDeLicencia(a.licencia.id).commons).length;
  const cientifico = esNombreCientifico(r);

  return (
    <a
      href={`#/pieza/${encodeURIComponent(r.id)}`}
      className="ficha-gabinete ficha-interactiva group flex h-full flex-col justify-between gap-3.5 rounded-xl p-4"
    >
      <div className="flex items-start gap-3.5">
        <Miniatura archivoId={fotoPrincipal} perfil={r.perfil} />
        <div className="min-w-0 flex-1 space-y-1">
          <p
            className={`line-clamp-2 text-[20px] font-bold leading-snug tracking-[-0.02em] text-[#0E242C] transition-colors duration-150 group-hover:text-herbario ${
              cientifico ? 'italic' : ''
            }`}
          >
            {tituloRegistro(r)}
          </p>
          <p className="truncate font-mono text-xs font-medium text-tinta-suave">
            {r.numeroCatalogo ?? 'Sin n.° catálogo'}
          </p>
          <p className="truncate text-[13px] text-tinta-suave/90">{subtituloRegistro(r)}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-borde/75 pt-3">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-tinta-suave">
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

        <div className="flex items-center gap-2">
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
      </div>
    </a>
  );
}

function ChipFiltro({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      onClick={onClick}
      className={`min-h-10 shrink-0 cursor-pointer rounded-lg px-3.5 font-mono text-xs font-medium transition-[background-color,color,box-shadow,transform] duration-150 active:scale-[0.97] ${
        activo
          ? 'bg-marfil text-tinta shadow-[0_1px_3px_rgba(20,45,53,0.12)] ring-1 ring-borde-fuerte/45'
          : 'text-tinta-suave hover:bg-marfil/55 hover:text-tinta'
      }`}
    >
      {children}
    </button>
  );
}

/** Miniatura de la foto principal con marco y zoom suave, o sello curatorial si aún no tiene foto. */
function Miniatura({ archivoId, perfil }: { archivoId?: string; perfil: Registro['perfil'] }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    let vigente = true;
    let creada: string | undefined;
    if (archivoId) {
      void obtenerMiniatura(archivoId).then((blob) => {
        if (blob && vigente) {
          creada = URL.createObjectURL(blob);
          setUrl(creada);
        }
      });
    }
    return () => {
      vigente = false;
      if (creada) URL.revokeObjectURL(creada);
    };
  }, [archivoId]);

  return url ? (
    <span className="miniatura-marco block size-14 shrink-0 overflow-hidden rounded-xl border border-borde bg-archivo shadow-[inset_0_1px_2px_rgba(20,45,53,0.06)]">
      <img src={url} alt="" className="size-full object-cover" />
    </span>
  ) : (
    <SelloPerfil perfil={perfil} tamano="lg" />
  );
}

function NuevaPieza({ config }: { config: ConfiguracionMuseo }) {
  const [coleccion, setColeccion] = useState(config.colecciones[0]?.codigo ?? '');
  const [error, setError] = useState<string>();

  async function crear() {
    setError(undefined);
    try {
      const registro = nuevoRegistro(config, coleccion ? { coleccion } : { perfil: 'biologico' });
      const id = await guardarRegistro(registro);
      navegar({ pantalla: 'pieza', id, paso: 'fotos' });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo crear la pieza.');
    }
  }

  return (
    <section className="ficha-gabinete space-y-4 rounded-xl p-4 sm:p-5">
      <div className="flex flex-col gap-3.5 sm:flex-row sm:items-end">
        {config.colecciones.length > 1 ? (
          <div className="min-w-0 flex-1">
            <Campo etiqueta="Colección para la nueva pieza">
              {(p) => (
                <select {...p} className={CLASE_ENTRADA} value={coleccion} onChange={(e) => setColeccion(e.target.value)}>
                  {config.colecciones.map((c) => (
                    <option key={c.codigo} value={c.codigo}>
                      {c.nombre} ({c.codigo})
                    </option>
                  ))}
                </select>
              )}
            </Campo>
          </div>
        ) : (
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-tinta">Nueva ficha en gabinete</p>
            <p className="mt-0.5 text-sm text-tinta-suave">
              {config.colecciones[0]
                ? `Se abrirá en «${config.colecciones[0].nombre}» lista para fotografiar.`
                : 'Captura un espécimen natural o pieza cultural y su ficha en papel.'}
            </p>
          </div>
        )}
        <Boton className="w-full shrink-0 sm:w-auto" onClick={() => void crear()}>
          + Registrar nueva pieza
        </Boton>
      </div>

      {config.colecciones.length === 0 && (
        <p className="text-sm text-tinta-suave">
          Aún no hay colecciones configuradas: se usará el perfil predeterminado.{' '}
          <a className="font-semibold text-herbario underline underline-offset-4 hover:text-tinta" href="#/configuracion">
            Configurar colecciones del museo
          </a>
        </p>
      )}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </section>
  );
}

function CargarDemostracion() {
  return (
    <div className="space-y-3">
      <Aviso tipo="info" titulo="¿Quieres probar la herramienta con piezas reales?">
        Carga una muestra de especímenes biológicos de Venezuela (GBIF), pinturas de la Galería de Arte Nacional (GAN) o piezas ficticias guiadas. Más adelante podrás añadirlas o respaldarlas desde «Museo».
      </Aviso>
      <CargarMuestras />
    </div>
  );
}
