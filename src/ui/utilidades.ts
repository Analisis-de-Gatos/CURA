import { ETIQUETAS_PERFIL, nombreCanonico, type EstadoRevision, type Registro } from '../schema/index.ts';

export const ETIQUETAS_ESTADO: Record<EstadoRevision, string> = {
  borrador: 'Borrador',
  en_revision: 'En revisión',
  devuelto: 'Devuelta',
  aprobado: 'Aprobada',
  exportado: 'Exportada',
};

/** Siglas curatoriales de gabinete (sin emojis, estilo sello de cajón). */
export const SIGLA_PERFIL: Record<Registro['perfil'], string> = {
  biologico: 'BIO',
  paleontologico: 'PAL',
  geologico: 'GEO',
  cultural: 'ART',
};

/** Alias de compatibilidad si algún módulo externo lo importa. */
export const ICONO_PERFIL = SIGLA_PERFIL;

export const ESTILO_SIGLA_PERFIL: Record<Registro['perfil'], string> = {
  biologico: 'bg-[#1F6E5C] text-marfil border-[#18594A]',
  paleontologico: 'bg-[#C4831D] text-marfil border-[#A76E15]',
  geologico: 'bg-[#1A506D] text-marfil border-[#143F57]',
  cultural: 'bg-[#C4674F] text-marfil border-[#A8533E]',
};

/** Indica si el título corresponde a un nombre científico que conviene mostrar en cursiva editorial. */
export function esNombreCientifico(r: Registro): boolean {
  return (r.perfil === 'biologico' || r.perfil === 'paleontologico') && Boolean(r.dwc.scientificName);
}

/** Nombre corto para mostrar una pieza en listas y títulos. */
export function tituloRegistro(r: Registro): string {
  switch (r.perfil) {
    case 'biologico':
    case 'paleontologico':
      return r.dwc.scientificName ? nombreCanonico(r.dwc.scientificName) : (r.dwc.verbatimIdentification ?? 'Sin identificar');
    case 'geologico':
      return r.muestra.nombre ?? 'Muestra sin nombre';
    case 'cultural':
      return r.dc.title ?? r.dc.type ?? 'Obra o pieza sin título';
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
