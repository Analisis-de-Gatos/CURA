import { ETIQUETAS_PERFIL, nombreCanonico, type EstadoRevision, type Registro } from '../schema/index.ts';

export const ETIQUETAS_ESTADO: Record<EstadoRevision, string> = {
  borrador: 'Borrador',
  en_revision: 'En revisión',
  devuelto: 'Devuelta',
  aprobado: 'Aprobada',
  exportado: 'Exportada',
};

export const ICONO_PERFIL: Record<Registro['perfil'], string> = {
  biologico: '🦋',
  paleontologico: '🦴',
  geologico: '💎',
  cultural: '🔬',
};

/** Nombre corto para mostrar una pieza en listas y títulos. */
export function tituloRegistro(r: Registro): string {
  switch (r.perfil) {
    case 'biologico':
    case 'paleontologico':
      return r.dwc.scientificName ? nombreCanonico(r.dwc.scientificName) : (r.dwc.verbatimIdentification ?? 'Sin identificar');
    case 'geologico':
      return r.muestra.nombre ?? 'Muestra sin nombre';
    case 'cultural':
      return r.dc.title ?? r.dc.type ?? 'Objeto sin nombre';
  }
}

export function subtituloRegistro(r: Registro): string {
  const partes = [ETIQUETAS_PERFIL[r.perfil]];
  if (r.coleccion?.nombre) partes.push(r.coleccion.nombre);
  return partes.join(' · ');
}

/** "hace 5 minutos", "ayer", "12/11/2026". */
export function fechaRelativa(iso: string, ahora = new Date()): string {
  const d = new Date(iso);
  const min = Math.round((ahora.getTime() - d.getTime()) / 60000);
  if (min < 1) return 'hace un momento';
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  if (h < 48) return 'ayer';
  return d.toLocaleDateString('es');
}
