/**
 * Estructura general «Herbario de Gabinete»:
 * cabecera petrol con botón rápido de letra grande (A+), indicador offline,
 * modal único de términos y privacidad al primer ingreso, y ancho cómodo en PC.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState, type ReactNode } from 'react';
import { obtenerConfiguracionActiva } from '../db/database.ts';
import { procesarCallbackOAuthSiExiste } from '../wikimedia/index.ts';
import { AvisoActualizacion, IndicadorConexion } from './componentes/AvisoConexion.tsx';
import {
  ModalTerminos,
  obtenerFechaAceptacionTerminos,
} from './componentes/ModalTerminos.tsx';
import { navegar, useRuta, type Ruta } from './navegacion.ts';
import { Ayuda } from './pantallas/Ayuda.tsx';
import { Exportar, type AvisoOAuth } from './pantallas/Exportar.tsx';
import { Inicio } from './pantallas/Inicio.tsx';
import { Museo } from './pantallas/Museo.tsx';
import { Pieza } from './pantallas/Pieza.tsx';
import { PrimerUso } from './pantallas/PrimerUso.tsx';

const CLAVE_NIVEL_LETRA = 'museo:nivel_letra:v1';
const CLAVE_LETRA_GRANDE_LEGADO = 'museo:letra_grande:v1';
const NIVEL_LETRA_MIN = -2;
const NIVEL_LETRA_MAX = 3;
const FACTORES_LETRA: Record<number, number> = {
  [-2]: 0.85,
  [-1]: 0.92,
  0: 1,
  1: 1.12,
  2: 1.24,
  3: 1.36,
};

function leerNivelLetra(): number {
  try {
    const guardado = localStorage.getItem(CLAVE_NIVEL_LETRA);
    if (guardado !== null) {
      const n = Number(guardado);
      if (Number.isInteger(n) && n >= NIVEL_LETRA_MIN && n <= NIVEL_LETRA_MAX) return n;
    }
    return localStorage.getItem(CLAVE_LETRA_GRANDE_LEGADO) === '1' ? 1 : 0;
  } catch {
    return 0;
  }
}

function IconoNav({ ruta }: { ruta: Ruta['pantalla'] }): ReactNode {
  const props = {
    width: 18,
    height: 18,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.9,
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
  const [avisoOAuth, setAvisoOAuth] = useState<AvisoOAuth>();
  const [nivelLetra, setNivelLetra] = useState<number>(leerNivelLetra);
  const [fechaTerminos, setFechaTerminos] = useState<string | null>(obtenerFechaAceptacionTerminos);
  const [viendoTerminos, setViendoTerminos] = useState(false);

  useEffect(() => {
    const raiz = document.documentElement;
    const factor = FACTORES_LETRA[nivelLetra] ?? 1;
    raiz.style.setProperty('--factor-letra', String(factor));
    raiz.removeAttribute('data-letra-grande');
    try {
      localStorage.setItem(CLAVE_NIVEL_LETRA, String(nivelLetra));
    } catch {
      // Ignorar si el almacenamiento está restringido.
    }
  }, [nivelLetra]);

  useEffect(() => {
    void procesarCallbackOAuthSiExiste().then((res) => {
      if (!res.manejado) return;
      if (res.sesion) {
        setAvisoOAuth({
          tipo: 'exito',
          texto: `Sesión iniciada como ${res.sesion.usuario}. Por seguridad, se cerrará automáticamente al cerrar esta pestaña.`,
        });
      } else if (res.error) {
        setAvisoOAuth({ tipo: 'error', texto: res.error });
      }
      navegar({ pantalla: 'exportar' });
    });
  }, []);

  if (config === null) {
    return (
      <div className="grid min-h-dvh place-items-center bg-papel font-mono text-sm uppercase tracking-[0.14em] text-tinta-suave">
        Abriendo gabinete…
      </div>
    );
  }

  const esFicha = ruta.pantalla === 'pieza' && ruta.paso === 'ficha';
  const esAncha =
    ruta.pantalla === 'inicio' ||
    ruta.pantalla === 'exportar' ||
    (ruta.pantalla === 'pieza' && (ruta.paso === 'ficha' || ruta.paso === 'datos'));
  const anchoContenido = esFicha ? 'max-w-[84rem]' : esAncha ? 'max-w-6xl' : 'max-w-4xl';
  const debeAceptarTerminos = !fechaTerminos;

  return (
    <div className="min-h-dvh overflow-x-clip pb-[calc(5.25rem+env(safe-area-inset-bottom,0px))] sm:pb-12">
      <header className="cabecera-gabinete sticky top-0 z-20 border-b border-papel/15 text-papel">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6">
          <a href="#/inicio" className="group flex min-w-0 flex-1 items-center gap-3 focus-visible:rounded-lg">
            <img
              src="./icono.svg"
              alt="CURA"
              className="size-10 shrink-0 rounded-lg shadow-[0_2px_8px_rgba(0,0,0,0.28)] ring-1 ring-papel/25 transition-transform duration-150 group-active:scale-95"
            />
            <div className="min-w-0">
              <p className="truncate text-base font-bold leading-tight tracking-[0.02em] text-papel">
                CURA
              </p>
              <p className="truncate font-mono text-xs uppercase tracking-[0.08em] text-papel/85">
                {config
                  ? `${config.institucion.codigo} · ${config.institucion.nombre}`
                  : 'Cultura y Registro Abierto'}
              </p>
            </div>
          </a>

          {config && (
            <nav aria-label="Principal" className="hidden items-center gap-1 rounded-xl bg-papel/10 p-1 ring-1 ring-papel/15 md:flex">
              {MENU.map((m) => {
                const esActiva = activa(ruta, m.ruta);
                return (
                  <a
                    key={m.ruta}
                    href={`#/${m.ruta}`}
                    aria-current={esActiva ? 'page' : undefined}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition-[background-color,color,box-shadow,transform] duration-150 active:scale-[0.97] ${
                      esActiva
                        ? 'bg-papel text-tinta shadow-[0_1px_3px_rgba(0,0,0,0.22)]'
                        : 'text-papel/90 hover:bg-papel/12 hover:text-papel'
                    }`}
                  >
                    <IconoNav ruta={m.ruta} />
                    <span>{m.texto}</span>
                  </a>
                );
              })}
            </nav>
          )}

          {/* Controles compactos de tamaño de letra (A− / A+) con límites razonables */}
          <div
            role="group"
            aria-label="Tamaño de letra"
            className="inline-flex shrink-0 items-center overflow-hidden rounded-lg border border-papel/25 bg-papel/10"
          >
            <button
              type="button"
              aria-label="Reducir tamaño de letra"
              title="Reducir tamaño de letra"
              disabled={nivelLetra <= NIVEL_LETRA_MIN}
              onClick={() => setNivelLetra((n) => Math.max(NIVEL_LETRA_MIN, n - 1))}
              className="inline-flex min-h-10 min-w-10 cursor-pointer items-center justify-center px-2.5 text-sm font-bold text-papel transition-[background-color,color,opacity] duration-150 hover:bg-papel/20 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
            >
              A−
            </button>
            <span aria-hidden className="h-5 w-px bg-papel/20" />
            <button
              type="button"
              aria-label="Aumentar tamaño de letra"
              title="Aumentar tamaño de letra"
              disabled={nivelLetra >= NIVEL_LETRA_MAX}
              onClick={() => setNivelLetra((n) => Math.min(NIVEL_LETRA_MAX, n + 1))}
              className="inline-flex min-h-10 min-w-10 cursor-pointer items-center justify-center px-2.5 text-sm font-bold text-papel transition-[background-color,color,opacity] duration-150 hover:bg-papel/20 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
            >
              A+
            </button>
          </div>

          <IndicadorConexion />
        </div>

        {/* Navegación secundaria para tabletas medianas (sm..md) */}
        {config && (
          <nav aria-label="Navegación" className="hidden border-t border-papel/15 sm:block md:hidden">
            <div className="mx-auto flex max-w-6xl items-center gap-1 px-4 sm:px-6">
              {MENU.map((m) => {
                const esActiva = activa(ruta, m.ruta);
                return (
                  <a
                    key={m.ruta}
                    href={`#/${m.ruta}`}
                    aria-current={esActiva ? 'page' : undefined}
                    className={`relative inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium transition-colors duration-150 ${
                      esActiva ? 'text-papel' : 'text-papel/85 hover:text-papel'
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

      <main className={`mx-auto min-w-0 ${anchoContenido} px-4 py-6 transition-[max-width] duration-200 sm:px-6 sm:py-8`}>
        <div key={clavePantalla(ruta)} className="animar-paso min-w-0">
          {!config ? (
            <PrimerUso />
          ) : (
            <Contenido
              ruta={ruta}
              config={config}
              avisoOAuth={avisoOAuth}
              onDescartarAvisoOAuth={() => setAvisoOAuth(undefined)}
              onAbrirTerminos={() => setViendoTerminos(true)}
            />
          )}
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
                    className={`relative flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-semibold transition-colors duration-150 active:scale-[0.96] ${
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

      {/* Pop-up formal de términos, privacidad y seguridad: obligatorio 1 sola vez al entrar, consultable luego desde Guía */}
      <ModalTerminos
        abierto={debeAceptarTerminos || viendoTerminos}
        obligatorio={debeAceptarTerminos}
        fechaAceptacion={fechaTerminos}
        onAceptar={(fecha) => {
          setFechaTerminos(fecha);
          setViendoTerminos(false);
        }}
        onCerrar={() => setViendoTerminos(false)}
      />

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
  avisoOAuth,
  onDescartarAvisoOAuth,
  onAbrirTerminos,
}: {
  ruta: Ruta;
  config: NonNullable<Awaited<ReturnType<typeof obtenerConfiguracionActiva>>>;
  avisoOAuth?: AvisoOAuth;
  onDescartarAvisoOAuth: () => void;
  onAbrirTerminos: () => void;
}) {
  switch (ruta.pantalla) {
    case 'pieza':
      return <Pieza id={ruta.id} paso={ruta.paso} config={config} />;
    case 'configuracion':
      return <Museo config={config} />;
    case 'exportar':
      return <Exportar {...(avisoOAuth ? { avisoOAuth } : {})} onDescartarAvisoOAuth={onDescartarAvisoOAuth} />;
    case 'ayuda':
      return <Ayuda onAbrirTerminos={onAbrirTerminos} />;
    case 'inicio':
      return <Inicio config={config} />;
  }
}
