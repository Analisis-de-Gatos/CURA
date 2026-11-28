/**
 * Componentes básicos de la interfaz.
 * Pensados para el móvil y para personas sin formación técnica:
 * botones grandes (mínimo 48 px), etiquetas siempre visibles, ayuda en texto
 * y errores escritos en palabras, no solo en color.
 */
import { useId, type ButtonHTMLAttributes, type ReactNode } from 'react';
import type { EstadoRevision } from '../../schema/index.ts';
import { ETIQUETAS_ESTADO } from '../utilidades.ts';

type VarianteBoton = 'principal' | 'secundario' | 'peligro' | 'enlace' | 'enlacePeligro';

const ESTILO_BOTON: Record<VarianteBoton, string> = {
  principal: 'bg-tinta text-crema hover:bg-turquesa',
  secundario: 'bg-white text-tinta ring-2 ring-tinta/20 hover:ring-tinta/50',
  peligro: 'bg-white text-coral ring-2 ring-coral/40 hover:bg-coral hover:text-white',
  enlace: 'text-turquesa underline underline-offset-4 hover:text-tinta',
  enlacePeligro: 'text-coral underline underline-offset-4 hover:text-tinta',
};

export function Boton({
  variante = 'principal',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: VarianteBoton }) {
  const base = variante === 'enlace' || variante === 'enlacePeligro' ? 'min-h-12 px-1 font-semibold' : 'min-h-12 rounded-xl px-5 font-semibold shadow-sm';
  return (
    <button
      type="button"
      className={`${base} ${ESTILO_BOTON[variante]} transition disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      {...props}
    />
  );
}

export function Tarjeta({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl bg-white p-5 shadow-sm ring-1 ring-tinta/10 ${className}`}>{children}</section>;
}

type TipoAviso = 'info' | 'exito' | 'alerta' | 'error';
const ESTILO_AVISO: Record<TipoAviso, { clase: string; icono: string }> = {
  info: { clase: 'bg-turquesa/10 ring-turquesa/30', icono: 'ℹ️' },
  exito: { clase: 'bg-emerald-50 ring-emerald-300', icono: '✅' },
  alerta: { clase: 'bg-mostaza/20 ring-mostaza', icono: '⚠️' },
  error: { clase: 'bg-coral/10 ring-coral/40', icono: '❌' },
};

export function Aviso({ tipo = 'info', titulo, children }: { tipo?: TipoAviso; titulo?: string; children?: ReactNode }) {
  const e = ESTILO_AVISO[tipo];
  return (
    <div role={tipo === 'error' ? 'alert' : 'status'} className={`flex gap-3 rounded-xl p-4 ring-1 ${e.clase}`}>
      <span aria-hidden>{e.icono}</span>
      <div className="space-y-1">
        {titulo && <p className="font-semibold">{titulo}</p>}
        {children && <div className="text-sm leading-relaxed">{children}</div>}
      </div>
    </div>
  );
}

interface PropsCampo {
  etiqueta: string;
  ayuda?: string;
  error?: string;
  obligatorio?: boolean;
  children: (props: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) => ReactNode;
}

/** Envoltorio accesible de cualquier control: etiqueta, ayuda y error enlazados al campo. */
export function Campo({ etiqueta, ayuda, error, obligatorio, children }: PropsCampo) {
  const id = useId();
  const idAyuda = ayuda ? `${id}-ayuda` : undefined;
  const idError = error ? `${id}-error` : undefined;
  const describedBy = [idAyuda, idError].filter(Boolean).join(' ') || undefined;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block font-semibold">
        {etiqueta}
        {obligatorio && <span className="ml-1 text-coral" aria-label="obligatorio">*</span>}
      </label>
      {ayuda && (
        <p id={idAyuda} className="text-sm text-tinta/70">
          {ayuda}
        </p>
      )}
      {children({ id, ...(describedBy ? { 'aria-describedby': describedBy } : {}), ...(error ? { 'aria-invalid': true } : {}) })}
      {error && (
        <p id={idError} className="text-sm font-semibold text-coral">
          {error}
        </p>
      )}
    </div>
  );
}

export const CLASE_ENTRADA =
  'block w-full min-h-12 rounded-xl border-0 bg-crema/60 px-4 py-3 text-base ring-1 ring-tinta/20 placeholder:text-tinta/40 focus:bg-white focus:ring-2 focus:ring-turquesa aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-coral';

const COLOR_ESTADO: Record<EstadoRevision, string> = {
  borrador: 'bg-tinta/10 text-tinta',
  en_revision: 'bg-mostaza/30 text-tinta',
  devuelto: 'bg-coral/15 text-coral',
  aprobado: 'bg-emerald-100 text-emerald-800',
  exportado: 'bg-turquesa/15 text-turquesa',
};

export function EtiquetaEstado({ estado }: { estado: EstadoRevision }) {
  return (
    <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold ${COLOR_ESTADO[estado]}`}>
      {ETIQUETAS_ESTADO[estado]}
    </span>
  );
}

export function Encabezado({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <div className="mb-5 space-y-1">
      <h1 className="text-2xl font-bold leading-tight sm:text-3xl">{titulo}</h1>
      {children && <p className="text-tinta/70">{children}</p>}
    </div>
  );
}
