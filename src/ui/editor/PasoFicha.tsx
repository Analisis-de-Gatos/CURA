/**
 * Paso 2 · Ficha: copiar lo que dice la ficha TAL CUAL, con la foto a la vista.
 * - En tableta/escritorio: vista dividida (ficha física fija a la izquierda, transcripción a la derecha).
 * - Visor modal nativo (<dialog>) in-place con controles de zoom (100% / 175% / 250%),
 *   light-dismiss con fallback Safari y animación de top-layer sin salir de la pantalla.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { ETIQUETAS_ROL_ARCHIVO, type Archivo } from '../../schema/index.ts';
import { obtenerOriginal } from '../../db/database.ts';
import { Aviso, Boton, Tarjeta } from '../componentes/basicos.tsx';
import { PanelOcrFicha } from '../../ocr/PanelOcrFicha.tsx';
import { CampoSeleccion, CampoSiNo, CampoTexto } from './campos.tsx';
import { useEdicionActual } from './edicion.tsx';
import { OPC_FORMA_INGRESO, OPC_FUENTE, OPC_METODO } from './opciones.ts';

let soportaTransicionDisplay: boolean | undefined;

function puedeTransicionarDisplay(): boolean {
  if (soportaTransicionDisplay !== undefined) return soportaTransicionDisplay;
  if (typeof window === 'undefined' || !window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
    return false;
  }
  const sonda = document.createElement('div');
  sonda.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(sonda);
  getComputedStyle(sonda).display;
  sonda.style.display = 'none';
  soportaTransicionDisplay = getComputedStyle(sonda).display === 'block';
  sonda.remove();
  return soportaTransicionDisplay;
}

function soportaSalidaTopLayer(): boolean {
  return Boolean(typeof window !== 'undefined' && window.CSS?.supports?.('overlay', 'auto') && puedeTransicionarDisplay());
}

async function cerrarDialogoSuave(dialog: HTMLDialogElement) {
  if (!dialog.open) return;
  if (!soportaSalidaTopLayer()) {
    dialog.setAttribute('data-closing', '');
    const animaciones = dialog.getAnimations({ subtree: true });
    if (animaciones.length > 0) {
      await Promise.race([
        Promise.allSettled(animaciones.map((a) => a.finished)),
        new Promise((resolve) => setTimeout(resolve, 400)),
      ]);
    }
    if (!dialog.hasAttribute('data-closing')) return;
    dialog.removeAttribute('data-closing');
  }
  dialog.close();
}

export function PasoFicha() {
  const e = useEdicionActual();
  const r = e.registro;
  const fichas = r.archivos.filter((a) => a.rol === 'ficha' || a.rol === 'etiqueta' || a.rol === 'libro_catalogo');
  const [fichaActivaIdx, setFichaActivaIdx] = useState(0);
  const [visorArchivo, setVisorArchivo] = useState<Archivo | null>(null);

  const fichaSeleccionada = fichas[fichaActivaIdx] ?? fichas[0];
  const tieneFichas = fichas.length > 0;

  return (
    <div className="space-y-5">
      <p className="text-[15px] leading-relaxed text-tinta-suave">
        Copia la ficha <strong>tal cual aparece en papel</strong>, respetando abreviaturas, grafías y fechas originales. No corrijas ni normalices aquí: eso se hace en el paso siguiente para conservar intacta la fuente histórica.
      </p>

      <div className={tieneFichas ? 'grid items-start gap-6 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.15fr)]' : 'space-y-5'}>
        {/* Columna izquierda (fija en escritorio): foto de la ficha con zoom in-place */}
        {tieneFichas ? (
          <aside className="space-y-3 lg:sticky lg:top-28">
            {fichas.length > 1 && (
              <div className="flex flex-wrap gap-1.5">
                {fichas.map((f, idx) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFichaActivaIdx(idx)}
                    className={`min-h-9 cursor-pointer rounded-md border px-3 font-mono text-xs font-medium transition-colors ${
                      idx === fichaActivaIdx
                        ? 'border-tinta bg-tinta text-papel'
                        : 'border-borde bg-marfil text-tinta-suave hover:border-borde-fuerte hover:text-tinta'
                    }`}
                  >
                    {ETIQUETAS_ROL_ARCHIVO[f.rol]} {idx + 1}
                  </button>
                ))}
              </div>
            )}

            {fichaSeleccionada && (
              <>
                <PanelFichaPrevia archivo={fichaSeleccionada} onAmpliar={() => setVisorArchivo(fichaSeleccionada)} />
                <PanelOcrFicha archivo={fichaSeleccionada} />
              </>
            )}
          </aside>
        ) : (
          <Aviso tipo="alerta" titulo="Todavía no hay foto de la ficha física">
            Si tienes la ficha o etiqueta en papel, fotografíala en el paso «Fotos». Te permite transcribir con la imagen a la vista y queda guardada como prueba de procedencia.
          </Aviso>
        )}

        {/* Columna derecha: transcripción y procedencia */}
        <div className="space-y-5">
          <Tarjeta className="space-y-4">
            <h2 className="border-b border-borde pb-2.5 font-serif text-xl font-medium text-tinta">
              Identificación y texto original
            </h2>
            <CampoTexto ruta={['numeroCatalogo']} obligatorio />
            <CampoTexto
              ruta={['procedencia', 'transcripcion']}
              largo
              placeholder="Escribe aquí todo lo que dice la ficha física tal cual se lee…"
            />
          </Tarjeta>

          <Tarjeta className="space-y-4">
            <h2 className="border-b border-borde pb-2.5 font-serif text-xl font-medium text-tinta">
              Tal como aparece en la ficha
            </h2>
            {(r.perfil === 'biologico' || r.perfil === 'paleontologico') && (
              <>
                <CampoTexto ruta={['dwc', 'verbatimIdentification']} etiqueta="Nombre (tal como aparece)" />
                <div className="grid gap-4 sm:grid-cols-2">
                  <CampoTexto ruta={['dwc', 'verbatimEventDate']} />
                  <CampoTexto ruta={['dwc', 'recordNumber']} />
                </div>
                <CampoTexto ruta={['dwc', 'verbatimLocality']} />
                <CampoTexto ruta={['dwc', 'verbatimCoordinates']} />
              </>
            )}
            {r.perfil === 'geologico' && (
              <>
                <CampoTexto ruta={['dwc', 'verbatimEventDate']} />
                <CampoTexto ruta={['dwc', 'verbatimLocality']} />
              </>
            )}
            {r.perfil === 'cultural' && <CampoTexto ruta={['dc', 'fechaVerbatim']} />}
          </Tarjeta>

          <Tarjeta className="space-y-4">
            <h2 className="border-b border-borde pb-2.5 font-serif text-xl font-medium text-tinta">
              De dónde salen los datos
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <CampoSeleccion ruta={['procedencia', 'fuente']} opciones={OPC_FUENTE} />
              <CampoSeleccion ruta={['procedencia', 'metodo']} opciones={OPC_METODO} />
            </div>
            <CampoTexto ruta={['procedencia', 'referenciaFuente']} />
            <CampoTexto ruta={['procedencia', 'transcritoPor', 'nombre']} etiqueta="Transcrito por" />
          </Tarjeta>

          <Tarjeta className="space-y-4">
            <h2 className="border-b border-borde pb-2.5 font-serif text-xl font-medium text-tinta">
              Cómo llegó la pieza al museo
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <CampoSeleccion ruta={['ingreso', 'forma']} opciones={OPC_FORMA_INGRESO} />
              <CampoTexto ruta={['ingreso', 'fechaVerbatim']} />
            </div>
            <CampoTexto ruta={['ingreso', 'procedenteDe', 'nombre']} etiqueta="Procedente de (donante, vendedor, institución)" />
            {Boolean(r.ingreso?.procedenteDe) && <CampoSiNo ruta={['ingreso', 'publicarProcedente']} />}
          </Tarjeta>
        </div>
      </div>

      <VisorFichaModal archivo={visorArchivo} onCerrar={() => setVisorArchivo(null)} />
    </div>
  );
}

