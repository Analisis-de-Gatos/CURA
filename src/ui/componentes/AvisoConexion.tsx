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
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${enLinea ? 'bg-emerald-400/20 text-emerald-100' : 'bg-mostaza text-tinta'}`}
      title={enLinea ? 'Con conexión' : 'Sin conexión: todo se guarda en este dispositivo'}
    >
      <span aria-hidden className={`size-2 rounded-full ${enLinea ? 'bg-emerald-300' : 'bg-tinta'}`} />
      {enLinea ? 'En línea' : 'Sin conexión'}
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
    <div role="status" className="fixed inset-x-3 bottom-24 z-20 mx-auto max-w-md rounded-2xl bg-tinta p-4 text-crema shadow-lg sm:bottom-6">
      {hayNueva ? (
        <div className="flex items-center justify-between gap-3">
          <span>Hay una versión nueva de la herramienta.</span>
          <button className="min-h-10 rounded-xl bg-mostaza px-4 font-semibold text-tinta" onClick={() => void updateServiceWorker(true)}>Actualizar</button>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3">
          <span>✅ Lista para funcionar sin internet.</span>
          <button className="min-h-10 rounded-xl px-3 font-semibold underline" onClick={() => setListaSinConexion(false)}>Entendido</button>
        </div>
      )}
    </div>
  );
}
