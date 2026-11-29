/**
 * Estación unificada de Ficha + Asistente OCR offline para el Paso 2 · Ficha.
 *
 * - Integra vista previa de la ficha + riel de herramientas en cascada a la izquierda (escritorio)
 *   o grilla táctil 2×2 (móvil) + botón principal de lectura OCR siempre visible sin scrollear.
 * - Carga 100 % diferida: `tesseract.js`, `ModalRecorteOcr` y `ModalReglasOcr` NO entran al
 *   bundle inicial; se cargan bajo demanda.
 * - Rotación visual en tiempo real (usando container queries para no recortar ni deformar a 90°/270°).
 * - Al mostrar resultados OCR, compacta la foto automáticamente (desplegable en 1 clic) para
 *   revisar texto y campos detectados cómodamente con scroll independiente del formulario derecho.
 */
import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { ETIQUETAS_ROL_ARCHIVO, type Archivo, type Registro } from '../schema/index.ts';
import { obtenerOriginal } from '../db/database.ts';
import { Aviso, Boton, CLASE_ENTRADA } from '../ui/componentes/basicos.tsx';
import { useEdicionActual } from '../ui/editor/edicion.tsx';
import { usePreviaArchivo } from '../ui/previsualizacion.ts';
import type { RotacionGrados } from './preproceso.ts';
import type { SugerenciaCampoOcr } from './sugerencias.ts';
import type { CuatroEsquinas, ReglasLocalesOcr, ResultadoLecturaFicha } from './tipos.ts';

const ModalReglasOcrLazy = lazy(() => import('./ModalReglasOcr.tsx'));
const ModalRecorteOcrLazy = lazy(() => import('./ModalRecorteOcr.tsx'));

const BADGE_CONFIANZA: Record<'alta' | 'media' | 'baja', { texto: string; clase: string }> = {
  alta: { texto: 'Alta', clase: 'border-herbario-borde bg-herbario-claro text-herbario' },
  media: { texto: 'Media', clase: 'border-ambar-borde bg-ambar-claro text-ambar-tinta' },
  baja: { texto: 'Baja', clase: 'border-terracota-borde bg-terracota-claro text-terracota' },
};

const ICONO_PROPS = {
  width: 16,
  height: 16,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  className: 'shrink-0',
};

function IconoAmpliar() {
  return (
    <svg {...ICONO_PROPS}>
      <circle cx="11" cy="11" r="7" />
      <path d="m21 21-4.35-4.35" />
      <path d="M11 8v6" />
      <path d="M8 11h6" />
    </svg>
  );
}

function IconoRecortar() {
  return (
    <svg {...ICONO_PROPS}>
      <path d="M6 2v14a2 2 0 0 0 2 2h14" />
      <path d="M18 22V8a2 2 0 0 0-2-2H2" />
    </svg>
  );
}

function IconoRotar() {
  return (
    <svg {...ICONO_PROPS}>
      <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
      <path d="M21 3v5h-5" />
    </svg>
  );
}

function IconoDiccionario() {
  return (
    <svg {...ICONO_PROPS}>
      <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
      <path d="M8 7h8" />
      <path d="M8 11h5" />
    </svg>
  );
}

function IconoEscanear() {
  return (
    <svg {...ICONO_PROPS} width={18} height={18}>
      <path d="M3 7V5a2 2 0 0 1 2-2h2" />
      <path d="M17 3h2a2 2 0 0 1 2 2v2" />
      <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
      <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
      <path d="M7 12h10" />
      <path d="M9 8h6" />
      <path d="M9 16h6" />
    </svg>
  );
}