export function PanelFichaPrevia({ archivo, onAmpliar }: { archivo: Archivo; onAmpliar: () => void }) {
  const [url, setUrl] = useState<string>();

  useEffect(() => {
    let creada: string | undefined;
    let vigente = true;
    void obtenerOriginal(archivo.id).then((b) => {
      if (b && vigente) {
        creada = URL.createObjectURL(b);
        setUrl(creada);
      }
    });
    return () => {
      vigente = false;
      if (creada) URL.revokeObjectURL(creada);
    };
  }, [archivo.id]);

  return (
    <div className="ficha-gabinete overflow-hidden rounded-lg">
      <div className="flex items-center justify-between gap-2 border-b border-borde bg-archivo/70 px-3.5 py-2.5">
        <div className="min-w-0">
          <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em] text-herbario">
            {ETIQUETAS_ROL_ARCHIVO[archivo.rol]}
          </p>
          <p className="truncate font-mono text-xs text-tinta-suave">{archivo.nombreOriginal}</p>
        </div>
        <Boton variante="secundario" className="min-h-9 shrink-0 px-3 text-xs" onClick={onAmpliar} disabled={!url}>
          Ampliar ficha
        </Boton>
      </div>

      {url ? (
        <button
          type="button"
          onClick={onAmpliar}
          className="group relative block w-full cursor-zoom-in bg-archivo/40 text-left focus-visible:outline-offset-[-3px]"
        >
          <img
            src={url}
            alt={`Ficha física: ${archivo.nombreOriginal}`}
            className="max-h-[48vh] w-full object-contain lg:max-h-[62vh]"
          />
          <span className="block border-t border-borde bg-marfil px-3 py-2 text-center font-mono text-[11px] text-tinta-suave transition-colors group-hover:text-herbario">
            Toca la ficha para abrir el visor con zoom (sin salir de esta pantalla)
          </span>
        </button>
      ) : (
        <div className="grid aspect-[4/3] place-items-center bg-archivo/50 font-mono text-xs text-tinta-suave">
          Cargando ficha en alta resolución…
        </div>
      )}
    </div>
  );
}

