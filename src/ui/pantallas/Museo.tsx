/**
 * Pantalla «Museo»: datos del museo, respaldo y restauración, y piezas de demostración.
 * Los datos viven solo en este navegador: el respaldo es la única copia de seguridad.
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
      <Encabezado titulo="Museo">Datos del museo, copias de seguridad y piezas de demostración.</Encabezado>
      <Respaldo config={config} />
      <section className="space-y-3">
        <h2 className="text-xl font-bold">Datos del museo</h2>
        <PrimerUso configuracionActual={config} />
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-bold">Piezas de demostración</h2>
        <p className="text-tinta/70">Para probar la herramienta o enseñarla. Las muestras reales son de otras instituciones.</p>
        <CargarMuestras />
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
      setMensaje({ tipo: 'exito', texto: 'Respaldo descargado. Guárdalo fuera de este dispositivo (memoria USB, correo, nube).' });
    } catch (e) {
      setMensaje({ tipo: 'error', texto: e instanceof Error ? e.message : 'No se pudo crear el respaldo.' });
    } finally {
      setTrabajando(false);
    }
  }

  return (
    <Tarjeta className="space-y-4">
      <h2 className="text-lg font-bold">Copia de seguridad</h2>
      <p className="text-sm text-tinta/80">
        Todo se guarda <strong>solo en este navegador</strong>. Si se borran sus datos o cambias de dispositivo, se pierde. Descarga un respaldo al terminar cada jornada.
      </p>
      <p className={`text-sm font-semibold ${ultimo ? 'text-tinta/70' : 'text-coral'}`}>
        {ultimo ? `Último respaldo: ${fechaRelativa(ultimo)}` : '⚠️ Todavía no has descargado ningún respaldo.'}
      </p>
      <Boton className="w-full" disabled={trabajando} onClick={() => void descargar()}>⬇ Descargar respaldo</Boton>

      <details className="rounded-xl bg-crema/60 p-3">
        <summary className="cursor-pointer font-semibold">Restaurar un respaldo</summary>
        <div className="mt-3"><RestaurarRespaldo /></div>
      </details>

      {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}
    </Tarjeta>
  );
}
