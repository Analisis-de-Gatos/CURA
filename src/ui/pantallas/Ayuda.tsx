/** Guía curatorial breve dentro de la app. */
import { Encabezado, Tarjeta } from '../componentes/basicos.tsx';

const PASOS = [
  ['1', 'Seleccionar', 'Elige una muestra pequeña de especímenes u obras con fichas legibles y derechos compatibles para publicar.'],
  ['2', 'Registrar', 'Fotografía la pieza y su ficha en papel. Transcribe el texto original tal cual aparece, sin corregir abreviaturas.'],
  ['3', 'Normalizar', 'Ordena los campos en estándares abiertos (Darwin Core para colecciones naturales, Dublin Core para obras culturales).'],
  ['4', 'Revisar derechos', 'Responde el asistente por cada imagen. Los archivos restringidos se protegen en local y nunca entran al paquete ZIP.'],
  ['5', 'Exportar', 'Descarga el paquete .zip y sigue LEEME.txt: primero carga en Wikimedia Commons y después enlaza los ítems en Wikidata.'],
] as const;

export function Ayuda() {
  return (
    <div className="space-y-6">
      <Encabezado titulo="Cómo funciona el flujo">
        Del cajón físico del museo a Wikimedia Commons, Wikidata y GBIF en cinco pasos verificables.
      </Encabezado>

      <ol className="space-y-3">
        {PASOS.map(([numero, titulo, texto]) => (
          <li key={numero}>
            <Tarjeta className="flex items-start gap-4 p-4 sm:p-5">
              <span className="inline-grid size-9 shrink-0 place-items-center rounded-lg border border-ambar-borde bg-ambar-claro font-mono text-sm font-bold tabular-nums text-ambar-tinta shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]">
                {numero}
              </span>
              <div className="space-y-1">
                <h2 className="font-serif text-lg font-medium text-tinta">{titulo}</h2>
                <p className="text-sm leading-relaxed text-tinta-suave">{texto}</p>
              </div>
            </Tarjeta>
          </li>
        ))}
      </ol>

      <section className="banda-petroleo space-y-2.5 rounded-2xl p-5 text-papel sm:p-6">
        <h2 className="font-serif text-2xl font-medium text-papel">¿Funciona sin internet?</h2>
        <p className="text-sm leading-relaxed text-papel/80">
          Sí. Toda la captura de fotos en alta resolución, transcripción y verificación de licencias se guarda localmente en este dispositivo mediante IndexedDB. Solo necesitas conexión cuando vayas a subir el paquete exportado a Wikimedia Commons, Wikidata o GBIF.
        </p>
        <p className="text-sm leading-relaxed text-papel/80">
          Como no depende de servidores propios (costo $0), los datos viven únicamente en este navegador: descarga un respaldo periódico desde la pestaña <strong className="font-semibold text-papel">Museo</strong>.
        </p>
      </section>
    </div>
  );
}
