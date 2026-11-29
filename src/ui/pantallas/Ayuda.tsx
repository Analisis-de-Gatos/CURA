/** Guía curatorial breve y ligera dentro de la app, en lenguaje claro para personal de museo. */
import { useId, useState } from 'react';
import { Aviso, Boton } from '../componentes/basicos.tsx';
import { navegar } from '../navegacion.ts';

type IdSeccion =
  | 'inicio'
  | 'fotos-ficha'
  | 'datos'
  | 'derechos'
  | 'exportar-publicar'
  | 'respaldos-glosario';

interface PuntoGuia {
  encabeza: string;
  detalle: string;
}

interface SeccionGuia {
  id: IdSeccion;
  etiqueta: string;
  paso: string;
  titulo: string;
  resumen: string;
  puntos: PuntoGuia[];
  reglaClave: string;
  mostrarNotasPublicacion?: boolean;
  mostrarGlosarioYPrivacidad?: boolean;
  destinoAccion?: { texto: string; ruta: Parameters<typeof navegar>[0] };
}

const GLOSARIO = [
  [
    'Darwin Core (DwC)',
    'Estándar para describir especímenes biológicos, fósiles o minerales (nombre científico, lugar, fecha, colector) usado por GBIF y colecciones científicas.',
  ],
  [
    'Dublin Core (DC)',
    'Estándar de metadatos para obras de arte 2D, objetos culturales y documentos (título, autor, técnica, fecha), compatible con Omeka S, Tainacan y DSpace.',
  ],
  [
    'Wikimedia Commons',
    'Repositorio abierto de imágenes con licencias libres (CC0, CC BY, CC BY-SA o dominio público). Nunca recibe fotos marcadas como restringidas.',
  ],
  [
    'Wikidata',
    'Base de conocimiento abierta donde cada pieza, especie, colector o institución puede tener un elemento enlazable (QID) y vincular su imagen (P18).',
  ],
  [
    'Licencias (CC0 · CC BY · Restringido)',
    'CC0 cede sin condiciones; CC BY 4.0 permite reutilizar citando autoría y fuente; Restringido mantiene la foto bloqueada solo en este navegador.',
  ],
] as const;

