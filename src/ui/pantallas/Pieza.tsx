/**
 * Pantalla de una pieza, en cinco pasos:
 *   1. Fotos · 2. Ficha (copiar tal cual) · 3. Datos (ordenar) · 4. Derechos · 5. Revisar
 * Los pasos 1–4 editan con guardado automático; el 5 muestra qué falta, a qué
 * destinos puede ir y el flujo de revisión (enviar, aprobar, devolver).
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import {
  ETIQUETAS_ROL_ARCHIVO, LICENCIAS, PERFILES_INFO, evaluarPublicacion, puedeTransicionar, requisitosIncumplidos,
  transicionar, validarParaExportar, type ConfiguracionMuseo, type EstadoRevision, type Registro,
} from '../../schema/index.ts';
import { eliminarRegistro, guardarRegistro, obtenerRegistro } from '../../db/database.ts';
import { Aviso, Boton, CLASE_ENTRADA, Campo, EtiquetaEstado, Tarjeta } from '../componentes/basicos.tsx';
import { IndicadorGuardado, ProveedorEdicion } from '../editor/edicion.tsx';
import { PasoDatos } from '../editor/PasoDatos.tsx';
import { PasoDerechos } from '../editor/PasoDerechos.tsx';
import { PasoFicha } from '../editor/PasoFicha.tsx';
import { PasoFotos } from '../editor/PasoFotos.tsx';
import { PASOS_PIEZA, navegar, rutaAHash, type PasoPieza } from '../navegacion.ts';
import { ICONO_PERFIL, ETIQUETAS_ESTADO, subtituloRegistro, tituloRegistro } from '../utilidades.ts';

const NOMBRE_DESTINO = { gbif: 'GBIF', wikidata: 'Wikidata', commons: 'Wikimedia Commons' } as const;

const NOMBRE_PASO: Record<PasoPieza, string> = {
  fotos: 'Fotos', ficha: 'Ficha', datos: 'Datos', derechos: 'Derechos', revisar: 'Revisar',
};

/** ¿Está completo cada paso? (para marcarlo con ✓ en la barra). */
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
  if (registro === null) return <p className="text-center text-tinta/60">Cargando…</p>;
  if (!registro) {
    return (
      <Aviso tipo="error" titulo="No se encontró la pieza">
        <a href="#/inicio" className="font-semibold underline">Volver al inicio</a>
      </Aviso>
    );
  }
  const completos = pasosCompletos(registro);
  const indice = PASOS_PIEZA.indexOf(paso);
  const ir = (p: PasoPieza) => navegar({ pantalla: 'pieza', id, paso: p });

  return (
    <div className="space-y-5">
      <a href="#/inicio" className="inline-flex min-h-12 items-center font-semibold text-turquesa">← Volver a las piezas</a>

      <header className="flex items-start gap-4">
        <span aria-hidden className="grid size-16 shrink-0 place-items-center rounded-2xl bg-white text-4xl shadow-sm">
          {ICONO_PERFIL[registro.perfil]}
        </span>
        <div className="min-w-0 space-y-1">
          <h1 className="text-2xl font-bold leading-tight">{tituloRegistro(registro)}</h1>
          <p className="text-tinta/70">{registro.numeroCatalogo ?? 'Sin número de catálogo'} · {subtituloRegistro(registro)}</p>
          <EtiquetaEstado estado={registro.revision.estado} />
        </div>
      </header>

      <nav aria-label="Pasos" className="-mx-1 overflow-x-auto px-1 [scrollbar-width:none]">
        <ol className="flex min-w-max gap-2">
          {PASOS_PIEZA.map((p, k) => (
            <li key={p}>
              <a
                href={rutaAHash({ pantalla: 'pieza', id, paso: p })}
                aria-current={p === paso ? 'step' : undefined}
                className={`flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold ring-1 ${p === paso ? 'bg-tinta text-crema ring-tinta' : 'bg-white ring-tinta/20'}`}
              >
                <span aria-hidden className={`grid size-6 place-items-center rounded-full text-xs ${completos[p] ? 'bg-emerald-500 text-white' : p === paso ? 'bg-crema/20' : 'bg-tinta/10'}`}>
                  {completos[p] ? '✓' : k + 1}
                </span>
                {NOMBRE_PASO[p]}
                {completos[p] && <span className="sr-only">(completo)</span>}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      {paso === 'revisar' ? (
        <DetallePieza registro={registro} />
      ) : (
        <ProveedorEdicion key={`${id}-${paso}`} id={id} config={config}>
          {(e) => (
            <div className="space-y-5">
              {(registro.revision.estado === 'aprobado' || registro.revision.estado === 'exportado') && (
                <Aviso tipo="alerta" titulo="Esta pieza ya fue aprobada">
                  Si cambias algo, vuelve a enviarla a revisión desde el paso «Revisar».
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

      <div className="flex justify-between gap-3 pt-2">
        {indice > 0 ? <Boton variante="secundario" onClick={() => ir(PASOS_PIEZA[indice - 1]!)}>← {NOMBRE_PASO[PASOS_PIEZA[indice - 1]!]}</Boton> : <span />}
        {indice < PASOS_PIEZA.length - 1 && <Boton onClick={() => ir(PASOS_PIEZA[indice + 1]!)}>{NOMBRE_PASO[PASOS_PIEZA[indice + 1]!]} →</Boton>}
      </div>

      {paso === 'revisar' && <ZonaPeligro registro={registro} />}
    </div>
  );
}

function DetallePieza({ registro: r }: { registro: Registro }) {
  const validacion = validarParaExportar(r);
  const publicacion = evaluarPublicacion(r);

  return (
    <div className="space-y-5">
      <Tarjeta className="space-y-3">
        <h2 className="text-lg font-bold">¿Está lista para publicar?</h2>
        {validacion.ok ? (
          <Aviso tipo="exito" titulo="Tiene todo lo necesario para publicarse." />
        ) : (
          <>
            <p className="text-sm text-tinta/70">Le falta lo siguiente:</p>
            <ul className="space-y-2">
              {validacion.errores.map((e, i) => (
                <li key={i} className="rounded-xl bg-coral/10 p-3 text-sm">
                  <span className="font-semibold">{e.campo}:</span> {e.mensaje}
                </li>
              ))}
            </ul>
          </>
        )}
        {validacion.advertencias.length > 0 && (
          <details className="rounded-xl bg-crema p-3">
            <summary className="cursor-pointer font-semibold">Recomendaciones ({validacion.advertencias.length})</summary>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
              {validacion.advertencias.map((a, i) => <li key={i}>{a.replace(/^Recomendado: /, '')}</li>)}
            </ul>
          </details>
        )}
      </Tarjeta>

      <Tarjeta className="space-y-3">
        <h2 className="text-lg font-bold">¿Adónde puede ir?</h2>
        <ul className="space-y-2">
          {(Object.keys(NOMBRE_DESTINO) as (keyof typeof NOMBRE_DESTINO)[]).map((d) => {
            const dec = publicacion.destinos[d];
            return (
              <li key={d} className="rounded-xl bg-crema/60 p-3">
                <p className="font-semibold">{dec.apto ? '✅' : '⛔'} {NOMBRE_DESTINO[d]}</p>
                {!dec.apto && (
                  <ul className="mt-1 list-disc pl-5 text-sm text-tinta/80">
                    {[...new Set(dec.motivos)].map((m, i) => <li key={i}>{m}</li>)}
                  </ul>
                )}
                {dec.notas.map((n, i) => <p key={i} className="mt-1 text-sm">ℹ️ {n}</p>)}
              </li>
            );
          })}
        </ul>
      </Tarjeta>

      <Tarjeta className="space-y-3">
        <h2 className="text-lg font-bold">Fotos y escaneos ({r.archivos.length})</h2>
        {r.archivos.length === 0 && <p className="text-sm text-tinta/70">Todavía no hay imágenes.</p>}
        <ul className="space-y-2">
          {r.archivos.map((a) => (
            <li key={a.id} className="rounded-xl bg-crema/60 p-3 text-sm">
              <p className="font-semibold">{ETIQUETAS_ROL_ARCHIVO[a.rol]} — {a.nombreOriginal}</p>
              <p>{a.licencia ? `Permiso: ${LICENCIAS[a.licencia.id].nombre}` : '⚠️ Permiso sin confirmar'}</p>
              {a.licencia?.atribucion && <p className="text-tinta/70">{a.licencia.atribucion}</p>}
            </li>
          ))}
        </ul>
      </Tarjeta>

      <Revision registro={r} listaParaAprobar={validacion.ok} />

      <Historial registro={r} />
    </div>
  );
}

function Revision({ registro: r, listaParaAprobar }: { registro: Registro; listaParaAprobar: boolean }) {
  const [persona, setPersona] = useState(() => localStorage.getItem('persona') ?? '');
  const [comentario, setComentario] = useState('');
  const [error, setError] = useState<string>();
  const estado = r.revision.estado;

  async function cambiar(hacia: EstadoRevision) {
    setError(undefined);
    if (!persona.trim()) {
      setError('Escriba su nombre: queda registrado en el historial.');
      return;
    }
    if (hacia === 'aprobado' && !listaParaAprobar) {
      setError('No se puede aprobar: a la pieza le faltan datos obligatorios (ver arriba).');
      return;
    }
    try {
      localStorage.setItem('persona', persona.trim());
      const revision = transicionar(r.revision, hacia, persona.trim(), comentario);
      await guardarRegistro({ ...r, revision });
      setComentario('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cambiar el estado.');
    }
  }

  const acciones: { hacia: EstadoRevision; texto: string; variante: 'principal' | 'secundario' | 'peligro' }[] = [
    { hacia: 'en_revision', texto: 'Enviar a revisión', variante: 'principal' },
    { hacia: 'aprobado', texto: 'Aprobar', variante: 'principal' },
    { hacia: 'devuelto', texto: 'Devolver con comentario', variante: 'peligro' },
    { hacia: 'borrador', texto: 'Volver a borrador', variante: 'secundario' },
  ];
  const posibles = acciones.filter((a) => puedeTransicionar(estado, a.hacia));
  if (posibles.length === 0) return null;

  return (
    <Tarjeta className="space-y-4">
      <h2 className="text-lg font-bold">Revisión</h2>
      <p className="text-sm text-tinta/70">Estado actual: <strong>{ETIQUETAS_ESTADO[estado]}</strong>.</p>
      <Campo etiqueta="Su nombre">
        {(p) => <input {...p} className={CLASE_ENTRADA} value={persona} onChange={(e) => setPersona(e.target.value)} />}
      </Campo>
      <Campo etiqueta="Comentario" ayuda="Obligatorio si devuelve la pieza: explique qué hay que corregir.">
        {(p) => <textarea {...p} rows={3} className={CLASE_ENTRADA} value={comentario} onChange={(e) => setComentario(e.target.value)} />}
      </Campo>
      <div className="flex flex-wrap gap-3">
        {posibles.map((a) => (
          <Boton key={a.hacia} variante={a.variante} onClick={() => void cambiar(a.hacia)}>{a.texto}</Boton>
        ))}
      </div>
      {error && <Aviso tipo="error">{error}</Aviso>}
    </Tarjeta>
  );
}

function Historial({ registro: r }: { registro: Registro }) {
  if (r.revision.historial.length === 0) return null;
  return (
    <Tarjeta className="space-y-2">
      <h2 className="text-lg font-bold">Historial</h2>
      <ol className="space-y-2 text-sm">
        {[...r.revision.historial].reverse().map((h, i) => (
          <li key={i} className="border-l-4 border-turquesa/40 pl-3">
            <p><strong>{ETIQUETAS_ESTADO[h.estado]}</strong> · {h.persona} · {new Date(h.fecha).toLocaleString('es')}</p>
            {h.comentario && <p className="text-tinta/70">«{h.comentario}»</p>}
          </li>
        ))}
      </ol>
    </Tarjeta>
  );
}

function ZonaPeligro({ registro: r }: { registro: Registro }) {
  const [confirmar, setConfirmar] = useState(false);
  return (
    <div className="pt-4 text-center">
      {!confirmar ? (
        <Boton variante="enlace" className="text-coral" onClick={() => setConfirmar(true)}>Eliminar esta pieza</Boton>
      ) : (
        <Aviso tipo="alerta" titulo="¿Eliminar la pieza y sus fotos de este dispositivo?">
          <p>No se puede deshacer.</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <Boton variante="peligro" onClick={() => void eliminarRegistro(r.id).then(() => navegar({ pantalla: 'inicio' }))}>Sí, eliminar</Boton>
            <Boton variante="secundario" onClick={() => setConfirmar(false)}>Cancelar</Boton>
          </div>
        </Aviso>
      )}
    </div>
  );
}
