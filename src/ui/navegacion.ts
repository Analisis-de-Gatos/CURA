/**
 * Navegación mínima basada en el "#" de la dirección (#/inicio, #/pieza/<id>…).
 * Funciona en GitHub Pages y sin conexión, sin configurar el servidor.
 */
import { useEffect, useState } from 'react';

export const PASOS_PIEZA = ['fotos', 'ficha', 'datos', 'derechos', 'revisar'] as const;
export type PasoPieza = (typeof PASOS_PIEZA)[number];

export type Ruta =
  | { pantalla: 'inicio' }
  | { pantalla: 'pieza'; id: string; paso: PasoPieza }
  | { pantalla: 'configuracion' }
  | { pantalla: 'exportar' }
  | { pantalla: 'ayuda' };

export function leerRuta(hash: string): Ruta {
  const [, pantalla, id, paso] = hash.replace(/^#/, '').split('/');
  if (pantalla === 'pieza' && id) {
    const p = (PASOS_PIEZA as readonly string[]).includes(paso ?? '') ? (paso as PasoPieza) : 'revisar';
    return { pantalla: 'pieza', id: decodeURIComponent(id), paso: p };
  }
  if (pantalla === 'configuracion' || pantalla === 'exportar' || pantalla === 'ayuda') return { pantalla };
  return { pantalla: 'inicio' };
}

export function rutaAHash(r: Ruta): string {
  return r.pantalla === 'pieza' ? `#/pieza/${encodeURIComponent(r.id)}/${r.paso}` : `#/${r.pantalla}`;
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
