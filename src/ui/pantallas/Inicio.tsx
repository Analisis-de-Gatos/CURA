/**
 * Inicio: tablero por estado de revisión, lista de piezas, crear una pieza
 * nueva y cargar datos de demostración.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { ESTADOS_REVISION, nuevoRegistro, type ConfiguracionMuseo, type EstadoRevision } from '../../schema/index.ts';
import { contarPorEstado, guardarRegistro, listarRegistros, obtenerMiniatura, precargarRegistrosJson } from '../../db/database.ts';
import { Aviso, Boton, CLASE_ENTRADA, Campo, Encabezado, EtiquetaEstado, Tarjeta } from '../componentes/basicos.tsx';
import { registrosDeEjemplo } from '../datos-demo.ts';
import { navegar } from '../navegacion.ts';
import { ETIQUETAS_ESTADO, ICONO_PERFIL, fechaRelativa, subtituloRegistro, tituloRegistro } from '../utilidades.ts';

export function Inicio({ config }: { config: ConfiguracionMuseo }) {
  const [filtro, setFiltro] = useState<EstadoRevision | 'todas'>('todas');
  const conteo = useLiveQuery(contarPorEstado, []);
  const registros = useLiveQuery(() => listarRegistros(filtro === 'todas' ? undefined : { estado: filtro }), [filtro]);
  const total = conteo ? Object.values(conteo).reduce((a, b) => a + b, 0) : 0;

  return (
    <div className="space-y-6">
      <Encabezado titulo="Piezas">
        {total === 0 ? 'Todavía no hay piezas registradas.' : `${total} ${total === 1 ? 'pieza registrada' : 'piezas registradas'}.`}
      </Encabezado>

      <NuevaPieza config={config} />

      {conteo && total > 0 && (
        <nav aria-label="Filtrar por estado" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
          <ChipFiltro activo={filtro === 'todas'} onClick={() => setFiltro('todas')}>Todas ({total})</ChipFiltro>
          {ESTADOS_REVISION.map((e) => (
            <ChipFiltro key={e} activo={filtro === e} onClick={() => setFiltro(e)}>
              {ETIQUETAS_ESTADO[e]} ({conteo[e]})
            </ChipFiltro>
          ))}
        </nav>
      )}

      {registros && registros.length > 0 && (
        <ul className="space-y-3">
          {registros.map((r) => (
            <li key={r.id}>
              <a
                href={`#/pieza/${encodeURIComponent(r.id)}`}
                className="flex items-center gap-4 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-tinta/10 transition hover:ring-turquesa"
              >
                <Miniatura archivoId={r.archivos.find((a) => a.rol === 'especimen')?.id} icono={ICONO_PERFIL[r.perfil]} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{tituloRegistro(r)}</p>
                  <p className="truncate text-sm text-tinta/70">
                    {r.numeroCatalogo ?? 'Sin número'} · {subtituloRegistro(r)}
                  </p>
                  <p className="text-xs text-tinta/50">Modificada {fechaRelativa(r.modificado)}</p>
                </div>
                <EtiquetaEstado estado={r.revision.estado} />
              </a>
            </li>
          ))}
        </ul>
      )}

      {registros && registros.length === 0 && filtro !== 'todas' && (
        <p className="text-center text-tinta/60">No hay piezas en «{ETIQUETAS_ESTADO[filtro]}».</p>
      )}

      {conteo && total === 0 && <CargarDemostracion />}
    </div>
  );
}

function ChipFiltro({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      onClick={onClick}
      className={`min-h-10 shrink-0 rounded-full px-4 text-sm font-semibold ring-1 ${activo ? 'bg-tinta text-crema ring-tinta' : 'bg-white ring-tinta/20'}`}
    >
      {children}
    </button>
  );
}

/** Miniatura de la foto principal, o el icono del tipo de pieza si aún no tiene foto. */
function Miniatura({ archivoId, icono }: { archivoId?: string; icono: string }) {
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
    <img src={url} alt="" className="size-16 shrink-0 rounded-xl object-cover" />
  ) : (
    <div aria-hidden className="grid size-16 shrink-0 place-items-center rounded-xl bg-crema text-3xl">{icono}</div>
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
    <Tarjeta className="space-y-4">
      {config.colecciones.length > 1 && (
        <Campo etiqueta="Colección">
          {(p) => (
            <select {...p} className={CLASE_ENTRADA} value={coleccion} onChange={(e) => setColeccion(e.target.value)}>
              {config.colecciones.map((c) => (
                <option key={c.codigo} value={c.codigo}>{c.nombre}</option>
              ))}
            </select>
          )}
        </Campo>
      )}
      <Boton className="w-full text-lg" onClick={() => void crear()}>
        ＋ Nueva pieza
      </Boton>
      {config.colecciones.length === 0 && (
        <p className="text-sm text-tinta/70">
          Aún no hay colecciones configuradas: la pieza se creará como espécimen biológico.{' '}
          <a className="font-semibold text-turquesa underline" href="#/configuracion">Añadir una colección</a>
        </p>
      )}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </Tarjeta>
  );
}

function CargarDemostracion() {
  const [estado, setEstado] = useState<string>();
  async function cargar() {
    const r = await precargarRegistrosJson(registrosDeEjemplo());
    setEstado(
      `Se cargaron ${r.importados} piezas de ejemplo` + (r.rechazados.length ? ` (${r.rechazados.length} no válidas se omitieron).` : '.'),
    );
  }
  return (
    <Aviso tipo="info" titulo="¿Quieres ver cómo funciona?">
      <p>Carga unas piezas ficticias de ejemplo: un rabipelado, un oso frontino, un fósil, un cuarzo y un microscopio.</p>
      <Boton variante="secundario" className="mt-3" onClick={() => void cargar()}>
        Cargar piezas de ejemplo
      </Boton>
      {estado && <p className="mt-2 font-semibold">{estado}</p>}
    </Aviso>
  );
}
