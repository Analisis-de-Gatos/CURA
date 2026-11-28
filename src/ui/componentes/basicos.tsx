/**
 * Componentes base de la identidad «Herbario de Gabinete».
 * Superficies con profundidad física, botones táctiles (scale 0.97 al pulsar),
 * áreas táctiles >= 44px y cero ruido visual (sin emojis ni kickers decorativos).
 */
import { useId, type ButtonHTMLAttributes, type ReactNode } from 'react';
import type { EstadoRevision, Registro } from '../../schema/index.ts';
import { ESTILO_SIGLA_PERFIL, ETIQUETAS_ESTADO, SIGLA_PERFIL, humanizarErrorCampo } from '../utilidades.ts';

type VarianteBoton = 'principal' | 'secundario' | 'peligro' | 'enlace' | 'enlacePeligro';

const ESTILO_BOTON: Record<VarianteBoton, string> = {
  principal: 'btn-tactil-principal text-marfil',
  secundario: 'btn-tactil-secundario text-tinta',
  peligro:
    'btn-tactil-peligro bg-terracota-claro text-terracota border border-terracota-borde hover:bg-terracota hover:text-marfil hover:border-terracota',
  enlace:
    'text-herbario underline decoration-herbario/45 underline-offset-4 transition-colors duration-150 hover:text-tinta hover:decoration-tinta',
  enlacePeligro:
    'text-terracota underline decoration-terracota/45 underline-offset-4 transition-colors duration-150 hover:text-tinta hover:decoration-tinta',
};

export function Boton({
  variante = 'principal',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: VarianteBoton }) {
  const base =
    variante === 'enlace' || variante === 'enlacePeligro'
      ? 'inline-flex min-h-11 items-center justify-center px-1 text-sm font-semibold'
      : 'inline-flex min-h-12 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold tracking-[0.005em]';
  return (
    <button
      type="button"
      className={`${base} ${ESTILO_BOTON[variante]} cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 ${className}`}
      {...props}
    />
  );
}

export function Tarjeta({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`ficha-gabinete rounded-xl p-5 sm:p-6 ${className}`}>{children}</section>;
}

type TipoAviso = 'info' | 'exito' | 'alerta' | 'error';
const ESTILO_AVISO: Record<TipoAviso, { caja: string; sello: string; marca: string }> = {
  info: {
    caja: 'bg-exportar-claro/85 border-exportar-borde text-tinta',
    sello: 'bg-exportar text-marfil',
    marca: 'NOTA',
  },
  exito: {
    caja: 'bg-herbario-claro/85 border-herbario-borde text-tinta',
    sello: 'bg-herbario text-marfil',
    marca: 'LISTO',
  },
  alerta: {
    caja: 'bg-ambar-claro/90 border-ambar-borde text-tinta',
    sello: 'bg-ambar text-tinta',
    marca: 'AVISO',
  },
  error: {
    caja: 'bg-terracota-claro/90 border-terracota-borde text-tinta',
    sello: 'bg-terracota text-marfil',
    marca: 'REVISAR',
  },
};

export function Aviso({ tipo = 'info', titulo, children }: { tipo?: TipoAviso; titulo?: string; children?: ReactNode }) {
  const e = ESTILO_AVISO[tipo];
  return (
    <div
      role={tipo === 'error' ? 'alert' : 'status'}
      className={`animar-veredicto rounded-xl border px-4 py-3.5 shadow-[0_1px_2px_rgba(20,45,53,0.04)] ${e.caja}`}
    >
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`inline-flex rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-[0.1em] ${e.sello}`}>
            {e.marca}
          </span>
          {titulo && <p className="text-sm font-bold leading-snug text-tinta">{titulo}</p>}
        </div>
        {children && (
          <div className="min-w-0 break-words text-sm leading-relaxed text-tinta-suave [overflow-wrap:anywhere]">
            {children}
          </div>
        )}
      </div>
    </div>
  );
}

interface PropsCampo {
  etiqueta: string;
  codigoTecnico?: string;
  ayuda?: string;
  error?: string;
  obligatorio?: boolean;
  children: (props: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) => ReactNode;
}

