/**
 * Estructura general «Herbario de Gabinete»:
 * cabecera petrol con sombreado de vitrina, indicador offline y navegación
 * con ancho adaptativo (max-w-5xl en catálogo, exportación y transcripción).
 */
import { useLiveQuery } from 'dexie-react-hooks';
import type { ReactNode } from 'react';
import { obtenerConfiguracionActiva } from '../db/database.ts';
import { AvisoActualizacion, IndicadorConexion } from './componentes/AvisoConexion.tsx';
import { useRuta, type Ruta } from './navegacion.ts';
import { Ayuda } from './pantallas/Ayuda.tsx';
import { Exportar } from './pantallas/Exportar.tsx';
import { Inicio } from './pantallas/Inicio.tsx';
import { Museo } from './pantallas/Museo.tsx';
import { Pieza } from './pantallas/Pieza.tsx';
import { PrimerUso } from './pantallas/PrimerUso.tsx';

function IconoNav({ ruta }: { ruta: Ruta['pantalla'] }): ReactNode {
  const props = {
    width: 17,
    height: 17,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };
  switch (ruta) {
    case 'inicio':
      return (
        <svg {...props}>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M3 10h18" />
          <path d="M9 15h6" />
        </svg>
      );
    case 'exportar':
      return (
        <svg {...props}>
          <path d="M12 3v12" />
          <path d="m7 10 5 5 5-5" />
          <path d="M5 20h14" />
        </svg>
      );
    case 'ayuda':
      return (
        <svg {...props}>
          <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v18H6.5A2.5 2.5 0 0 1 4 18.5z" />
          <path d="M8 7h8" />
          <path d="M8 11h6" />
        </svg>
      );
    case 'configuracion':
      return (
        <svg {...props}>
          <path d="M3 21h18" />
          <path d="M5 21V9" />
          <path d="M19 21V9" />
          <path d="M9 21v-8" />
          <path d="M15 21v-8" />
          <path d="M2 9l10-6 10 6" />
        </svg>
      );
    default:
      return null;
  }
}

const MENU: { ruta: Ruta['pantalla']; texto: string }[] = [
  { ruta: 'inicio', texto: 'Piezas' },
  { ruta: 'exportar', texto: 'Exportar' },
  { ruta: 'ayuda', texto: 'Guía' },
  { ruta: 'configuracion', texto: 'Museo' },
];