const NIVELES_ZOOM = [1, 1.75, 2.5] as const;

export function VisorFichaModal({ archivo, onCerrar }: { archivo: Archivo | null; onCerrar: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [url, setUrl] = useState<string>();
  const [zoom, setZoom] = useState<number>(1);

  useEffect(() => {
    if (!archivo) {
      setUrl(undefined);
      return;
    }
    setZoom(1);
    let creada: string | undefined;
    let vigente = true;
    void obtenerOriginal(archivo.id).then((b) => {
      if (b && vigente) {
        creada = URL.createObjectURL(b);
        setUrl(creada);
      }
    });
    return () => {
      vigente = false;
      if (creada) URL.revokeObjectURL(creada);
    };
  }, [archivo]);

  const pedirCierre = useCallback(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    void cerrarDialogoSuave(dialog);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (archivo && !dialog.open) {
      dialog.removeAttribute('data-closing');
      dialog.showModal();
    } else if (!archivo && dialog.open) {
      dialog.close();
    }
  }, [archivo]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const alCerrar = () => onCerrar();
    const alCancelar = (ev: Event) => {
      if (!soportaSalidaTopLayer()) {
        ev.preventDefault();
        void cerrarDialogoSuave(dialog);
      }
    };

    // Fallback obligatorio para navegadores sin `closedby` (p. ej. Safari).
    const alClickBackdrop = (ev: MouseEvent) => {
      if ('closedBy' in HTMLDialogElement.prototype) return;
      if (ev.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const dentro =
        rect.top <= ev.clientY &&
        ev.clientY <= rect.top + rect.height &&
        rect.left <= ev.clientX &&
        ev.clientX <= rect.left + rect.width;
      if (!dentro) {
        void cerrarDialogoSuave(dialog);
      }
    };

    dialog.addEventListener('close', alCerrar);
    dialog.addEventListener('cancel', alCancelar);
    dialog.addEventListener('click', alClickBackdrop);
    return () => {
      dialog.removeEventListener('close', alCerrar);
      dialog.removeEventListener('cancel', alCancelar);
      dialog.removeEventListener('click', alClickBackdrop);
    };
  }, [onCerrar]);

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-label={archivo ? `Visor de ficha: ${archivo.nombreOriginal}` : 'Visor de ficha'}
      className="visor-ficha"
    >
      {archivo && (
        <div className="flex h-[88dvh] max-h-[88dvh] flex-col">
          {/* Barra superior del visor */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-papel/15 bg-tinta px-4 py-3">
            <div className="min-w-0">
              <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ambar">
                {ETIQUETAS_ROL_ARCHIVO[archivo.rol]} · Alta resolución
              </p>
              <p className="truncate font-mono text-xs text-papel/85">{archivo.nombreOriginal}</p>
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex overflow-hidden rounded-md border border-papel/20 bg-papel/5">
                {NIVELES_ZOOM.map((nivel) => (
                  <button
                    key={nivel}
                    type="button"
                    onClick={() => setZoom(nivel)}
                    className={`min-h-10 cursor-pointer px-3 font-mono text-xs font-semibold transition-colors ${
                      zoom === nivel ? 'bg-herbario text-marfil' : 'text-papel/80 hover:bg-papel/10 hover:text-papel'
                    }`}
                  >
                    {Math.round(nivel * 100)}%
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={pedirCierre}
                className="min-h-10 cursor-pointer rounded-md border border-papel/25 px-3.5 text-xs font-semibold text-papel transition-colors hover:bg-papel/15"
              >
                Cerrar
              </button>
            </div>
          </div>

          {/* Lienzo desplazable para inspeccionar caligrafía (sin animar width para evitar layout thrashing) */}
          <div className="flex-1 overflow-auto overscroll-contain bg-[#0D1E24] p-4">
            {url ? (
              <div className="grid min-h-full place-items-center">
                <img
                  src={url}
                  alt={`Ficha física ampliada: ${archivo.nombreOriginal}`}
                  style={{ width: `${zoom * 100}%`, maxWidth: zoom === 1 ? '100%' : 'none' }}
                  className="rounded border border-papel/10 object-contain"
                />
              </div>
            ) : (
              <div className="grid h-full place-items-center font-mono text-xs text-papel/70">
                Cargando imagen…
              </div>
            )}
          </div>
        </div>
      )}
    </dialog>
  );
}
