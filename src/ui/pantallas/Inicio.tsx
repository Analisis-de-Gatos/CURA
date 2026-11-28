/**
 * Inicio: mesa curatorial de gabinete con resumen en tinta petróleo,
 * creación rápida en bandeja hundida, barra de estado y cuadrícula de fichas
 * elevadas (2 columnas en escritorio, 1 en móvil).
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  ESTADOS_REVISION,
  aptitudDeLicencia,
  nuevoRegistro,
  type ConfiguracionMuseo,
  type EstadoRevision,
  type Registro,
} from '../../schema/index.ts';
import { contarPorEstado, guardarRegistro, listarRegistros, obtenerMiniatura } from '../../db/database.ts';
import {
  Aviso,
  Boton,
  CLASE_ENTRADA,
  Campo,
  EtiquetaEstado,
  SelloPerfil,
} from '../componentes/basicos.tsx';
import { CargarMuestras } from '../componentes/Muestras.tsx';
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

export function Inicio({ config }: { config: ConfiguracionMuseo }) {
  const [filtro, setFiltro] = useState<EstadoRevision | 'todas'>('todas');
  const yaAnimoLista = useRef(false);
  const conteo = useLiveQuery(contarPorEstado, []);
  const todosRegistros = useLiveQuery(() => listarRegistros(), []);
  const registros = useLiveQuery(() => listarRegistros(filtro === 'todas' ? undefined : { estado: filtro }), [filtro]);

  const total = conteo ? Object.values(conteo).reduce((a, b) => a + b, 0) : 0;
  const aprobadas = conteo?.aprobado ?? 0;
  const naturales = todosRegistros?.filter((r) => r.perfil !== 'cultural').length ?? 0;
  const culturales = todosRegistros?.filter((r) => r.perfil === 'cultural').length ?? 0;

  useEffect(() => {
    if (registros && registros.length > 0) {
      yaAnimoLista.current = true;
    }
  }, [registros]);

  const animarEntrada = !yaAnimoLista.current && filtro === 'todas';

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

      {conteo && total > 0 && (
        <nav
          aria-label="Filtrar por estado"
          className="bandeja-gabinete flex gap-1 overflow-x-auto rounded-xl p-1.5 [scrollbar-width:none]"
        >
          <ChipFiltro activo={filtro === 'todas'} onClick={() => setFiltro('todas')}>
            Todas <span className="ml-1 tabular-nums opacity-70">{total}</span>
          </ChipFiltro>
          {ESTADOS_REVISION.map((e) => (
            <ChipFiltro key={e} activo={filtro === e} onClick={() => setFiltro(e)}>
              {ETIQUETAS_ESTADO[e]} <span className="ml-1 tabular-nums opacity-70">{conteo[e]}</span>
            </ChipFiltro>
          ))}
        </nav>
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

      {registros && registros.length === 0 && filtro !== 'todas' && (
        <div className="bandeja-gabinete rounded-xl py-12 text-center">
          <p className="font-serif text-lg text-tinta">Sin piezas en «{ETIQUETAS_ESTADO[filtro]}»</p>
          <p className="mt-1 text-sm text-tinta-suave">Selecciona otro estado arriba para ver el resto del catálogo.</p>
        </div>
      )}

      {conteo && total === 0 && <CargarDemostracion />}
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
