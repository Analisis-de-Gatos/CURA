/**
 * Pantalla de una pieza en cinco pasos curatoriales:
 *   01 Fotos · 02 Ficha · 03 Datos · 04 Derechos · 05 Revisar
 * Con encabezado de expediente en petróleo, riel conectado con progreso real,
 * transición direccional entre pasos y sello animado al aprobar.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import {
  ETIQUETAS_ROL_ARCHIVO,
  LICENCIAS,
  PERFILES_INFO,
  aptitudDeLicencia,
  evaluarPublicacion,
  puedeTransicionar,
  requisitosIncumplidos,
  transicionar,
  validarParaExportar,
  type ConfiguracionMuseo,
  type EstadoRevision,
  type Registro,
} from '../../schema/index.ts';
import { eliminarRegistro, guardarRegistro, obtenerRegistro } from '../../db/database.ts';
import { Aviso, Boton, CLASE_ENTRADA, Campo, EtiquetaEstado, MiniaturaPieza, Tarjeta } from '../componentes/basicos.tsx';
import { IndicadorGuardado, ProveedorEdicion } from '../editor/edicion.tsx';
import { PasoDatos } from '../editor/PasoDatos.tsx';
import { PasoDerechos } from '../editor/PasoDerechos.tsx';
import { PasoFicha } from '../editor/PasoFicha.tsx';
import { PasoFotos } from '../editor/PasoFotos.tsx';
import { PASOS_PIEZA, navegar, rutaAHash, type PasoPieza } from '../navegacion.ts';
import { ETIQUETAS_ESTADO, esNombreCientifico, humanizarErrorCampo, subtituloRegistro, tituloRegistro } from '../utilidades.ts';

const NOMBRE_DESTINO = { gbif: 'GBIF', wikidata: 'Wikidata', commons: 'Wikimedia Commons' } as const;

const NOMBRE_PASO: Record<PasoPieza, string> = {
  fotos: 'Fotos',
  ficha: 'Ficha',
  datos: 'Datos',
  derechos: 'Derechos',
  revisar: 'Revisar',
};

function pasosCompletos(r: Registro): Record<PasoPieza, boolean> {
  const faltan = requisitosIncumplidos(r, PERFILES_INFO[r.perfil].requisitos);
  return {
    fotos: r.archivos.length > 0,
    ficha: Boolean(r.numeroCatalogo && r.procedencia),
    datos: faltan.length === 0,
    derechos: r.archivos.length > 0 && r.archivos.every((a) => a.licencia),
    revisar: r.revision.estado === 'aprobado' || r.revision.estado === 'exportado',
  };
}

export function Pieza({ id, paso, config }: { id: string; paso: PasoPieza; config: ConfiguracionMuseo }) {
  const registro = useLiveQuery(() => obtenerRegistro(id), [id], null);
  const indice = PASOS_PIEZA.indexOf(paso);
  const indicePrevio = useRef(indice);
  const [direccion, setDireccion] = useState<'adelante' | 'atras' | 'neutra'>('neutra');
  const [recienAprobada, setRecienAprobada] = useState(false);

  useEffect(() => {
    if (indice > indicePrevio.current) setDireccion('adelante');
    else if (indice < indicePrevio.current) setDireccion('atras');
    else setDireccion('neutra');
    indicePrevio.current = indice;
  }, [indice]);

  if (registro === null) {
    return (
      <p className="py-10 text-center font-mono text-xs uppercase tracking-[0.12em] text-tinta-suave">
        Cargando ficha…
      </p>
    );
  }
  if (!registro) {
    return (
      <Aviso tipo="error" titulo="No se encontró la pieza">
        <a href="#/inicio" className="font-semibold text-herbario underline underline-offset-4">
          Volver al catálogo de piezas
        </a>
      </Aviso>
    );
  }

  const completos = pasosCompletos(registro);
  const completadosCount = PASOS_PIEZA.filter((p) => completos[p]).length;
  const ir = (p: PasoPieza) => navegar({ pantalla: 'pieza', id, paso: p });
  const cientifico = esNombreCientifico(registro);
  const claseAnimacionPaso =
    direccion === 'adelante'
      ? 'animar-paso-adelante'
      : direccion === 'atras'
        ? 'animar-paso-atras'
        : 'animar-paso';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <a
          href="#/inicio"
          className="pastilla-volver inline-flex min-h-10 items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-tinta hover:text-herbario"
        >
          <span aria-hidden className="flecha-volver font-mono text-sm leading-none text-herbario transition-transform duration-150">
            ←
          </span>
          <span className="font-mono uppercase tracking-[0.07em]">Volver al catálogo</span>
        </a>
        <span className="rounded-full border border-borde bg-marfil/85 px-3 py-1 font-mono text-xs font-medium tabular-nums text-tinta-suave shadow-[0_1px_2px_rgba(20,45,53,0.05)]">
          {completadosCount}/5 pasos completos
        </span>
      </div>

      {/* Encabezado de expediente en tinta petróleo */}
      <header className="banda-petroleo flex flex-col justify-between gap-4 rounded-2xl p-5 text-papel sm:flex-row sm:items-center sm:p-6">
        <div className="flex items-center gap-4">
          <MiniaturaPieza
            archivoId={registro.archivos.find((a) => a.rol === 'especimen')?.id ?? registro.archivos[0]?.id}
            perfil={registro.perfil}
            tamano="lg"
            conSigla
          />
          <div className="min-w-0 space-y-1">
            <p className="font-mono text-[11.5px] font-medium text-papel/70">
              {registro.numeroCatalogo ?? 'Sin número de catálogo'} · {subtituloRegistro(registro)}
            </p>
            <h1
              className={`text-2xl font-bold leading-tight tracking-[-0.02em] text-papel sm:text-3xl ${
                cientifico ? 'italic' : ''
              }`}
            >
              {tituloRegistro(registro)}
            </h1>
          </div>
        </div>
        <div className="self-start sm:self-center">
          <EtiquetaEstado estado={registro.revision.estado} animado={recienAprobada} />
        </div>
      </header>

      {/* Riel conectado de 5 pasos curatoriales */}
      <nav aria-label="Pasos" className="bandeja-gabinete overflow-x-auto rounded-xl p-1.5 [scrollbar-width:none]">
        <ol className="grid min-w-max grid-cols-5 gap-1.5 sm:min-w-0">
          {PASOS_PIEZA.map((p, k) => {
            const esActual = p === paso;
            const hecho = completos[p];
            return (
              <li key={p}>
                <a
                  href={rutaAHash({ pantalla: 'pieza', id, paso: p })}
                  aria-current={esActual ? 'step' : undefined}
                  className={`flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 text-sm font-semibold transition-[background-color,color,box-shadow,transform] duration-150 active:scale-[0.97] ${
                    esActual
                      ? 'bg-tinta text-papel shadow-[0_2px_6px_rgba(20,45,53,0.22)]'
                      : hecho
                        ? 'bg-marfil text-tinta shadow-[0_1px_2px_rgba(20,45,53,0.06)] ring-1 ring-herbario-borde hover:ring-herbario'
                        : 'text-tinta-suave hover:bg-marfil/65 hover:text-tinta'
                  }`}
                >
                  <span
                    aria-hidden
                    className={`inline-grid size-5 shrink-0 place-items-center rounded font-mono text-[10.5px] font-semibold tabular-nums ${
                      esActual
                        ? 'bg-ambar text-tinta'
                        : hecho
                          ? 'bg-herbario-claro text-herbario'
                          : 'bg-borde/70 text-tinta-suave'
                    }`}
                  >
                    {hecho ? '✓' : k + 1}
                  </span>
                  <span>{NOMBRE_PASO[p]}</span>
                  {hecho && <span className="sr-only">(completo)</span>}
                </a>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Contenido del paso activo con dirección acorde al avance */}
      <div key={`${id}-${paso}`} className={claseAnimacionPaso}>
        {paso === 'revisar' ? (
          <DetallePieza registro={registro} onAprobar={() => setRecienAprobada(true)} />
        ) : (
          <ProveedorEdicion key={`${id}-${paso}`} id={id} config={config}>
            {(e) => (
              <div className="space-y-5">
                {(registro.revision.estado === 'aprobado' || registro.revision.estado === 'exportado') && (
                  <Aviso tipo="alerta" titulo="Esta pieza ya fue aprobada">
                    Si modificas algún dato, vuelve a enviarla a revisión desde el paso «Revisar».
                  </Aviso>
                )}
                <IndicadorGuardado estado={e.estado} />
                {paso === 'fotos' && <PasoFotos />}
                {paso === 'ficha' && <PasoFicha />}
                {paso === 'datos' && <PasoDatos />}
                {paso === 'derechos' && <PasoDerechos />}
              </div>
            )}
          </ProveedorEdicion>
        )}
      </div>

      {/* Navegación entre pasos */}
      <div className="flex items-center justify-between gap-3 border-t border-borde pt-5">
        {indice > 0 ? (
          <Boton variante="secundario" onClick={() => ir(PASOS_PIEZA[indice - 1]!)}>
            ← {NOMBRE_PASO[PASOS_PIEZA[indice - 1]!]}
          </Boton>
        ) : (
          <span />
        )}
        {indice < PASOS_PIEZA.length - 1 && (
          <Boton onClick={() => ir(PASOS_PIEZA[indice + 1]!)}>
            Siguiente: {NOMBRE_PASO[PASOS_PIEZA[indice + 1]!]} →
          </Boton>
        )}
      </div>

      {paso === 'revisar' && <ZonaPeligro registro={registro} />}
    </div>
  );
}

function DetallePieza({ registro: r, onAprobar }: { registro: Registro; onAprobar: () => void }) {
  const validacion = validarParaExportar(r);
  const publicacion = evaluarPublicacion(r);

  return (
    <div className="space-y-5">
      <Tarjeta className="space-y-4">
        <h2 className="border-b border-borde pb-2.5 font-serif text-xl font-medium text-tinta">
          ¿Está lista para publicar?
        </h2>

        {validacion.ok ? (
          <Aviso tipo="exito" titulo="Cumple todos los requisitos obligatorios para exportarse." />
        ) : (
          <div className="space-y-2.5">
            <p className="text-sm text-tinta-suave">Completa los siguientes puntos antes de aprobar:</p>
            <ul className="space-y-2">
              {validacion.errores.map((e, i) => (
                <li
                  key={i}
                  className="break-words rounded-lg border border-terracota-borde bg-terracota-claro/75 px-3.5 py-2.5 text-sm [overflow-wrap:anywhere]"
                >
                  <span className="font-semibold text-tinta">{e.campo}:</span>{' '}
                  <span className="text-tinta-suave">{humanizarErrorCampo(e.mensaje)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {validacion.advertencias.length > 0 && (
          <details className="acordeon-gabinete group rounded-lg border border-borde bg-papel/75">
            <summary className="flex min-h-11 cursor-pointer items-center gap-2 px-3.5 py-2 text-sm font-semibold text-tinta">
              <span aria-hidden className="font-mono text-xs text-herbario transition-transform duration-200 group-open:rotate-90">
                ›
              </span>
              <span>Recomendaciones opcionales ({validacion.advertencias.length})</span>
            </summary>
            <ul className="space-y-1.5 border-t border-borde px-4 py-3 text-sm text-tinta-suave">
              {validacion.advertencias.map((a, i) => (
                <li key={i} className="flex gap-2">
                  <span aria-hidden className="font-mono opacity-60">
                    —
                  </span>
                  <span>{a.replace(/^Recomendado: /, '')}</span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </Tarjeta>

      <Tarjeta className="space-y-4">
        <h2 className="border-b border-borde pb-2.5 font-serif text-xl font-medium text-tinta">
          ¿Adónde puede ir esta pieza?
        </h2>

        <ul className="grid gap-3 sm:grid-cols-3">
          {(Object.keys(NOMBRE_DESTINO) as (keyof typeof NOMBRE_DESTINO)[]).map((d) => {
            const dec = publicacion.destinos[d];
            return (
              <li
                key={d}
                className={`rounded-xl border p-3.5 ${
                  dec.apto
                    ? 'border-herbario-borde bg-herbario-claro/50'
                    : 'border-borde bg-papel/80'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-tinta">{NOMBRE_DESTINO[d]}</p>
                  <span
                    className={`rounded-full border px-2 py-0.5 font-mono text-[10.5px] font-semibold ${
                      dec.apto
                        ? 'border-herbario-borde bg-marfil text-herbario'
                        : 'border-terracota-borde bg-terracota-claro text-terracota'
                    }`}
                  >
                    {dec.apto ? 'Apto' : 'No apto'}
                  </span>
                </div>
                {!dec.apto && (
                  <ul className="mt-2 space-y-1 text-xs leading-relaxed text-tinta-suave">
                    {[...new Set(dec.motivos)].map((m, i) => (
                      <li key={i}>— {m}</li>
                    ))}
                  </ul>
                )}
                {dec.notas.map((n, i) => (
                  <p key={i} className="mt-2 text-xs leading-relaxed text-exportar">
                    Nota: {n}
                  </p>
                ))}
              </li>
            );
          })}
        </ul>
      </Tarjeta>

      <Tarjeta className="space-y-4">
        <h2 className="border-b border-borde pb-2.5 font-serif text-xl font-medium text-tinta">
          Fotos y escaneos ({r.archivos.length})
        </h2>

        {r.archivos.length === 0 ? (
          <p className="text-sm text-tinta-suave">Todavía no hay imágenes adjuntas a esta pieza.</p>
        ) : (
          <ul className="divide-y divide-borde overflow-hidden rounded-xl border border-borde bg-papel/60">
            {r.archivos.map((a) => {
              const apta = a.licencia ? aptitudDeLicencia(a.licencia.id).commons : undefined;
              return (
                <li key={a.id} className="flex flex-col justify-between gap-3 p-3.5 text-sm sm:flex-row sm:items-center">
                  <div className="flex min-w-0 items-center gap-3">
                    <MiniaturaPieza archivoId={a.id} perfil={r.perfil} tamano="sm" />
                    <div className="min-w-0">
                      <p className="font-semibold text-tinta">
                        {ETIQUETAS_ROL_ARCHIVO[a.rol]}{' '}
                        <span className="font-mono text-xs font-normal text-tinta-suave">· {a.nombreOriginal}</span>
                      </p>
                      {a.licencia?.atribucion && <p className="mt-0.5 text-xs text-tinta-suave">{a.licencia.atribucion}</p>}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 self-start rounded-full border px-2.5 py-1 font-mono text-[11px] font-semibold sm:self-center ${
                      !a.licencia
                        ? 'border-ambar-borde bg-ambar-claro text-ambar-tinta'
                        : apta
                          ? 'border-herbario-borde bg-herbario-claro text-herbario'
                          : 'border-terracota-borde bg-terracota-claro text-terracota'
                    }`}
                  >
                    {a.licencia
                      ? `${LICENCIAS[a.licencia.id].nombre} · ${apta ? 'Entra al ZIP' : 'Excluido'}`
                      : 'Sin confirmar'}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Tarjeta>

      <Revision registro={r} listaParaAprobar={validacion.ok} onAprobar={onAprobar} />

      <Historial registro={r} />
    </div>
  );
}

function Revision({
  registro: r,
  listaParaAprobar,
  onAprobar,
}: {
  registro: Registro;
  listaParaAprobar: boolean;
  onAprobar: () => void;
}) {
  const [persona, setPersona] = useState(() => localStorage.getItem('persona') ?? '');
  const [comentario, setComentario] = useState('');
  const [error, setError] = useState<string>();
  const estado = r.revision.estado;

  async function cambiar(hacia: EstadoRevision) {
    setError(undefined);
    if (!persona.trim()) {
      setError('Escribe tu nombre: queda registrado en el historial curatorial.');
      return;
    }
    if (hacia === 'aprobado' && !listaParaAprobar) {
      setError('No se puede aprobar: a la pieza le faltan datos obligatorios (revisa la lista arriba).');
      return;
    }
    try {
      localStorage.setItem('persona', persona.trim());
      const revision = transicionar(r.revision, hacia, persona.trim(), comentario);
      await guardarRegistro({ ...r, revision });
      if (hacia === 'aprobado') onAprobar();
      setComentario('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cambiar el estado.');
    }
  }

  const acciones: { hacia: EstadoRevision; texto: string; variante: 'principal' | 'secundario' | 'peligro' }[] = [
    { hacia: 'en_revision', texto: 'Enviar a revisión', variante: 'principal' },
    { hacia: 'aprobado', texto: 'Aprobar para exportar', variante: 'principal' },
    { hacia: 'devuelto', texto: 'Devolver con comentario', variante: 'peligro' },
    { hacia: 'borrador', texto: 'Volver a borrador', variante: 'secundario' },
  ];
  const posibles = acciones.filter((a) => puedeTransicionar(estado, a.hacia));
  if (posibles.length === 0) return null;

  return (
    <Tarjeta className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borde pb-2.5">
        <h2 className="font-serif text-xl font-medium text-tinta">Revisión y aprobación</h2>
        <EtiquetaEstado estado={estado} />
      </div>

      <Campo etiqueta="Tu nombre">
        {(p) => <input {...p} className={CLASE_ENTRADA} placeholder="Ej. María Gómez" value={persona} onChange={(e) => setPersona(e.target.value)} />}
      </Campo>
      <Campo etiqueta="Comentario" ayuda="Obligatorio si devuelves la pieza: indica con claridad qué debe corregirse.">
        {(p) => <textarea {...p} rows={3} className={CLASE_ENTRADA} value={comentario} onChange={(e) => setComentario(e.target.value)} />}
      </Campo>
      <div className="flex flex-wrap gap-3">
        {posibles.map((a) => (
          <Boton key={a.hacia} variante={a.variante} onClick={() => void cambiar(a.hacia)}>
            {a.texto}
          </Boton>
        ))}
      </div>
      {error && <Aviso tipo="error">{error}</Aviso>}
    </Tarjeta>
  );
}

function Historial({ registro: r }: { registro: Registro }) {
  if (r.revision.historial.length === 0) return null;
  return (
    <Tarjeta className="space-y-3">
      <h2 className="border-b border-borde pb-2.5 font-serif text-xl font-medium text-tinta">
        Historial de revisión
      </h2>
      <ol className="space-y-3 text-sm">
        {[...r.revision.historial].reverse().map((h, i) => (
          <li key={i} className="rounded-lg border border-borde bg-papel/65 px-3.5 py-2.5">
            <p className="text-tinta">
              <strong className="font-semibold">{ETIQUETAS_ESTADO[h.estado]}</strong>{' '}
              <span className="text-tinta-suave">· {h.persona} ·</span>{' '}
              <span className="font-mono text-xs tabular-nums text-tinta-suave">
                {new Date(h.fecha).toLocaleString('es')}
              </span>
            </p>
            {h.comentario && <p className="mt-0.5 text-tinta-suave">«{h.comentario}»</p>}
          </li>
        ))}
      </ol>
    </Tarjeta>
  );
}

function ZonaPeligro({ registro: r }: { registro: Registro }) {
  const [confirmar, setConfirmar] = useState(false);
  return (
    <div className="pt-2 text-center">
      {!confirmar ? (
        <Boton variante="enlacePeligro" onClick={() => setConfirmar(true)}>
          Eliminar esta pieza del dispositivo
        </Boton>
      ) : (
        <Aviso tipo="alerta" titulo="¿Eliminar la pieza y sus fotos de este dispositivo?">
          <p>Esta acción borra el registro de la memoria local y no se puede deshacer.</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <Boton
              variante="peligro"
              onClick={() => void eliminarRegistro(r.id).then(() => navegar({ pantalla: 'inicio' }))}
            >
              Sí, eliminar definitivamente
            </Boton>
            <Boton variante="secundario" onClick={() => setConfirmar(false)}>
              Cancelar
            </Boton>
          </div>
        </Aviso>
      )}
    </div>
  );
}