export function App() {
  const ruta = useRuta();
  const config = useLiveQuery(obtenerConfiguracionActiva, [], null);

  if (config === null) {
    return (
      <div className="grid min-h-dvh place-items-center bg-papel font-mono text-xs uppercase tracking-[0.14em] text-tinta-suave">
        Abriendo gabinete…
      </div>
    );
  }

  const esAncha =
    ruta.pantalla === 'inicio' ||
    ruta.pantalla === 'exportar' ||
    (ruta.pantalla === 'pieza' && (ruta.paso === 'ficha' || ruta.paso === 'datos'));
  const anchoContenido = esAncha ? 'max-w-5xl' : 'max-w-3xl';

  return (
    <div className="min-h-dvh overflow-x-clip pb-24 sm:pb-14">
      <header className="cabecera-gabinete sticky top-0 z-20 border-b border-papel/10 text-papel">
        <div className="mx-auto flex max-w-5xl items-center gap-3.5 px-4 py-3 sm:px-6">
          <a href="#/inicio" className="group flex min-w-0 flex-1 items-center gap-3 focus-visible:rounded-lg">
            <img
              src="./icono.svg"
              alt=""
              className="size-9 shrink-0 rounded-lg shadow-[0_2px_8px_rgba(0,0,0,0.28)] ring-1 ring-papel/20 transition-transform duration-150 group-active:scale-95"
            />
            <div className="min-w-0">
              <p className="truncate text-[17px] font-semibold leading-tight tracking-[-0.015em] text-papel">
                {config?.institucion.nombre ?? 'Del cajón al dato abierto'}
              </p>
              <p className="truncate font-mono text-[10.5px] uppercase tracking-[0.12em] text-papel/70">
                {config
                  ? `${config.institucion.codigo} · Del cajón al dato abierto`
                  : 'Patrimonio científico y cultural · Wikimedia'}
              </p>
            </div>
          </a>

          {config && (
            <nav aria-label="Principal" className="hidden items-center gap-1 rounded-xl bg-papel/8 p-1 ring-1 ring-papel/12 md:flex">
              {MENU.map((m) => {
                const esActiva = activa(ruta, m.ruta);
                return (
                  <a
                    key={m.ruta}
                    href={`#/${m.ruta}`}
                    aria-current={esActiva ? 'page' : undefined}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-[background-color,color,box-shadow,transform] duration-150 active:scale-[0.97] ${
                      esActiva
                        ? 'bg-papel text-tinta shadow-[0_1px_3px_rgba(0,0,0,0.22)]'
                        : 'text-papel/75 hover:bg-papel/10 hover:text-papel'
                    }`}
                  >
                    <IconoNav ruta={m.ruta} />
                    <span>{m.texto}</span>
                  </a>
                );
              })}
            </nav>
          )}

          <IndicadorConexion />
        </div>

        {/* Navegación secundaria para tabletas medianas (sm..md) */}
        {config && (
          <nav aria-label="Navegación" className="hidden border-t border-papel/10 sm:block md:hidden">
            <div className="mx-auto flex max-w-5xl items-center gap-1 px-4 sm:px-6">
              {MENU.map((m) => {
                const esActiva = activa(ruta, m.ruta);
                return (
                  <a
                    key={m.ruta}
                    href={`#/${m.ruta}`}
                    aria-current={esActiva ? 'page' : undefined}
                    className={`relative inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium transition-colors duration-150 ${
                      esActiva ? 'text-papel' : 'text-papel/65 hover:text-papel'
                    }`}
                  >
                    <IconoNav ruta={m.ruta} />
                    <span>{m.texto}</span>
                    {esActiva && <span aria-hidden className="absolute inset-x-2 bottom-0 h-[2.5px] rounded-t bg-ambar" />}
                  </a>
                );
              })}
            </div>
          </nav>
        )}
      </header>

      <main className={`mx-auto ${anchoContenido} px-4 py-6 transition-[max-width] duration-200 sm:px-6 sm:py-8`}>
        <div key={clavePantalla(ruta)} className="animar-paso">
          {!config ? <PrimerUso /> : <Contenido ruta={ruta} config={config} />}
        </div>
      </main>

      {config && (
        <nav
          aria-label="Principal"
          className="fixed inset-x-0 bottom-0 z-20 border-t border-borde bg-marfil/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_18px_-8px_rgba(20,45,53,0.16)] backdrop-blur-md sm:hidden"
        >
          <ul className="grid grid-cols-4">
            {MENU.map((m) => {
              const esActiva = activa(ruta, m.ruta);
              return (
                <li key={m.ruta}>
                  <a
                    href={`#/${m.ruta}`}
                    aria-current={esActiva ? 'page' : undefined}
                    className={`relative flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors duration-150 active:scale-[0.96] ${
                      esActiva ? 'text-herbario' : 'text-tinta-suave hover:text-tinta'
                    }`}
                  >
                    {esActiva && (
                      <span aria-hidden className="absolute inset-x-4 top-0 h-[2.5px] rounded-b bg-herbario" />
                    )}
                    <IconoNav ruta={m.ruta} />
                    <span>{m.texto}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
      <AvisoActualizacion />
    </div>
  );
}

function clavePantalla(ruta: Ruta): string {
  return ruta.pantalla === 'pieza' ? `pieza-${ruta.id}` : ruta.pantalla;
}

function activa(ruta: Ruta, pantalla: Ruta['pantalla']): boolean {
  return ruta.pantalla === pantalla || (pantalla === 'inicio' && ruta.pantalla === 'pieza');
}

function Contenido({
  ruta,
  config,
}: {
  ruta: Ruta;
  config: NonNullable<Awaited<ReturnType<typeof obtenerConfiguracionActiva>>>;
}) {
  switch (ruta.pantalla) {
    case 'pieza':
      return <Pieza id={ruta.id} paso={ruta.paso} config={config} />;
    case 'configuracion':
      return <Museo config={config} />;
    case 'exportar':
      return <Exportar />;
    case 'ayuda':
      return <Ayuda />;
    case 'inicio':
      return <Inicio config={config} />;
  }
}
