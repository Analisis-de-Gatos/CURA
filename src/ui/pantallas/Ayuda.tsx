/** Guía curatorial breve dentro de la app, en lenguaje claro para personal de museo. */
import { Boton, Encabezado, Tarjeta } from '../componentes/basicos.tsx';

const PASOS = [
  ['1', 'Seleccionar', 'Elige una muestra pequeña de especímenes u obras con fichas legibles y permisos claros para publicar.'],
  ['2', 'Registrar', 'Fotografía la pieza y su ficha en papel. Transcribe el texto original tal cual aparece, sin corregir abreviaturas.'],
  ['3', 'Ordenar datos', 'Completa los datos básicos de la pieza (nombre, lugar, fecha, colección) para que cualquier investigador pueda entenderla.'],
  ['4', 'Revisar derechos', 'Responde el asistente por cada fotografía. Las imágenes marcadas como privadas se quedan en este equipo y nunca se publican.'],
  ['5', 'Exportar o subir', 'Descarga un paquete para guardar en tu computador o sube tus piezas aprobadas directamente a Wikimedia Commons y Wikidata.'],
] as const;

export function Ayuda({ onAbrirTerminos }: { onAbrirTerminos?: () => void }) {
  return (
    <div className="space-y-6">
      <Encabezado titulo="Cómo funciona el flujo">
        Del cajón físico del museo a Wikimedia Commons, Wikidata y GBIF en cinco pasos sencillos.
      </Encabezado>

      <ol className="space-y-3">
        {PASOS.map(([numero, titulo, texto]) => (
          <li key={numero}>
            <Tarjeta className="flex items-start gap-4 p-5">
              <span className="inline-grid size-10 shrink-0 place-items-center rounded-lg border border-ambar-borde bg-ambar-claro font-mono text-base font-bold tabular-nums text-ambar-tinta shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]">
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
        <p className="text-sm leading-relaxed text-papel/90">
          Sí. Todas las fotos, transcripciones y permisos se guardan directamente en este equipo. Solo necesitas conexión a internet cuando vayas a subir tus piezas a Wikimedia Commons y Wikidata.
        </p>
        <p className="text-sm leading-relaxed text-papel/90">
          Como no depende de servidores externos (es totalmente gratuita), tus registros viven únicamente en este navegador: te recomendamos descargar una copia de respaldo periódica desde la pestaña <strong className="font-semibold text-papel">Museo</strong>.
        </p>
      </section>

      <Tarjeta className="space-y-3.5">
        <h2 className="border-b border-borde pb-2.5 font-serif text-xl font-medium text-tinta">
          Primera vez publicando en Wikimedia u otras páginas
        </h2>
        <ul className="space-y-2 text-sm leading-relaxed text-tinta-suave">
          <li>
            <strong className="text-tinta">Si tu cuenta de Wikimedia es nueva:</strong> antes de tu primera subida, Wikimedia exige haber abierto al menos una vez el sitio donde vas a publicar (Wikimedia Commons y Wikidata, o el sitio de pruebas) con tu sesión iniciada para activar tu perfil local. Si te falta ese paso, la pantalla <strong className="text-tinta">Exportar</strong> te lo indicará automáticamente con enlaces de un clic. Solo ocurre una vez.
          </li>
          <li>
            <strong className="text-tinta">Diferencias del Sitio de pruebas:</strong> en <code className="font-mono text-xs text-tinta">test.wikipedia.org</code> las cuentas nuevas tienen un tope de 100 KB por foto (CURA ajusta la copia de prueba automáticamente) y en <code className="font-mono text-xs text-tinta">test.wikidata.org</code> Wikimedia exige resolver un captcha humano (te damos un botón de 1 clic con la ficha prellenada). En <strong className="text-tinta">Publicación real</strong> (<code className="font-mono text-xs text-tinta">commons.wikimedia.org</code> y <code className="font-mono text-xs text-tinta">www.wikidata.org</code>), las fotos suben en su tamaño original y las fichas de Wikidata se crean automáticamente sin ese captcha.
          </li>
          <li>
            <strong className="text-tinta">Si vas a publicar en GBIF, Omeka S, Tainacan o DSpace:</strong> descarga el paquete <code className="font-mono text-xs text-tinta">.zip</code> (puedes hacerlo antes o después de subir a Wikimedia), <strong className="text-tinta">descomprímelo primero</strong> y usa la carpeta correspondiente (<code className="font-mono text-xs text-tinta">darwin-core/</code> o <code className="font-mono text-xs text-tinta">dublin-core/</code>). Ninguna plataforma acepta subir el <code className="font-mono text-xs text-tinta">.zip</code> cerrado.
          </li>
        </ul>
      </Tarjeta>

      <Tarjeta className="space-y-3.5">
        <h2 className="border-b border-borde pb-2.5 font-serif text-xl font-medium text-tinta">
          Privacidad, seguridad y términos de uso
        </h2>
        <p className="text-sm leading-relaxed text-tinta-suave">
          Cuando conectas tu cuenta de Wikimedia para subir piezas, inicias sesión directamente en la página oficial de Wikimedia. Esta herramienta <strong className="text-tinta">nunca pide ni guarda tu contraseña</strong>, cierra la sesión al cerrar la pestaña y jamás publica fotos marcadas como privadas.
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          {onAbrirTerminos && (
            <Boton variante="secundario" onClick={onAbrirTerminos}>
              Leer términos y privacidad
            </Boton>
          )}
          <a
            href="https://meta.wikimedia.org/wiki/Special:OAuthManageMyGrants"
            target="_blank"
            rel="noreferrer"
            className="text-sm font-semibold text-herbario underline decoration-herbario/50 underline-offset-4 hover:text-tinta"
          >
            Administrar o quitar permisos en Wikimedia ↗
          </a>
        </div>
      </Tarjeta>
    </div>
  );
}
