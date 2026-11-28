/**
 * Indica si hay conexión y avisa cuando la app ya funciona sin internet
 * o cuando hay una versión nueva (service worker de la PWA).
 */
import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

export function useEnLinea(): boolean {
  const [enLinea, setEnLinea] = useState(() => navigator.onLine);
  useEffect(() => {
    const on = () => setEnLinea(true);
    const off = () => setEnLinea(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return enLinea;
}

export function IndicadorConexion() {
  const enLinea = useEnLinea();
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-2 rounded border px-2.5 py-1 font-mono text-[11px] font-medium tracking-[0.03em] transition-colors duration-200 ${
        enLinea
          ? 'border-papel/20 bg-papel/10 text-papel/90'
          : 'border-ambar-borde bg-ambar-claro text-ambar-tinta'
      }`}
      title={enLinea ? 'Con conexión' : 'Sin conexión: todo se guarda en este dispositivo'}
    >
      <span
        aria-hidden
        className={`size-1.5 rounded-full ${enLinea ? 'bg-herbario-borde' : 'bg-ambar-tinta'}`}
      />
      <span>{enLinea ? 'En línea' : 'Sin conexión · Local'}</span>
    </span>
  );
}

export function AvisoActualizacion() {
  const {
    offlineReady: [listaSinConexion, setListaSinConexion],
    needRefresh: [hayNueva],
    updateServiceWorker,
  } = useRegisterSW();
  if (!listaSinConexion && !hayNueva) return null;
  return (
    <div
      role="status"
      className="animar-veredicto fixed inset-x-3 bottom-20 z-30 mx-auto max-w-md rounded-lg border border-papel/15 bg-tinta p-4 text-sm text-papel shadow-xl sm:bottom-6"
    >
      {hayNueva ? (
        <div className="flex items-center justify-between gap-3">
          <span>Hay una versión nueva de la herramienta lista para aplicar.</span>
          <button
            type="button"
            className="min-h-10 shrink-0 cursor-pointer rounded-md bg-ambar px-3.5 font-semibold text-tinta transition hover:brightness-105"
            onClick={() => void updateServiceWorker(true)}
          >
            Actualizar
          </button>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-herbario-borde">
              Modo offline listo
            </p>
            <p className="mt-0.5 text-papel/90">Ya puedes capturar y catalogar sin conexión.</p>
          </div>
          <button
            type="button"
            className="min-h-10 shrink-0 cursor-pointer rounded-md border border-papel/25 px-3 font-semibold text-papel transition hover:bg-papel/10"
            onClick={() => setListaSinConexion(false)}
          >
            Entendido
          </button>
        </div>
      )}
    </div>
  );
}
