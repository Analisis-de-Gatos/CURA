/**
 * Pantalla «Museo»: copias de seguridad portátiles, muestras reales de demostración
 * y configuración institucional local.
 */
import { useState } from 'react';
import type { ConfiguracionMuseo } from '../../schema/index.ts';
import { exportarRespaldoCompleto } from '../../db/backup.ts';
import { descargarBlob } from '../../export/zipBuilder.ts';
import { Aviso, Boton, Encabezado, Tarjeta } from '../componentes/basicos.tsx';
import { CargarMuestras } from '../componentes/Muestras.tsx';
import { RestaurarRespaldo } from '../componentes/RestaurarRespaldo.tsx';
import { fechaRelativa } from '../utilidades.ts';
import { PrimerUso } from './PrimerUso.tsx';

const CLAVE_ULTIMO_RESPALDO = 'ultimoRespaldo';

export function Museo({ config }: { config: ConfiguracionMuseo }) {
  return (
    <div className="space-y-8">
      <Encabezado titulo="Museo y respaldos">
        Configuración local del gabinete ({config.institucion.codigo}), copias de seguridad portátiles y muestras de demostración.
      </Encabezado>

      <Respaldo config={config} />

      <section className="space-y-3">
        <div>
          <h2 className="font-serif text-2xl font-medium text-tinta">Piezas de demostración</h2>
          <p className="mt-1 text-sm text-tinta-suave">
            Muestras reales de biodiversidad y pintura venezolana para enseñar o evaluar el flujo completo.
          </p>
        </div>
        <CargarMuestras />
      </section>

      <section className="space-y-3">
        <h2 className="font-serif text-2xl font-medium text-tinta">Datos del museo</h2>
        <PrimerUso configuracionActual={config} />
      </section>
    </div>
  );
}

function Respaldo({ config }: { config: ConfiguracionMuseo }) {
  const [ultimo, setUltimo] = useState(() => localStorage.getItem(CLAVE_ULTIMO_RESPALDO));
  const [trabajando, setTrabajando] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: 'exito' | 'error' | 'alerta'; texto: string }>();

  async function descargar() {
    setTrabajando(true);
    setMensaje(undefined);
    try {
      const blob = await exportarRespaldoCompleto();
      const ahora = new Date().toISOString();
      descargarBlob(blob, `respaldo_${config.institucion.codigo}_${ahora.slice(0, 10)}.zip`);
      localStorage.setItem(CLAVE_ULTIMO_RESPALDO, ahora);
      setUltimo(ahora);
      setMensaje({
        tipo: 'exito',
        texto: 'Respaldo descargado. Guárdalo fuera de este dispositivo (memoria USB, correo o disco externo).',
      });
    } catch (e) {
      setMensaje({ tipo: 'error', texto: e instanceof Error ? e.message : 'No se pudo crear el respaldo.' });
    } finally {
      setTrabajando(false);
    }
  }

  return (
    <Tarjeta className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borde pb-2.5">
        <h2 className="font-serif text-xl font-medium text-tinta">Copia de seguridad portátil</h2>
        <span
          className={`rounded-full border px-2.5 py-1 font-mono text-[11px] font-semibold ${
            ultimo
              ? 'border-herbario-borde bg-herbario-claro text-herbario'
              : 'border-ambar-borde bg-ambar-claro text-ambar-tinta'
          }`}
        >
          {ultimo ? `Último respaldo: ${fechaRelativa(ultimo)}` : 'Sin respaldo todavía'}
        </span>
      </div>

      <p className="text-sm leading-relaxed text-tinta-suave">
        Todos los registros y fotos viven <strong className="text-tinta">únicamente en este navegador</strong>. Si se borran los datos del navegador o cambias de equipo, se pierden. Descarga un respaldo <code className="font-mono text-xs text-tinta">.zip</code> al cerrar cada jornada.
      </p>

      <Boton className="w-full sm:w-auto" disabled={trabajando} onClick={() => void descargar()}>
        {trabajando ? 'Generando respaldo…' : 'Descargar respaldo completo (.zip)'}
      </Boton>

      <details className="acordeon-gabinete group rounded-xl border border-borde bg-papel/75">
        <summary className="flex min-h-11 cursor-pointer items-center gap-2 px-3.5 py-2 text-sm font-semibold text-tinta">
          <span aria-hidden className="font-mono text-xs text-herbario transition-transform duration-200 group-open:rotate-90">
            ›
          </span>
          <span>Restaurar un respaldo desde archivo .zip</span>
        </summary>
        <div className="border-t border-borde p-4">
          <RestaurarRespaldo />
        </div>
      </details>

      {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}
    </Tarjeta>
  );
}