const SECCIONES: SeccionGuia[] = [
  {
    id: 'inicio',
    etiqueta: '1. Inicio',
    paso: 'Paso 1 · Preparar',
    titulo: 'Empieza en segundos y trabaja sin internet',
    resumen:
      'Elige una muestra pequeña o configura tu museo una sola vez para trabajar sin conexión desde el depósito.',
    puntos: [
      {
        encabeza: 'Probar con muestras:',
        detalle:
          'Selecciona una muestra de ejemplo o carga piezas reales para recorrer el flujo antes de registrar tu colección.',
      },
      {
        encabeza: 'Configurar tu gabinete:',
        detalle:
          'Indica nombre, siglas y país (VE = 60 años post mortem / MX = 100 años) para activar la regla legal de tu institución.',
      },
      {
        encabeza: 'Restaurar respaldo:',
        detalle:
          'Recupera fichas, colecciones y fotos desde un archivo .zip previo si cambias de dispositivo o navegador.',
      },
    ],
    reglaClave:
      'Todo se guarda localmente en este navegador (costo $0). Solo necesitas internet cuando decidas subir directamente a Wikimedia.',
    destinoAccion: { texto: 'Ir a Configuración', ruta: { pantalla: 'configuracion' } },
  },
  {
    id: 'fotos-ficha',
    etiqueta: '2. Fotos y ficha',
    paso: 'Paso 2 · Registrar',
    titulo: 'Fotografía por separado y transcribe tal cual el papel',
    resumen:
      'Registra primero la pieza y su ficha en papel por separado, conservando intacta la fuente histórica.',
    puntos: [
      {
        encabeza: 'Fotos separadas + texto alt:',
        detalle:
          'Sube la foto de la pieza (luz suave, sin flash directo, fondo neutro y regla si aplica) y la foto de la ficha física con descripción accesible.',
      },
      {
        encabeza: 'Transcripción fiel:',
        detalle:
          'Copia el texto original tal cual aparece en el papel, respetando abreviaturas, grafías y fechas originales.',
      },
      {
        encabeza: 'Zoom y apoyo sin conexión:',
        detalle:
          'Amplía la ficha manuscrita hasta 250 % o apóyate en el asistente OCR local con recorte de 4 esquinas y convenciones del museo.',
      },
    ],
    reglaClave:
      'No corrijas abreviaturas ni normalices en la ficha literal: así evitas perder información original del documento.',
    destinoAccion: { texto: 'Volver al catálogo', ruta: { pantalla: 'inicio' } },
  },
  {
    id: 'datos',
    etiqueta: '3. Datos',
    paso: 'Paso 3 · Ordenar datos',
    titulo: 'Ordena los campos en español y convierte coordenadas',
    resumen:
      'Completa los datos básicos de la pieza con la ficha visible al lado para que los registros queden estructurados.',
    puntos: [
      {
        encabeza: 'Ciencias naturales o patrimonio:',
        detalle:
          'Adapta los campos a Darwin Core (especímenes biológicos, fósiles, minerales) o Dublin Core (obras 2D y patrimonio cultural).',
      },
      {
        encabeza: 'Coordenadas automáticas:',
        detalle:
          'Ingresa el formato de tu etiqueta (DD, DMM, DMS o UTM) y se guarda en grados decimales WGS84 conservando el dato original.',
      },
      {
        encabeza: 'Avisos claros al momento:',
        detalle:
          'Si falta un dato obligatorio o hay una fecha inconsistente, verás un aviso en lenguaje sencillo.',
      },
    ],
    reglaClave:
      'Mantén abierta la ficha física junto al formulario para verificar nombres, lugares y fechas de un vistazo.',
  },
  {
    id: 'derechos',
    etiqueta: '4. Derechos',
    paso: 'Paso 4 · Revisar derechos',
    titulo: 'Asistente de derechos por foto y resguardo local',
    resumen:
      'Evalúa cada fotografía por separado para proteger a la institución y evitar publicaciones indebidas.',
    puntos: [
      {
        encabeza: 'Licencias libres (Apto):',
        detalle:
          'Imágenes verificadas bajo CC0, CC BY 4.0, CC BY-SA 4.0 o dominio público según corresponda pueden incluirse en exportaciones o subidas.',
      },
      {
        encabeza: 'Restringidas o privadas:',
        detalle:
          'Fotos sin permiso escrito, con personas reconocibles sin autorización o licencias incompatibles quedan bloqueadas en este navegador y nunca se publican.',
      },
      {
        encabeza: 'Cuidado ético:',
        detalle:
          'Ayuda a resguardar ubicaciones sensibles y evita exponer información o patrimonio sin consentimiento.',
      },
    ],
    reglaClave:
      'Cada foto se evalúa de forma independiente: una pieza puede tener una foto libre y otra restringida.',
  },
  {
    id: 'exportar-publicar',
    etiqueta: '5. Exportar y subir',
    paso: 'Paso 5 · Salida',
    titulo: 'Descarga el paquete .zip o sube directo a Wikimedia',
    resumen:
      'Solo las piezas aprobadas pasan a exportación o publicación cuando estés listo.',
    puntos: [
      {
        encabeza: 'Paquete .zip sin conexión:',
        detalle:
          'Descárgalo antes o después de subir a Wikimedia; descomprímelo primero y usa darwin-core/ (GBIF) o dublin-core/ (Omeka S, Tainacan, DSpace).',
      },
      {
        encabeza: 'Subida directa con internet:',
        detalle:
          'Conecta tu cuenta en Exportar para subir a Wikimedia Commons y crear o enlazar fichas en Wikidata.',
      },
      {
        encabeza: 'Sin subir el .zip cerrado:',
        detalle:
          'Ninguna plataforma acepta el archivo comprimido tal cual: siempre extrae primero la carpeta que necesites.',
      },
    ],
    reglaClave:
      'Si tu cuenta de Wikimedia es nueva, abre primero el sitio destino con tu sesión iniciada para activar tu perfil.',
    mostrarNotasPublicacion: true,
    destinoAccion: { texto: 'Ir a Exportar', ruta: { pantalla: 'exportar' } },
  },
  {
    id: 'respaldos-glosario',
    etiqueta: '6. Respaldos y glosario',
    paso: 'Cuidado, términos y glosario',
    titulo: 'Copias de seguridad, términos clave y glosario rápido',
    resumen:
      'Todo vive en este navegador: haz respaldos periódicos y consulta aquí los términos esenciales.',
    puntos: [
      {
        encabeza: 'Respaldo periódico en .zip:',
        detalle:
          'Descarga una copia desde Configuración antes de limpiar el navegador o cambiar de equipo.',
      },
      {
        encabeza: 'Luz, internet y lectura cómoda:',
        detalle:
          'El avance se guarda localmente en el navegador; ajusta el tamaño con A− / A+ arriba a la derecha o usa el zoom en la ficha.',
      },
      {
        encabeza: 'Privacidad y OAuth:',
        detalle:
          'Al conectar Wikimedia inicias sesión en su sitio oficial: nunca pedimos ni guardamos tu contraseña y la sesión cierra al cerrar la pestaña.',
      },
    ],
    reglaClave:
      'Si borras los datos del navegador sin tener un respaldo .zip, perderás los registros guardados solo en este equipo.',
    mostrarGlosarioYPrivacidad: true,
    destinoAccion: { texto: 'Ir a Configuración', ruta: { pantalla: 'configuracion' } },
  },
];

