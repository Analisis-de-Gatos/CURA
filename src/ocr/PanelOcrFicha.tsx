/**
 * Panel compacto de lectura asistida (OCR) para el Paso 2 · Ficha.
 *
 * - Carga 100 % diferida: `tesseract.js` NO entra al bundle inicial; solo se carga
 *   al pulsar «Leer texto de la ficha (OCR)».
 * - Preprocesa la imagen en `<canvas>` (máx. 1300 px, escala de grises y contraste)
 *   y libera memoria al instante; ejecuta una sola lectura a la vez con botón Cancelar.
 * - Muestra vista previa editable + checklist de campos detectados sin sobrescribir
 *   trabajo manual (los campos con dato previo aparecen desmarcados por defecto).
 */
import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import type { Archivo } from '../schema/index.ts';
import { obtenerOriginal } from '../db/database.ts';
import { Aviso, Boton, CLASE_ENTRADA } from '../ui/componentes/basicos.tsx';
import { useEdicionActual } from '../ui/editor/edicion.tsx';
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

export function PanelOcrFicha({ archivo }: { archivo: Archivo }) {
  const e = useEdicionActual();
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
  const controladorRef = useRef<AbortController | null>(null);

  // Al cambiar de archivo de ficha o desmontar, cancelamos cualquier lectura en curso.
  useEffect(() => {
    setResultado(null);
    setError(undefined);
    setAplicadoMsg(undefined);
    setRotacion(0);
    setEsquinasRecorte(null);
    return () => {
      controladorRef.current?.abort();
      controladorRef.current = null;
    };
  }, [archivo.id]);

  function rotar90() {
    setRotacion((r) => (((r + 90) % 360) as RotacionGrados));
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
          'No se detectó texto legible en esta foto. Prueba rotar 90° si está de lado, o transcribe manualmente.',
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
    setAplicadoMsg(`Aplicado: ${partes.join(' y ')}. Revisa los valores antes de continuar.`);
    setResultado(null);
  }

  const textoActual = e.valor(['procedencia', 'transcripcion']);
  const yaTieneTexto = typeof textoActual === 'string' && textoActual.trim().length > 0;
  const hayAlgoSeleccionado = (incluirTexto && textoEditado.trim().length > 0) || seleccionadas.size > 0;

  return (
    <section
      aria-label="Lectura asistida de ficha (OCR)"
      className="ficha-gabinete space-y-3 rounded-lg border-dashed border-borde-fuerte/80 p-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em] text-herbario">
              Asistente OCR offline
            </p>
            <span className="rounded border border-ambar-borde bg-ambar-claro px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.06em] text-ambar-tinta">
              Beta · Opcional
            </span>
          </div>
          <p className="text-xs text-tinta-suave">
            Lee el texto en este dispositivo sin sobrescribir lo que ya escribiste. Si falla o prefieres hacerlo manual, puedes ignorarlo.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={leyendo}
            onClick={() => setModalRecorteAbierto(true)}
            title="Marcar las 4 esquinas de la ficha para corregir perspectiva si la foto está en ángulo"
            className={`inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
              esquinasRecorte
                ? 'border-herbario-borde bg-herbario-claro/65 text-herbario'
                : 'border-borde bg-papel text-tinta hover:border-borde-fuerte hover:bg-archivo'
            }`}
          >
            <span>Recortar</span>
            {esquinasRecorte && (
              <span className="rounded bg-herbario px-1.5 py-0.5 font-mono text-[10px] font-semibold text-marfil">
                4 pts
              </span>
            )}
          </button>
          <button
            type="button"
            disabled={leyendo}
            onClick={() => setModalReglasAbierto(true)}
            title="Configurar prefijos, abreviaturas y localidades propias del museo"
            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-md border border-borde bg-papel px-2.5 text-xs font-medium text-tinta transition-colors hover:border-borde-fuerte hover:bg-archivo disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span>Convenciones</span>
            {totalReglasLocales > 0 && (
              <span className="rounded bg-herbario-claro px-1.5 py-0.5 font-mono text-[10px] font-semibold text-herbario">
                {totalReglasLocales}
              </span>
            )}
          </button>
          <button
            type="button"
            disabled={leyendo}
            onClick={rotar90}
            title="Rotar la imagen antes de leerla si la foto está de lado"
            className="min-h-10 cursor-pointer rounded-md border border-borde bg-papel px-2.5 font-mono text-xs font-medium text-tinta transition-colors hover:border-borde-fuerte hover:bg-archivo disabled:cursor-not-allowed disabled:opacity-50"
          >
            Rotar {rotacion}°
          </button>
          {leyendo ? (
            <Boton variante="peligro" className="min-h-10 px-3.5 text-xs" onClick={cancelar}>
              Cancelar
            </Boton>
          ) : (
            <Boton variante="secundario" className="min-h-10 px-3.5 text-xs" onClick={() => void iniciarLectura()}>
              Leer texto de la ficha (OCR)
            </Boton>
          )}
        </div>
      </div>

      {leyendo && (
        <div role="status" aria-live="polite" className="space-y-1.5 rounded-md border border-borde bg-papel/80 p-3">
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

      {resultado && (
        <div className="animar-veredicto space-y-3.5 border-t border-borde pt-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-tinta">Revisa y elige qué copiar al formulario</p>
            <span className="rounded border border-borde bg-archivo px-2 py-0.5 font-mono text-[10.5px] font-medium tabular-nums text-tinta-suave">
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
                className="cursor-pointer rounded px-2 py-1 text-[11px] font-semibold text-herbario hover:bg-herbario-claro/60"
              >
                Re-analizar texto editado con las reglas
              </button>
            </div>
          </div>

          {/* Lista de campos sugeridos */}
          {sugerencias.length > 0 ? (
            <div className="space-y-1.5">
              <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-tinta-suave">
                Campos detectados ({sugerencias.length})
              </p>
              <ul className="max-h-60 space-y-1.5 overflow-y-auto pr-0.5">
                {sugerencias.map((s) => {
                  const marcada = seleccionadas.has(s.clave);
                  const badge = BADGE_CONFIANZA[s.confianza];
                  return (
                    <li key={s.clave}>
                      <label
                        className={`flex cursor-pointer items-start gap-2.5 rounded-md border p-2.5 text-xs transition-colors ${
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

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <Boton variante="secundario" className="min-h-10 px-3.5 text-xs" onClick={() => setResultado(null)}>
              Descartar
            </Boton>
            <Boton
              variante="principal"
              className="min-h-10 px-4 text-xs"
              disabled={!hayAlgoSeleccionado}
              onClick={() => void aplicarSeleccionados()}
            >
              Aplicar seleccionados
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
            }}
            onQuitarRecorte={() => {
              setEsquinasRecorte(null);
              setModalRecorteAbierto(false);
            }}
          />
        </Suspense>
      )}
    </section>
  );
}
