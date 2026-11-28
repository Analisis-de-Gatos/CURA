/** Carga de conjuntos de demostración (ficticios y muestras reales curadas por el equipo). */
import { useState } from 'react';
import { precargarRegistrosJson } from '../../db/database.ts';
import { MUESTRAS, urlImagenMuestraLocal } from '../datos-demo.ts';
import { Boton } from './basicos.tsx';

const ETIQUETA_MUESTRA: Record<string, { texto: string; clase: string }> = {
  ejemplos: { texto: 'PRUEBA GUIADA', clase: 'border-ambar-borde bg-ambar-claro text-ambar-tinta' },
  'gbif-ve': { texto: 'BIOLOGÍA · GBIF VE', clase: 'border-herbario-borde bg-herbario-claro text-herbario' },
  'cultural-ve': { texto: 'ARTE 2D · GAN VE', clase: 'border-terracota-borde bg-terracota-claro text-terracota' },
};

export function CargarMuestras() {
  const [resultado, setResultado] = useState<Record<string, string>>({});
  const [cargando, setCargando] = useState<string>();

  async function cargar(id: string) {
    const m = MUESTRAS.find((x) => x.id === id);
    if (!m) return;
    setCargando(id);
    try {
      const r = await precargarRegistrosJson(m.registros(), async (archivoId) => {
        const url = urlImagenMuestraLocal(archivoId);
        if (!url) return undefined;
        try {
          const resp = await fetch(url);
          if (!resp.ok) return undefined;
          return await resp.blob();
        } catch {
          return undefined;
        }
      });
      const textoFotos = r.imagenesCargadas > 0 ? ` y ${r.imagenesCargadas} fotos` : '';
      setResultado((x) => ({
        ...x,
        [id]:
          `${r.importados} piezas${textoFotos} cargadas` +
          (r.rechazados.length ? ` (${r.rechazados.length} no válidas omitidas)` : '') +
          '.',
      }));
    } finally {
      setCargando(undefined);
    }
  }

  return (
    <ul className="grid gap-3">
      {MUESTRAS.map((m) => {
        const meta = ETIQUETA_MUESTRA[m.id] ?? {
          texto: 'MUESTRA',
          clase: 'border-borde bg-archivo text-tinta-suave',
        };
        return (
          <li
            key={m.id}
            className="ficha-gabinete flex flex-col justify-between gap-3.5 rounded-xl p-4 sm:flex-row sm:items-center"
          >
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-serif text-lg font-medium leading-snug text-tinta">{m.titulo}</p>
                <span className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold tracking-[0.06em] ${meta.clase}`}>
                  {meta.texto}
                </span>
              </div>
              <p className="text-sm leading-relaxed text-tinta-suave">{m.descripcion}</p>
              {resultado[m.id] && (
                <p className="animar-veredicto pt-0.5 font-mono text-xs font-semibold text-herbario">
                  {resultado[m.id]}
                </p>
              )}
            </div>
            <Boton
              variante="secundario"
              className="shrink-0 sm:self-center"
              disabled={cargando === m.id}
              onClick={() => void cargar(m.id)}
            >
              {cargando === m.id ? 'Cargando…' : 'Cargar muestra'}
            </Boton>
          </li>
        );
      })}
    </ul>
  );
}