/** Envoltorio de control editorial: etiqueta humana, código opcional en monospace, ayuda y error. */
export function Campo({ etiqueta, codigoTecnico, ayuda, error, obligatorio, children }: PropsCampo) {
  const id = useId();
  const idAyuda = ayuda ? `${id}-ayuda` : undefined;
  const idError = error ? `${id}-error` : undefined;
  const describedBy = [idAyuda, idError].filter(Boolean).join(' ') || undefined;
  const errorLegible = error ? humanizarErrorCampo(error) : undefined;
  return (
    <div className="min-w-0 space-y-1.5">
      <label htmlFor={id} className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm font-semibold text-tinta">
        <span>
          {etiqueta}
          {obligatorio && (
            <span className="ml-1 font-mono text-terracota" aria-label="obligatorio">
              *
            </span>
          )}
        </span>
        {codigoTecnico && (
          <span className="font-mono text-[11px] font-normal text-tinta-suave/80">{codigoTecnico}</span>
        )}
      </label>
      {ayuda && (
        <p id={idAyuda} className="break-words text-[13px] leading-snug text-tinta-suave">
          {ayuda}
        </p>
      )}
      {children({
        id,
        ...(describedBy ? { 'aria-describedby': describedBy } : {}),
        ...(errorLegible ? { 'aria-invalid': true } : {}),
      })}
      {errorLegible && (
        <p id={idError} className="break-words text-[13px] font-medium leading-snug text-terracota [overflow-wrap:anywhere]">
          {errorLegible}
        </p>
      )}
    </div>
  );
}

export const CLASE_ENTRADA =
  'w-full min-h-12 rounded-lg border border-borde-fuerte/80 bg-papel/65 px-3.5 py-2.5 text-[15px] text-tinta shadow-[inset_0_1px_2px_rgba(20,45,53,0.04)] placeholder:text-tinta-suave/60 transition-[background-color,border-color,box-shadow] duration-150 focus:border-herbario focus:bg-marfil focus:outline-none focus:ring-[3px] focus:ring-herbario/15 aria-[invalid=true]:border-terracota aria-[invalid=true]:bg-terracota-claro/40 aria-[invalid=true]:focus:ring-terracota/15';

const COLOR_ESTADO: Record<EstadoRevision, { caja: string; punto: string }> = {
  borrador: { caja: 'bg-ambar-claro text-ambar-tinta border-ambar-borde', punto: 'bg-ambar' },
  en_revision: { caja: 'bg-archivo text-tinta border-borde-fuerte', punto: 'bg-tinta-suave' },
  devuelto: { caja: 'bg-terracota-claro text-terracota border-terracota-borde', punto: 'bg-terracota' },
  aprobado: { caja: 'bg-herbario-claro text-herbario border-herbario-borde', punto: 'bg-[#18A96B]' },
  exportado: { caja: 'bg-exportar-claro text-exportar border-exportar-borde', punto: 'bg-exportar' },
};

export function EtiquetaEstado({ estado, animado = false }: { estado: EstadoRevision; animado?: boolean }) {
  const c = COLOR_ESTADO[estado];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold tracking-[0.01em] ${c.caja} ${
        animado ? 'animar-sello' : ''
      }`}
    >
      <span aria-hidden className={`size-2 rounded-full ${c.punto}`} />
      {ETIQUETAS_ESTADO[estado]}
    </span>
  );
}

export function SelloPerfil({ perfil, tamano = 'md' }: { perfil: Registro['perfil']; tamano?: 'sm' | 'md' | 'lg' }) {
  const dim =
    tamano === 'lg'
      ? 'size-14 text-sm rounded-xl'
      : tamano === 'sm'
        ? 'h-6 px-2 text-[10.5px] rounded-md'
        : 'size-12 text-xs rounded-lg';
  return (
    <span
      aria-hidden
      className={`inline-grid shrink-0 place-items-center border font-sans font-bold tracking-[0.06em] shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_2px_6px_-2px_rgba(20,45,53,0.22)] ${dim} ${ESTILO_SIGLA_PERFIL[perfil]}`}
    >
      {SIGLA_PERFIL[perfil]}
    </span>
  );
}

export function Encabezado({
  titulo,
  children,
}: {
  titulo: string;
  sobretitulo?: string;
  children?: ReactNode;
}) {
  return (
    <header className="mb-2 space-y-1.5">
      <h1 className="text-3xl font-bold tracking-[-0.025em] text-tinta sm:text-[34px] sm:leading-[1.12]">
        {titulo}
      </h1>
      {children && <p className="max-w-2xl text-[15px] leading-relaxed text-tinta-suave">{children}</p>}
    </header>
  );
}