export function PanelOcrFicha({
  archivo,
  registro,
  onAmpliar,
}: {
  archivo: Archivo;
  registro?: Registro;
  onAmpliar?: () => void;
}) {
  const e = useEdicionActual();
  const previa = usePreviaArchivo(archivo, registro ?? e.registro, { altaResolucion: true });
  const [rotacion, setRotacion] = useState<RotacionGrados>(0);
  const [leyendo, setLeyendo] = useState(false);
  const [progreso, setProgreso] = useState(0);
  const [estadoProgreso, setEstadoProgreso] = useState('');
  const [error, setError] = useState<string>();
  const [resultado, setResultado] = useState<ResultadoLecturaFicha | null>(null);
  const [textoEditado, setTextoEditado] = useState('');
  const [incluirTexto, setIncluirTexto] = useState(true);
  const [sugerencias, setSugerencias] = useState<SugerenciaCampoOcr[]>([]);
  const [seleccionadas, setSeleccionadas] = useState<Set<string>>(() => new Set());
  const [aplicadoMsg, setAplicadoMsg] = useState<string>();
  const [modalReglasAbierto, setModalReglasAbierto] = useState(false);
  const [totalReglasLocales, setTotalReglasLocales] = useState<number>(0);
  const [modalRecorteAbierto, setModalRecorteAbierto] = useState(false);
  const [esquinasRecorte, setEsquinasRecorte] = useState<CuatroEsquinas | null>(null);
  const [fotoCompacta, setFotoCompacta] = useState(false);
  const [ajustesCambiadosTrasLectura, setAjustesCambiadosTrasLectura] = useState(false);
  const controladorRef = useRef<AbortController | null>(null);
  const resultadosRef = useRef<HTMLDivElement | null>(null);

  // Cargar contador inicial del Diccionario OCR sin incluirlo en el bundle inicial.
  useEffect(() => {
    let activo = true;
    void import('./reglasLocales.ts')
      .then(({ cargarReglasLocalesOcr, contarReglasLocalesOcr }) => {
        if (activo) setTotalReglasLocales(contarReglasLocalesOcr(cargarReglasLocalesOcr()));
      })
      .catch(() => {
        // Silencioso: si falla la lectura de localStorage, el contador queda en 0.
      });
    return () => {
      activo = false;
    };
  }, []);

  // Al cambiar de archivo de ficha o desmontar, cancelamos cualquier lectura en curso.
  useEffect(() => {
    setResultado(null);
    setError(undefined);
    setAplicadoMsg(undefined);
    setRotacion(0);
    setEsquinasRecorte(null);
    setFotoCompacta(false);
    setAjustesCambiadosTrasLectura(false);
    return () => {
      controladorRef.current?.abort();
      controladorRef.current = null;
    };
  }, [archivo.id]);

  function rotar90() {
    setRotacion((r) => (((r + 90) % 360) as RotacionGrados));
    if (resultado) setAjustesCambiadosTrasLectura(true);
  }

  function cancelar() {
    controladorRef.current?.abort();
    controladorRef.current = null;
  }

  async function reanalizarTexto(texto: string, confianza?: number, reglasExplicita?: ReglasLocalesOcr) {
    const [{ extraerCamposDeTexto }, { construirSugerenciasOcr }, { cargarReglasLocalesOcr, contarReglasLocalesOcr }] =
      await Promise.all([
        import('./extractor.ts'),
        import('./sugerencias.ts'),
        import('./reglasLocales.ts'),
      ]);
    const reglasLocales = reglasExplicita ?? cargarReglasLocalesOcr();
    setTotalReglasLocales(contarReglasLocalesOcr(reglasLocales));

    const lectura = extraerCamposDeTexto(texto, e.registro.perfil, {
      archivoFuenteId: archivo.id,
      ...(confianza !== undefined ? { confianzaOcr: confianza } : {}),
      paisPorDefecto:
        e.config.jurisdiccion === 'MX'
          ? { nombre: 'México', codigo: 'MX' }
          : { nombre: 'Venezuela', codigo: 'VE' },
      reglasLocales,
    });

    const lista = construirSugerenciasOcr(lectura, (ruta) => e.valor(ruta));
    setResultado(lectura);
    setSugerencias(lista);
    setSeleccionadas(new Set(lista.filter((s) => s.marcadaPorDefecto).map((s) => s.clave)));
  }

  async function iniciarLectura() {
    if (leyendo) return;
    setError(undefined);
    setAplicadoMsg(undefined);
    setResultado(null);
    setAjustesCambiadosTrasLectura(false);
    setLeyendo(true);
    setProgreso(5);
    setEstadoProgreso('Preparando imagen de la ficha…');

    const controlador = new AbortController();
    controladorRef.current = controlador;

    try {
      const [
        original,
        { preprocesarImagenOcr },
        { leerImagenConTesseract },
        { extraerCamposDeTexto },
        { construirSugerenciasOcr },
        { cargarReglasLocalesOcr, contarReglasLocalesOcr },
      ] = await Promise.all([
        obtenerOriginal(archivo.id),
        import('./preproceso.ts'),
        import('./motor.ts'),
        import('./extractor.ts'),
        import('./sugerencias.ts'),
        import('./reglasLocales.ts'),
      ]);
      if (!original) {
        setError('No se encontró la imagen original de la ficha en este dispositivo.');
        return;
      }
      if (controlador.signal.aborted) return;

      let imagenLista: Blob;
      if (esquinasRecorte) {
        setEstadoProgreso('Enderezando perspectiva de la ficha…');
        const { rectificarPerspectiva } = await import('./perspectiva.ts');
        const rect = await rectificarPerspectiva(original, esquinasRecorte, {
          maxLado: 1600,
          mime: 'image/png',
          escalaGrises: true,
          mejorarContraste: true,
        });
        if (controlador.signal.aborted) return;
        if (rotacion !== 0) {
          const preRot = await preprocesarImagenOcr(rect.blob, {
            rotacion,
            escalaGrises: false,
            mejorarContraste: false,
          });
          imagenLista = preRot.blob;
        } else {
          imagenLista = rect.blob;
        }
      } else {
        const pre = await preprocesarImagenOcr(original, {
          rotacion,
          escalaGrises: true,
          mejorarContraste: true,
        });
        imagenLista = pre.blob;
      }
      if (controlador.signal.aborted) return;

      const salida = await leerImagenConTesseract(imagenLista, {
        idioma: 'spa',
        signal: controlador.signal,
        enProgreso: (pct, msg) => {
          setProgreso(pct);
          setEstadoProgreso(msg);
        },
      });
      if (controlador.signal.aborted) return;

      if (!salida.texto.trim()) {
        setError(
          'No se detectó texto legible en esta foto. Prueba rotar 90° o recortar las esquinas de la ficha.',
        );
        return;
      }

      const reglasLocales = cargarReglasLocalesOcr();
      setTotalReglasLocales(contarReglasLocalesOcr(reglasLocales));

      const lectura = extraerCamposDeTexto(salida.texto, e.registro.perfil, {
        archivoFuenteId: archivo.id,
        confianzaOcr: salida.confianza,
        paisPorDefecto:
          e.config.jurisdiccion === 'MX'
            ? { nombre: 'México', codigo: 'MX' }
            : { nombre: 'Venezuela', codigo: 'VE' },
        reglasLocales,
      });

      const lista = construirSugerenciasOcr(lectura, (ruta) => e.valor(ruta));
      const textoActual = e.valor(['procedencia', 'transcripcion']);
      const yaTieneTexto = typeof textoActual === 'string' && textoActual.trim().length > 0;

      setResultado(lectura);
      setTextoEditado(lectura.textoCompleto);
      setIncluirTexto(!yaTieneTexto);
      setSugerencias(lista);
      setSeleccionadas(new Set(lista.filter((s) => s.marcadaPorDefecto).map((s) => s.clave)));
      setFotoCompacta(true);
      requestAnimationFrame(() => {
        resultadosRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    } catch (err) {
      const { esErrorCancelacion, humanizarErrorOcr } = await import('./motor.ts');
      if (!esErrorCancelacion(err)) {
        setError(humanizarErrorOcr(err));
      }
    } finally {
      if (controladorRef.current === controlador) {
        controladorRef.current = null;
      }
      setLeyendo(false);
    }
  }

  function alternarCampo(clave: string) {
    setSeleccionadas((prev) => {
      const next = new Set(prev);
      if (next.has(clave)) next.delete(clave);
      else next.add(clave);
      return next;
    });
  }

  function marcarTodosCampos() {
    setSeleccionadas(new Set(sugerencias.map((s) => s.clave)));
  }

  function desmarcarTodosCampos() {
    setSeleccionadas(new Set());
  }

  async function aplicarSeleccionados() {
    const { construirCambiosOcr } = await import('./sugerencias.ts');
    const cambios = construirCambiosOcr({
      textoEditado,
      incluirTexto,
      sugerencias,
      seleccionadas,
      archivoFuenteId: archivo.id,
    });
    if (cambios.length === 0) return;

    e.cambiarVarios(cambios);
    const totalCampos = seleccionadas.size;
    const partes: string[] = [];
    if (incluirTexto && textoEditado.trim()) partes.push('texto de la ficha');
    if (totalCampos > 0) partes.push(`${totalCampos} ${totalCampos === 1 ? 'campo sugerido' : 'campos sugeridos'}`);
    setAplicadoMsg(`Aplicado: ${partes.join(' y ')}. Revisa los valores en el formulario.`);
    setResultado(null);
    setFotoCompacta(false);
    setAjustesCambiadosTrasLectura(false);
  }

  const textoActual = e.valor(['procedencia', 'transcripcion']);
  const yaTieneTexto = typeof textoActual === 'string' && textoActual.trim().length > 0;
  const cuentaTexto = incluirTexto && textoEditado.trim().length > 0 ? 1 : 0;
  const totalCambiosSeleccionados = cuentaTexto + seleccionadas.size;
  const hayAlgoSeleccionado = totalCambiosSeleccionados > 0;
  const rotadaLateral = rotacion === 90 || rotacion === 270;

  const claseHerramientaBase =
    'group inline-flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left text-xs font-semibold shadow-[0_1px_2px_rgba(20,45,53,0.06)] transition-[background-color,border-color,color,transform,box-shadow] duration-150 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-45';
  const claseHerramientaNeutra =
    'border-borde-fuerte/75 bg-marfil text-tinta hover:border-tinta/55 hover:bg-papel';
  const claseHerramientaActiva =
    'border-herbario bg-herbario-claro text-herbario-oscuro shadow-[0_1px_3px_rgba(31,110,92,0.16)]';
  const claseHerramientaAmbar =
    'border-ambar bg-ambar-claro text-ambar-tinta shadow-[0_1px_3px_rgba(200,138,30,0.16)]';

  return (
    <section
      aria-label="Visor de ficha y lectura asistida (OCR)"
      className="ficha-gabinete overflow-hidden rounded-xl"
    >
      {/* Cabecera compacta de la ficha */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borde bg-archivo/75 px-3.5 py-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em] text-herbario">
              {ETIQUETAS_ROL_ARCHIVO[archivo.rol]}
            </p>
            <span className="rounded border border-ambar-borde bg-ambar-claro px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.06em] text-ambar-tinta">
              OCR offline · Beta
            </span>
          </div>
          <p className="truncate font-mono text-xs text-tinta-suave">{archivo.nombreOriginal}</p>
        </div>

        {resultado && (
          <button
            type="button"
            onClick={() => setFotoCompacta((c) => !c)}
            className="inline-flex min-h-9 shrink-0 cursor-pointer items-center rounded-md border border-borde-fuerte/70 bg-marfil px-2.5 text-xs font-semibold text-tinta transition-colors hover:border-tinta/50 hover:bg-papel"
          >
            {fotoCompacta ? 'Expandir foto' : 'Compactar foto'}
          </button>
        )}
      </div>

      {/* Zona principal: riel de herramientas en cascada a la izquierda (sm+) + imagen auto-adaptable */}
      <div className="flex flex-col-reverse sm:flex-row">
        {/* Cascada vertical en escritorio / grilla 2×2 cómoda en móvil */}
        <div
          aria-label="Herramientas de preparación de la ficha"
          className="bandeja-gabinete grid shrink-0 grid-cols-2 gap-2 border-t border-borde p-2.5 sm:flex sm:w-[164px] sm:flex-col sm:border-r sm:border-t-0 sm:p-2.5"
        >
          <p className="col-span-2 hidden font-mono text-[10px] font-semibold uppercase tracking-[0.09em] text-tinta-suave sm:block sm:px-0.5">
            Herramientas
          </p>

          {/* 1. Recortar perspectiva (4 esquinas) */}
          <div className="relative flex items-stretch gap-1">
            <button
              type="button"
              disabled={leyendo}
              onClick={() => setModalRecorteAbierto(true)}
              title="Marcar las 4 esquinas de la ficha para enderezar la perspectiva antes del OCR"
              className={`${claseHerramientaBase} ${
                esquinasRecorte ? claseHerramientaActiva : claseHerramientaNeutra
              }`}
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <IconoRecortar />
                <span className="truncate">Recortar</span>
              </span>
              {esquinasRecorte && (
                <span className="shrink-0 rounded bg-herbario px-1.5 py-0.5 font-mono text-[10px] font-bold text-marfil">
                  4 pts
                </span>
              )}
            </button>
            {esquinasRecorte && !leyendo && (
              <button
                type="button"
                onClick={() => {
                  setEsquinasRecorte(null);
                  if (resultado) setAjustesCambiadosTrasLectura(true);
                }}
                aria-label="Quitar recorte de 4 esquinas"
                title="Quitar recorte"
                className="inline-flex min-h-11 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-terracota-borde bg-terracota-claro text-xs font-bold text-terracota transition-colors hover:bg-terracota hover:text-marfil"
              >
                ×
              </button>
            )}
          </div>

          {/* 2. Rotar 90° con vista previa real */}
          <button
            type="button"
            disabled={leyendo}
            onClick={rotar90}
            title="Rotar la ficha 90° en sentido horario antes de leerla"
            className={`${claseHerramientaBase} ${
              rotacion !== 0 ? claseHerramientaAmbar : claseHerramientaNeutra
            }`}
          >
            <span className="flex min-w-0 items-center gap-1.5">
              <IconoRotar />
              <span className="truncate">Rotar</span>
            </span>
            <span
              className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                rotacion !== 0 ? 'bg-ambar text-tinta' : 'bg-archivo text-tinta-suave'
              }`}
            >
              {rotacion}°
            </span>
          </button>

          {/* 3. Diccionario OCR */}
          <button
            type="button"
            disabled={leyendo}
            onClick={() => setModalReglasAbierto(true)}
            aria-label="Diccionario OCR del museo"
            title="Diccionario OCR: prefijos de catálogo, abreviaturas, localidades y membretes propios"
            className={`${claseHerramientaBase} ${
              totalReglasLocales > 0 ? claseHerramientaActiva : claseHerramientaNeutra
            }`}
          >
            <span className="flex min-w-0 items-center gap-1.5">
              <IconoDiccionario />
              <span>Diccionario</span>
            </span>
            {totalReglasLocales > 0 && (
              <span className="shrink-0 rounded bg-herbario px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums text-marfil">
                {totalReglasLocales}
              </span>
            )}
          </button>

          {/* 4. Ampliar con visor de zoom */}
          {onAmpliar && (
            <button
              type="button"
              disabled={!previa.url}
              onClick={onAmpliar}
              title="Abrir visor a pantalla completa con zoom 100% / 175% / 250%"
              className={`${claseHerramientaBase} ${claseHerramientaNeutra}`}
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <IconoAmpliar />
                <span className="truncate">Ampliar</span>
              </span>
            </button>
          )}
        </div>

        {/* Lienzo de vista previa de la imagen: altura controlada para que todo quepa sin scroll */}
        <div className="relative flex min-w-0 flex-1 flex-col bg-[#EDE7D8]/60">
          {previa.url ? (
            <button
              type="button"
              onClick={onAmpliar}
              disabled={!onAmpliar}
              aria-label={`Ampliar ficha física: ${archivo.nombreOriginal}`}
              className={`group relative flex w-full items-center justify-center overflow-hidden p-2.5 transition-[height] duration-200 focus-visible:outline-offset-[-3px] ${
                onAmpliar ? 'cursor-zoom-in' : 'cursor-default'
              } ${
                fotoCompacta
                  ? 'h-28 sm:h-32'
                  : 'h-[clamp(185px,34dvh,280px)] sm:h-[clamp(220px,38dvh,350px)]'
              }`}
              style={{ containerType: 'size' }}
            >
              <img
                src={previa.url}
                alt={`Ficha física: ${archivo.nombreOriginal}`}
                onError={previa.marcarError}
                style={{
                  transform: rotacion !== 0 ? `rotate(${rotacion}deg)` : undefined,
                  maxWidth: rotadaLateral ? '100cqh' : '100%',
                  maxHeight: rotadaLateral ? '100cqw' : '100%',
                }}
                className="rounded object-contain shadow-[0_2px_10px_rgba(20,45,53,0.12)] transition-transform duration-200"
              />

              {/* Badges de estado activo sobre la imagen */}
              {(rotacion !== 0 || esquinasRecorte) && (
                <div className="pointer-events-none absolute left-2 top-2 flex flex-wrap gap-1">
                  {rotacion !== 0 && (
                    <span className="rounded bg-tinta/85 px-2 py-0.5 font-mono text-[10px] font-semibold text-papel shadow-sm backdrop-blur-xs">
                      Rotada {rotacion}°
                    </span>
                  )}
                  {esquinasRecorte && (
                    <span className="rounded bg-herbario/90 px-2 py-0.5 font-mono text-[10px] font-semibold text-marfil shadow-sm backdrop-blur-xs">
                      Recorte 4 pts activo
                    </span>
                  )}
                </div>
              )}

              {onAmpliar && !fotoCompacta && (
                <span className="pointer-events-none absolute bottom-2 right-2 rounded-md border border-papel/25 bg-tinta/75 px-2 py-1 font-mono text-[10px] font-medium text-papel opacity-90 shadow-sm backdrop-blur-xs transition-opacity group-hover:opacity-100">
                  Toca para zoom
                </span>
              )}
            </button>
          ) : (
            <div className="grid h-[clamp(185px,34dvh,280px)] place-items-center font-mono text-xs text-tinta-suave sm:h-[clamp(220px,38dvh,350px)]">
              Cargando ficha en alta resolución…
            </div>
          )}
        </div>
      </div>

      {/* Pie de acción principal OCR: siempre visible sin scrollear */}
      <div className="space-y-2.5 border-t border-borde bg-papel/85 px-3.5 py-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {leyendo ? (
            <Boton variante="peligro" className="min-h-11 w-full px-4 text-sm sm:flex-1" onClick={cancelar}>
              Cancelar lectura ({progreso}%)
            </Boton>
          ) : (
            <Boton
              variante="principal"
              className="min-h-11 w-full px-4 text-sm sm:flex-1"
              onClick={() => void iniciarLectura()}
            >
              <IconoEscanear />
              <span>{resultado ? 'Volver a leer ficha (OCR)' : 'Leer texto de la ficha (OCR)'}</span>
            </Boton>
          )}
        </div>

        <p className="text-center text-[11.5px] leading-snug text-tinta-suave sm:text-left">
          Procesado localmente en este dispositivo · Nunca sobrescribe lo que ya escribiste.
        </p>

        {ajustesCambiadosTrasLectura && resultado && !leyendo && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-ambar-borde bg-ambar-claro/80 px-3 py-2 text-xs text-ambar-tinta">
            <span className="font-medium">Cambiaste la rotación o el recorte.</span>
            <button
              type="button"
              onClick={() => void iniciarLectura()}
              className="cursor-pointer rounded-md border border-ambar bg-marfil px-2.5 py-1 font-semibold text-tinta transition-colors hover:bg-papel"
            >
              Volver a leer ahora
            </button>
          </div>
        )}

        {leyendo && (
          <div role="status" aria-live="polite" className="space-y-1.5 rounded-lg border border-borde bg-marfil p-3">
            <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-tinta-suave">
              <span className="truncate">{estadoProgreso || 'Leyendo ficha…'}</span>
              <span className="shrink-0 font-semibold tabular-nums text-tinta">{progreso}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-archivo">
              <div
                className="h-full rounded-full bg-herbario transition-[width] duration-200"
                style={{ width: `${Math.max(5, Math.min(100, progreso))}%` }}
              />
            </div>
          </div>
        )}

        {error && <Aviso tipo="alerta">{error}</Aviso>}
        {aplicadoMsg && <Aviso tipo="exito">{aplicadoMsg}</Aviso>}
      </div>

      {/* Resultados del OCR: texto editable + checklist de campos detectados */}
      {resultado && (
        <div
          ref={resultadosRef}
          className="animar-veredicto space-y-3.5 border-t border-borde bg-marfil px-3.5 py-3.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-tinta">Revisa y elige qué copiar al formulario</p>
            <span className="rounded border border-borde bg-archivo px-2 py-0.5 font-mono text-[10.5px] font-semibold tabular-nums text-tinta-suave">
              Confianza OCR: {resultado.confianzaGlobal}%
            </span>
          </div>

          {/* Texto reconocido editable */}
          <div className="space-y-1.5">
            <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-semibold text-tinta">
              <span className="flex items-center gap-2">
                <input
                  type="checkbox"
                  className="size-4 accent-herbario"
                  checked={incluirTexto}
                  onChange={(ev) => setIncluirTexto(ev.target.checked)}
                />
                <span>Copiar al campo «Texto completo de la ficha»</span>
              </span>
              {yaTieneTexto && (
                <span className="rounded border border-ambar-borde bg-ambar-claro px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ambar-tinta">
                  Ya tiene texto
                </span>
              )}
            </label>
            <textarea
              rows={4}
              aria-label="Texto reconocido por OCR"
              className={`${CLASE_ENTRADA} min-h-24 font-mono text-xs leading-relaxed`}
              value={textoEditado}
              onChange={(ev) => setTextoEditado(ev.target.value)}
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => void reanalizarTexto(textoEditado, resultado.confianzaGlobal)}
                className="cursor-pointer rounded-md border border-herbario-borde bg-herbario-claro/60 px-2.5 py-1 text-[11px] font-semibold text-herbario transition-colors hover:bg-herbario-claro"
              >
                Re-analizar texto editado con el Diccionario OCR
              </button>
            </div>
          </div>

          {/* Lista de campos sugeridos */}
          {sugerencias.length > 0 ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-tinta-suave">
                  Campos detectados ({seleccionadas.size}/{sugerencias.length})
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={marcarTodosCampos}
                    disabled={seleccionadas.size === sugerencias.length}
                    className="cursor-pointer rounded border border-borde bg-papel px-2 py-0.5 text-[11px] font-semibold text-tinta transition-colors hover:border-borde-fuerte hover:bg-archivo disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Marcar todos
                  </button>
                  <button
                    type="button"
                    onClick={desmarcarTodosCampos}
                    disabled={seleccionadas.size === 0}
                    className="cursor-pointer rounded border border-borde bg-papel px-2 py-0.5 text-[11px] font-semibold text-tinta-suave transition-colors hover:border-borde-fuerte hover:bg-archivo hover:text-tinta disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Ninguno
                  </button>
                </div>
              </div>

              <ul className="max-h-64 space-y-1.5 overflow-y-auto overscroll-contain pr-0.5">
                {sugerencias.map((s) => {
                  const marcada = seleccionadas.has(s.clave);
                  const badge = BADGE_CONFIANZA[s.confianza];
                  return (
                    <li key={s.clave}>
                      <label
                        className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-2.5 text-xs transition-colors ${
                          marcada
                            ? 'border-herbario-borde bg-herbario-claro/45'
                            : 'border-borde bg-papel/60 hover:bg-archivo/60'
                        }`}
                      >
                        <input
                          type="checkbox"
                          className="mt-0.5 size-4 shrink-0 accent-herbario"
                          checked={marcada}
                          onChange={() => alternarCampo(s.clave)}
                        />
                        <span className="min-w-0 flex-1 space-y-0.5">
                          <span className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-tinta">{s.etiqueta}</span>
                            <span
                              className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${badge.clase}`}
                            >
                              {badge.texto}
                            </span>
                            {s.tieneDatoActual && (
                              <span className="rounded border border-ambar-borde bg-ambar-claro px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ambar-tinta">
                                Ya tiene dato
                              </span>
                            )}
                          </span>
                          <span className="block break-words font-mono text-[11.5px] text-tinta">{s.valorTexto}</span>
                          {s.tieneDatoActual && s.valorActualTexto && (
                            <span className="block truncate text-[11px] text-tinta-suave">
                              Actual: {s.valorActualTexto}
                            </span>
                          )}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            <p className="text-xs text-tinta-suave">
              No se identificaron campos individuales automáticamente, pero puedes copiar el texto completo arriba.
            </p>
          )}

          {resultado.advertencias.length > 0 && (
            <ul className="space-y-1 rounded-md border border-ambar-borde/70 bg-ambar-claro/55 px-3 py-2 text-[11.5px] text-ambar-tinta">
              {resultado.advertencias.map((adv, idx) => (
                <li key={idx}>— {adv}</li>
              ))}
            </ul>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-borde/70 pt-3">
            <Boton
              variante="secundario"
              className="min-h-10 px-3.5 text-xs"
              onClick={() => {
                setResultado(null);
                setFotoCompacta(false);
                setAjustesCambiadosTrasLectura(false);
              }}
            >
              Descartar
            </Boton>
            <Boton
              variante="principal"
              className="min-h-10 px-4 text-xs"
              disabled={!hayAlgoSeleccionado}
              onClick={() => void aplicarSeleccionados()}
            >
              {totalCambiosSeleccionados > 0
                ? `Aplicar ${totalCambiosSeleccionados} ${totalCambiosSeleccionados === 1 ? 'cambio' : 'cambios'}`
                : 'Aplicar seleccionados'}
            </Boton>
          </div>
        </div>
      )}

      {modalReglasAbierto && (
        <Suspense fallback={null}>
          <ModalReglasOcrLazy
            abierto={modalReglasAbierto}
            onCerrar={() => setModalReglasAbierto(false)}
            onCambioReglas={(nuevas) => {
              const total =
                nuevas.prefijos.length +
                nuevas.localidades.length +
                nuevas.membretesIgnorados.length;
              setTotalReglasLocales(total);
              if (resultado && textoEditado.trim()) {
                void reanalizarTexto(textoEditado, resultado.confianzaGlobal, nuevas);
              }
            }}
          />
        </Suspense>
      )}
      {modalRecorteAbierto && (
        <Suspense fallback={null}>
          <ModalRecorteOcrLazy
            abierto={modalRecorteAbierto}
            archivoId={archivo.id}
            esquinasIniciales={esquinasRecorte}
            onCerrar={() => setModalRecorteAbierto(false)}
            onConfirmar={(esquinas) => {
              setEsquinasRecorte(esquinas);
              setModalRecorteAbierto(false);
              if (resultado) setAjustesCambiadosTrasLectura(true);
            }}
            onQuitarRecorte={() => {
              setEsquinasRecorte(null);
              setModalRecorteAbierto(false);
              if (resultado) setAjustesCambiadosTrasLectura(true);
            }}
          />
        </Suspense>
      )}
    </section>
  );
}