export function Ayuda({ onAbrirTerminos }: { onAbrirTerminos?: () => void }) {
  const [activa, setActiva] = useState<IdSeccion>('inicio');
  const tituloId = useId();

  const indiceEncontrado = SECCIONES.findIndex((s) => s.id === activa);
  const indiceActual = indiceEncontrado >= 0 ? indiceEncontrado : 0;
  const seccionActual = SECCIONES[indiceActual] ?? SECCIONES[0]!;

  return (
    <div className="space-y-5" aria-labelledby={tituloId}>
      <section className="banda-petroleo rounded-2xl px-5 py-5 text-papel sm:px-6">
        <p className="font-mono text-xs uppercase tracking-[0.08em] text-papel/75">
          Guía curatorial · 5 pasos en lenguaje claro
        </p>
        <h1
          id={tituloId}
          className="mt-1 text-2xl font-bold tracking-[-0.02em] text-papel sm:text-[28px]"
        >
          Cómo funciona el flujo
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-papel/80">
          Del cajón físico del museo a Wikimedia Commons, Wikidata y GBIF. Selecciona una sección para leerla sin saturarte.
        </p>
      </section>

      <div className="relative">
        <nav
          aria-label="Secciones de la guía"
          className="bandeja-gabinete barra-estados-scroll flex gap-1 rounded-xl p-1 pb-2 sm:pb-1"
        >
          {SECCIONES.map((s) => {
            const seleccionada = s.id === seccionActual.id;
            return (
              <button
                key={s.id}
                type="button"
                aria-current={seleccionada ? 'page' : undefined}
                onClick={() => setActiva(s.id)}
                className={`inline-flex min-h-10 shrink-0 cursor-pointer items-center justify-center rounded-lg px-3.5 font-mono text-xs font-medium whitespace-nowrap ${
                  seleccionada
                    ? 'bg-marfil font-semibold text-tinta shadow-[0_1px_3px_rgba(20,45,53,0.12)] ring-1 ring-borde-fuerte/50'
                    : 'text-tinta-suave hover:bg-marfil/60 hover:text-tinta'
                }`}
              >
                {s.etiqueta}
              </button>
            );
          })}
        </nav>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-1 right-0 w-9 rounded-r-xl bg-gradient-to-l from-archivo via-archivo/85 to-transparent sm:hidden"
        />
      </div>

      <article key={seccionActual.id} className="ficha-gabinete animar-paso space-y-5 rounded-2xl p-5 sm:p-6">
        <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-borde pb-3.5">
          <div className="space-y-1">
            <span className="inline-block rounded-md border border-herbario-borde bg-herbario-claro px-2 py-0.5 font-mono text-[11px] font-semibold text-herbario">
              {seccionActual.paso}
            </span>
            <h2 className="text-xl font-bold text-tinta sm:text-2xl">{seccionActual.titulo}</h2>
          </div>
          <span className="font-mono text-xs tabular-nums text-tinta-suave">
            {indiceActual + 1} / {SECCIONES.length}
          </span>
        </header>

        <p className="text-sm leading-relaxed text-tinta-suave sm:text-base">{seccionActual.resumen}</p>

        <ul className="grid gap-3 sm:grid-cols-3">
          {seccionActual.puntos.map((item) => (
            <li
              key={item.encabeza}
              className="rounded-xl border border-borde/80 bg-papel/75 p-4"
            >
              <h3 className="text-sm font-bold text-tinta">{item.encabeza}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-tinta-suave">{item.detalle}</p>
            </li>
          ))}
        </ul>

        <Aviso tipo="info" titulo="Clave del paso">
          {seccionActual.reglaClave}
        </Aviso>

        {seccionActual.mostrarNotasPublicacion && (
          <div className="space-y-2 border-t border-borde pt-4">
            <h3 className="text-sm font-bold text-tinta">Detalles útiles al publicar</h3>

            <details open className="acordeon-gabinete group rounded-lg border border-borde bg-papel/65">
              <summary className="flex min-h-11 cursor-pointer items-center gap-2 px-3.5 py-2.5 text-sm font-semibold text-tinta">
                <span aria-hidden className="font-mono text-xs text-herbario transition-transform duration-200 group-open:rotate-90">
                  ›
                </span>
                <span>Cuenta nueva y diferencias entre Sitio de pruebas y Publicación real</span>
              </summary>
              <p className="border-t border-borde px-4 py-3 text-sm leading-relaxed text-tinta-suave">
                En <code className="font-mono text-xs text-tinta">test.wikipedia.org</code> las cuentas nuevas tienen un tope de 100 KB por foto y en <code className="font-mono text-xs text-tinta">test.wikidata.org</code> Wikimedia solicita resolver un captcha humano. En <strong className="text-tinta">Publicación real</strong> (<code className="font-mono text-xs text-tinta">commons.wikimedia.org</code> y <code className="font-mono text-xs text-tinta">www.wikidata.org</code>), las fotos suben en su tamaño original sin ese captcha.
              </p>
            </details>

            <details className="acordeon-gabinete group rounded-lg border border-borde bg-papel/65">
              <summary className="flex min-h-11 cursor-pointer items-center gap-2 px-3.5 py-2.5 text-sm font-semibold text-tinta">
                <span aria-hidden className="font-mono text-xs text-herbario transition-transform duration-200 group-open:rotate-90">
                  ›
                </span>
                <span>GBIF, Omeka S, Tainacan o DSpace</span>
              </summary>
              <p className="border-t border-borde px-4 py-3 text-sm leading-relaxed text-tinta-suave">
                Descarga el <code className="font-mono text-xs text-tinta">.zip</code>, <strong className="text-tinta">descomprímelo primero</strong> y usa <code className="font-mono text-xs text-tinta">darwin-core/</code> (GBIF) o <code className="font-mono text-xs text-tinta">dublin-core/</code> (Omeka S, Tainacan o DSpace).
              </p>
            </details>
          </div>
        )}

        {seccionActual.mostrarGlosarioYPrivacidad && (
          <div className="space-y-4 border-t border-borde pt-4">
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-tinta">Glosario rápido</h3>
              <dl className="divide-y divide-borde rounded-lg border border-borde bg-papel/65">
                {GLOSARIO.map(([termino, definicion]) => (
                  <div key={termino} className="px-4 py-2.5">
                    <dt className="text-sm font-semibold text-tinta">{termino}</dt>
                    <dd className="mt-0.5 text-sm leading-relaxed text-tinta-suave">{definicion}</dd>
                  </div>
                ))}
              </dl>
            </div>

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
          </div>
        )}

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-borde pt-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={indiceActual === 0}
              onClick={() => {
                const anterior = SECCIONES[indiceActual - 1];
                if (anterior) setActiva(anterior.id);
              }}
              className="btn-tactil-secundario inline-flex min-h-10 cursor-pointer items-center rounded-lg px-3.5 text-xs font-semibold text-tinta disabled:cursor-not-allowed disabled:opacity-45"
            >
              ← Anterior
            </button>
            <button
              type="button"
              disabled={indiceActual >= SECCIONES.length - 1}
              onClick={() => {
                const siguiente = SECCIONES[indiceActual + 1];
                if (siguiente) setActiva(siguiente.id);
              }}
              className="btn-tactil-secundario inline-flex min-h-10 cursor-pointer items-center rounded-lg px-3.5 text-xs font-semibold text-tinta disabled:cursor-not-allowed disabled:opacity-45"
            >
              Siguiente →
            </button>
          </div>

          {seccionActual.destinoAccion && (
            <button
              type="button"
              onClick={() => navegar(seccionActual.destinoAccion!.ruta)}
              className="btn-tactil-principal inline-flex min-h-10 cursor-pointer items-center rounded-lg px-4 text-xs font-semibold text-marfil"
            >
              {seccionActual.destinoAccion.texto}
            </button>
          )}
        </footer>
      </article>
    </div>
  );
}

export { Ayuda as Guia };