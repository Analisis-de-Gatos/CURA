/**
 * Navegación mínima basada en el "#" de la dirección (#/inicio, #/pieza/<id>…).
 * Funciona en GitHub Pages y sin conexión, sin configurar el servidor.
 */
import { useEffect, useState } from 'react';

export type Ruta =
  | { pantalla: 'inicio' }
  | { pantalla: 'pieza'; id: string }
  | { pantalla: 'configuracion' }
  | { pantalla: 'exportar' }
  | { pantalla: 'ayuda' };

export function leerRuta(hash: string): Ruta {
  const [, pantalla, id] = hash.replace(/^#/, '').split('/');
  if (pantalla === 'pieza' && id) return { pantalla: 'pieza', id: decodeURIComponent(id) };
  if (pantalla === 'configuracion' || pantalla === 'exportar' || pantalla === 'ayuda') return { pantalla };
  return { pantalla: 'inicio' };
}

export function rutaAHash(r: Ruta): string {
  return r.pantalla === 'pieza' ? `#/pieza/${encodeURIComponent(r.id)}` : `#/${r.pantalla}`;
}

export function navegar(r: Ruta): void {
  window.location.hash = rutaAHash(r);
}

export function useRuta(): Ruta {
  const [ruta, setRuta] = useState(() => leerRuta(window.location.hash));
  useEffect(() => {
    const alCambiar = () => {
      setRuta(leerRuta(window.location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', alCambiar);
    return () => window.removeEventListener('hashchange', alCambiar);
  }, []);
  return ruta;
}
