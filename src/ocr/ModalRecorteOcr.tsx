/**
 * Modal interactivo ligero de recorte de perspectiva por 4 esquinas para el asistente OCR.
 *
 * - Carga 100 % diferida (`React.lazy`) solo al pulsar «Recortar».
 * - Usa coordenadas normalizadas (0..1) y Pointer Events (mouse y táctil) sin librerías externas.
 * - Devuelve las 4 esquinas en píxeles reales de la imagen (`naturalWidth × naturalHeight`)
 *   listas para `rectificarPerspectiva` en `src/ocr/perspectiva.ts`.
 */
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { obtenerOriginal } from '../db/database.ts';
import { Boton } from '../ui/componentes/basicos.tsx';
import type { CuatroEsquinas, Punto2D } from './tipos.ts';

export interface PropsModalRecorteOcr {
  abierto: boolean;
  archivoId: string;
  esquinasIniciales: CuatroEsquinas | null;
  onCerrar: () => void;
  onConfirmar: (esquinas: CuatroEsquinas) => void;
  onQuitarRecorte: () => void;
}

const ESQUINAS_DEFECTO_NORM: readonly [Punto2D, Punto2D, Punto2D, Punto2D] = [
  { x: 0.08, y: 0.08 },
  { x: 0.92, y: 0.08 },
  { x: 0.92, y: 0.92 },
  { x: 0.08, y: 0.92 },
];

const ETIQUETAS_ESQUINA = [
  'Esquina superior izquierda',
  'Esquina superior derecha',
  'Esquina inferior derecha',
  'Esquina inferior izquierda',
] as const;

