/** Carga de conjuntos de demostración (ficticios y muestras reales curadas por el equipo). */
import { useState } from 'react';
import { precargarRegistrosJson } from '../../db/database.ts';
import { MUESTRAS } from '../datos-demo.ts';
import { Boton } from './basicos.tsx';

export function CargarMuestras() {
  const [resultado, setResultado] = useState<Record<string, string>>({});
  async function cargar(id: string) {
    const m = MUESTRAS.find((x) => x.id === id);
    if (!m) return;
    const r = await precargarRegistrosJson(m.registros());
    setResultado((x) => ({
      ...x,
      [id]: `✅ ${r.importados} piezas cargadas` + (r.rechazados.length ? ` (${r.rechazados.length} no válidas se omitieron)` : '') + '.',
    }));
  }
  return (
    <ul className="space-y-3">
      {MUESTRAS.map((m) => (
        <li key={m.id} className="space-y-2 rounded-xl bg-white p-4 ring-1 ring-tinta/10">
          <p className="font-semibold">{m.titulo}</p>
          <p className="text-sm text-tinta/70">{m.descripcion}</p>
          <Boton variante="secundario" onClick={() => void cargar(m.id)}>Cargar</Boton>
          {resultado[m.id] && <p className="text-sm font-semibold">{resultado[m.id]}</p>}
        </li>
      ))}
    </ul>
  );
}
