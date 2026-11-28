/**
 * Estructura general: encabezado con el museo y la conexión, contenido según
 * la ruta y navegación inferior (en el móvil) o superior (en pantallas grandes).
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { obtenerConfiguracionActiva } from '../db/database.ts';
import { AvisoActualizacion, IndicadorConexion } from './componentes/AvisoConexion.tsx';
import { useRuta, type Ruta } from './navegacion.ts';
import { Ayuda } from './pantallas/Ayuda.tsx';
import { Exportar } from './pantallas/Exportar.tsx';
import { Inicio } from './pantallas/Inicio.tsx';
import { Pieza } from './pantallas/Pieza.tsx';
import { Museo } from './pantallas/Museo.tsx';
import { PrimerUso } from './pantallas/PrimerUso.tsx';

const MENU: { ruta: Ruta['pantalla']; texto: string; icono: string }[] = [
  { ruta: 'inicio', texto: 'Piezas', icono: '🗂️' },
  { ruta: 'exportar', texto: 'Exportar', icono: '📤' },
  { ruta: 'ayuda', texto: 'Ayuda', icono: '❓' },
  { ruta: 'configuracion', texto: 'Museo', icono: '🏛️' },
];

export function App() {
  const ruta = useRuta();
  // `null` mientras carga; `undefined` si no hay configuración.
  const config = useLiveQuery(obtenerConfiguracionActiva, [], null);

  if (config === null) {
    return <div className="grid min-h-dvh place-items-center text-tinta/60">Cargando…</div>;
  }

  return (
    <div className="min-h-dvh pb-24 sm:pb-8">
      <header className="sticky top-0 z-10 bg-tinta text-crema shadow">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          <img src="./icono.svg" alt="" className="size-9" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold leading-tight">{config?.institucion.nombre ?? 'Del cajón al dato abierto'}</p>
            {config && <p className="text-xs text-crema/70">Del cajón al dato abierto</p>}
          </div>
          <IndicadorConexion />
        </div>
        {config && (
          <nav aria-label="Principal" className="mx-auto hidden max-w-3xl gap-1 px-4 pb-2 sm:flex">
            {MENU.map((m) => (
              <a
                key={m.ruta}
                href={`#/${m.ruta}`}
                aria-current={activa(ruta, m.ruta) ? 'page' : undefined}
                className={`rounded-lg px-3 py-2 text-sm font-semibold ${activa(ruta, m.ruta) ? 'bg-crema/15' : 'text-crema/80 hover:text-crema'}`}
              >
                {m.texto}
              </a>
            ))}
          </nav>
        )}
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6">
        {!config ? <PrimerUso /> : <Contenido ruta={ruta} config={config} />}
      </main>

      {config && (
        <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-10 border-t border-tinta/10 bg-white pb-[env(safe-area-inset-bottom)] sm:hidden">
          <ul className="grid grid-cols-4">
            {MENU.map((m) => (
              <li key={m.ruta}>
                <a
                  href={`#/${m.ruta}`}
                  aria-current={activa(ruta, m.ruta) ? 'page' : undefined}
                  className={`flex min-h-16 flex-col items-center justify-center text-xs font-semibold ${activa(ruta, m.ruta) ? 'text-turquesa' : 'text-tinta/70'}`}
                >
                  <span aria-hidden className="text-xl">{m.icono}</span>
                  {m.texto}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <AvisoActualizacion />
    </div>
  );
}

function activa(ruta: Ruta, pantalla: Ruta['pantalla']): boolean {
  return ruta.pantalla === pantalla || (pantalla === 'inicio' && ruta.pantalla === 'pieza');
}

function Contenido({ ruta, config }: { ruta: Ruta; config: NonNullable<Awaited<ReturnType<typeof obtenerConfiguracionActiva>>> }) {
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