function limitar(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export default function ModalRecorteOcr({
  abierto,
  archivoId,
  esquinasIniciales,
  onCerrar,
  onConfirmar,
  onQuitarRecorte,
}: PropsModalRecorteOcr) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const marcoRef = useRef<HTMLDivElement>(null);
  const [urlImagen, setUrlImagen] = useState<string | null>(null);
  const [dimensiones, setDimensiones] = useState<{ w: number; h: number } | null>(null);
  const [errorCarga, setErrorCarga] = useState<string>();
  const [puntos, setPuntos] = useState<[Punto2D, Punto2D, Punto2D, Punto2D]>([
    ...ESQUINAS_DEFECTO_NORM,
  ]);
  const [arrastrando, setArrastrando] = useState<number | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (abierto && !dialog.open) {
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

  // Carga el Blob original desde IndexedDB y revoca el object URL al cerrar/desmontar.
  useEffect(() => {
    if (!abierto) return;
    let cancelado = false;
    let objectUrl: string | null = null;
    setErrorCarga(undefined);
    setDimensiones(null);

    void obtenerOriginal(archivoId)
      .then((blob) => {
        if (cancelado) return;
        if (!blob) {
          setErrorCarga('No se encontró la imagen original de la ficha en este dispositivo.');
          return;
        }
        objectUrl = URL.createObjectURL(blob);
        setUrlImagen(objectUrl);
      })
      .catch(() => {
        if (!cancelado) setErrorCarga('No se pudo cargar la foto de la ficha para recortarla.');
      });

    return () => {
      cancelado = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      setUrlImagen(null);
    };
  }, [abierto, archivoId]);

  function alCargarImagen(ev: React.SyntheticEvent<HTMLImageElement>) {
    const img = ev.currentTarget;
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    if (w > 0 && h > 0) {
      setDimensiones({ w, h });
      if (esquinasIniciales) {
        setPuntos([
          { x: limitar(esquinasIniciales[0].x / w), y: limitar(esquinasIniciales[0].y / h) },
          { x: limitar(esquinasIniciales[1].x / w), y: limitar(esquinasIniciales[1].y / h) },
          { x: limitar(esquinasIniciales[2].x / w), y: limitar(esquinasIniciales[2].y / h) },
          { x: limitar(esquinasIniciales[3].x / w), y: limitar(esquinasIniciales[3].y / h) },
        ]);
      } else {
        setPuntos([
          { ...ESQUINAS_DEFECTO_NORM[0] },
          { ...ESQUINAS_DEFECTO_NORM[1] },
          { ...ESQUINAS_DEFECTO_NORM[2] },
          { ...ESQUINAS_DEFECTO_NORM[3] },
        ]);
      }
    }
  }

  function actualizarDesdePuntero(idx: number, clientX: number, clientY: number) {
    const marco = marcoRef.current;
    if (!marco) return;
    const rect = marco.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = limitar((clientX - rect.left) / rect.width);
    const ny = limitar((clientY - rect.top) / rect.height);
    setPuntos((prev) => {
      const next: [Punto2D, Punto2D, Punto2D, Punto2D] = [...prev];
      next[idx] = { x: nx, y: ny };
      return next;
    });
  }

  function alIniciarArrastre(idx: number, ev: PointerEvent<HTMLButtonElement>) {
    ev.preventDefault();
    ev.currentTarget.setPointerCapture(ev.pointerId);
    setArrastrando(idx);
    actualizarDesdePuntero(idx, ev.clientX, ev.clientY);
  }

  function alMoverArrastre(idx: number, ev: PointerEvent<HTMLButtonElement>) {
    if (arrastrando !== idx) return;
    ev.preventDefault();
    actualizarDesdePuntero(idx, ev.clientX, ev.clientY);
  }

  function alTerminarArrastre(idx: number, ev: PointerEvent<HTMLButtonElement>) {
    if (arrastrando !== idx) return;
    if (ev.currentTarget.hasPointerCapture(ev.pointerId)) {
      ev.currentTarget.releasePointerCapture(ev.pointerId);
    }
    setArrastrando(null);
  }

  function alTeclaEsquina(idx: number, ev: KeyboardEvent<HTMLButtonElement>) {
    const paso = ev.shiftKey ? 0.05 : 0.01;
    let dx = 0;
    let dy = 0;
    if (ev.key === 'ArrowLeft') dx = -paso;
    else if (ev.key === 'ArrowRight') dx = paso;
    else if (ev.key === 'ArrowUp') dy = -paso;
    else if (ev.key === 'ArrowDown') dy = paso;
    else return;

    ev.preventDefault();
    setPuntos((prev) => {
      const next: [Punto2D, Punto2D, Punto2D, Punto2D] = [...prev];
      next[idx] = { x: limitar(prev[idx]!.x + dx), y: limitar(prev[idx]!.y + dy) };
      return next;
    });
  }

  function confirmar() {
    if (!dimensiones) return;
    const reales: CuatroEsquinas = [
      { x: Math.round(puntos[0].x * dimensiones.w), y: Math.round(puntos[0].y * dimensiones.h) },
      { x: Math.round(puntos[1].x * dimensiones.w), y: Math.round(puntos[1].y * dimensiones.h) },
      { x: Math.round(puntos[2].x * dimensiones.w), y: Math.round(puntos[2].y * dimensiones.h) },
      { x: Math.round(puntos[3].x * dimensiones.w), y: Math.round(puntos[3].y * dimensiones.h) },
    ];
    onConfirmar(reales);
  }

  const poligonoSvg = puntos.map((p) => `${(p.x * 100).toFixed(2)},${(p.y * 100).toFixed(2)}`).join(' ');
  const rutaMascara = `M 0 0 H 100 V 100 H 0 Z M ${(puntos[0].x * 100).toFixed(2)} ${(puntos[0].y * 100).toFixed(2)} L ${(puntos[1].x * 100).toFixed(2)} ${(puntos[1].y * 100).toFixed(2)} L ${(puntos[2].x * 100).toFixed(2)} ${(puntos[2].y * 100).toFixed(2)} L ${(puntos[3].x * 100).toFixed(2)} ${(puntos[3].y * 100).toFixed(2)} Z`;

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-label="Recorte interactivo de 4 esquinas para OCR"
      className="modal-terminos"
    >
      <div className="flex max-h-[90dvh] flex-col">
        <header className="flex items-start justify-between gap-3 border-b border-borde bg-papel/85 px-5 py-3.5">
          <div className="space-y-0.5">
            <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em] text-herbario">
              Asistente OCR · Corrección de perspectiva
            </p>
            <h2 className="font-serif text-lg font-bold text-tinta">Recortar las 4 esquinas de la ficha</h2>
            <p className="text-xs text-tinta-suave">
              Arrastra los 4 puntos a las esquinas de la etiqueta o ficha para enderezarla antes de leer el texto.
            </p>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            className="inline-flex min-h-10 shrink-0 cursor-pointer items-center rounded-lg border border-borde bg-marfil px-3 text-xs font-semibold text-tinta-suave hover:text-tinta"
          >
            Cerrar
          </button>
        </header>

        <div className="flex flex-1 items-center justify-center overflow-auto bg-[#0D1E24] p-4">
          {errorCarga ? (
            <p className="rounded-md border border-ambar-borde bg-ambar-claro px-4 py-3 text-xs text-ambar-tinta">
              {errorCarga}
            </p>
          ) : urlImagen ? (
            <div ref={marcoRef} className="relative inline-block select-none touch-none leading-none">
              <img
                src={urlImagen}
                alt="Vista previa de la ficha para ajustar las 4 esquinas"
                draggable={false}
                onLoad={alCargarImagen}
                className="block max-h-[58dvh] max-w-full rounded object-contain"
              />

              {dimensiones && (
                <>
                  <svg
                    aria-hidden
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute inset-0 size-full"
                  >
                    <path d={rutaMascara} fill="rgba(10, 24, 30, 0.56)" fillRule="evenodd" />
                    <polygon
                      points={poligonoSvg}
                      fill="none"
                      stroke="#34D399"
                      strokeWidth="0.65"
                      vectorEffect="non-scaling-stroke"
                    />
                  </svg>

                  {puntos.map((p, idx) => (
                    <button
                      key={idx}
                      type="button"
                      aria-label={ETIQUETAS_ESQUINA[idx]}
                      style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
                      onPointerDown={(ev) => alIniciarArrastre(idx, ev)}
                      onPointerMove={(ev) => alMoverArrastre(idx, ev)}
                      onPointerUp={(ev) => alTerminarArrastre(idx, ev)}
                      onPointerCancel={(ev) => alTerminarArrastre(idx, ev)}
                      onKeyDown={(ev) => alTeclaEsquina(idx, ev)}
                      className={`absolute flex size-10 -translate-x-1/2 -translate-y-1/2 cursor-grab items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 active:cursor-grabbing ${
                        arrastrando === idx ? 'z-20 scale-110' : 'z-10'
                      }`}
                    >
                      <span className="flex size-5 items-center justify-center rounded-full border-2 border-marfil bg-herbario font-mono text-[10px] font-bold text-marfil shadow-[0_2px_8px_rgba(0,0,0,0.45)]">
                        {idx + 1}
                      </span>
                    </button>
                  ))}
                </>
              )}
            </div>
          ) : (
            <p className="font-mono text-xs text-papel/75">Cargando foto de la ficha…</p>
          )}
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-borde bg-papel/85 px-5 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setPuntos([
                  { ...ESQUINAS_DEFECTO_NORM[0] },
                  { ...ESQUINAS_DEFECTO_NORM[1] },
                  { ...ESQUINAS_DEFECTO_NORM[2] },
                  { ...ESQUINAS_DEFECTO_NORM[3] },
                ])
              }
              className="cursor-pointer rounded-md px-2.5 py-1.5 text-xs font-semibold text-tinta-suave hover:bg-archivo hover:text-tinta"
            >
              Restablecer esquinas
            </button>
            {esquinasIniciales && (
              <button
                type="button"
                onClick={onQuitarRecorte}
                className="cursor-pointer rounded-md px-2.5 py-1.5 text-xs font-semibold text-terracota hover:bg-terracota-claro"
              >
                Usar foto completa
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Boton variante="secundario" className="min-h-10 px-3.5 text-xs" onClick={onCerrar}>
              Cancelar
            </Boton>
            <Boton
              variante="principal"
              className="min-h-10 px-4 text-xs"
              disabled={!dimensiones}
              onClick={confirmar}
            >
              Aplicar recorte
            </Boton>
          </div>
        </footer>
      </div>
    </dialog>
  );
}
