/**
 * Modal local de convenciones del museo para el asistente OCR (Beta).
 *
 * Permite a cada museo configurar localmente (localStorage) sus propios:
 * - Prefijos de catálogo o etiquetas de campo (ej. "MCN-", "Cat. Int.").
 * - Equivalencias de localidades/abreviaturas → estado/país (ej. "Acapulco → Guerrero").
 * - Membretes institucionales propios a ignorar en las primeras líneas.
 *
 * Se carga de forma 100 % diferida (`React.lazy`) al abrir el botón «Convenciones».
 */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Boton, CLASE_ENTRADA } from '../ui/componentes/basicos.tsx';
import {
  DESTINOS_PREFIJO_OCR,
  ETIQUETAS_DESTINO_PREFIJO,
  cargarReglasLocalesOcr,
  guardarReglasLocalesOcr,
  reglasLocalesVacias,
} from './reglasLocales.ts';
import type { DestinoPrefijoOcr, ReglasLocalesOcr } from './tipos.ts';

export interface PropsModalReglasOcr {
  abierto: boolean;
  onCerrar: () => void;
  onCambioReglas: (reglas: ReglasLocalesOcr) => void;
}

export default function ModalReglasOcr({
  abierto,
  onCerrar,
  onCambioReglas,
}: PropsModalReglasOcr) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [reglas, setReglas] = useState<ReglasLocalesOcr>(() => cargarReglasLocalesOcr());

  // Formulario: prefijo
  const [prefijo, setPrefijo] = useState('');
  const [destino, setDestino] = useState<DestinoPrefijoOcr>('numeroCatalogo');
  const [conservarPrefijo, setConservarPrefijo] = useState(true);

  // Formulario: localidad / abreviatura
  const [terminoLoc, setTerminoLoc] = useState('');
  const [estadoLoc, setEstadoLoc] = useState('');
  const [paisLoc, setPaisLoc] = useState<'' | 'VE' | 'MX'>('');

  // Formulario: membrete
  const [membrete, setMembrete] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (abierto && !dialog.open) {
      setReglas(cargarReglasLocalesOcr());
      dialog.showModal();
    } else if (!abierto && dialog.open) {
      dialog.close();
    }
  }, [abierto]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const alCerrar = () => onCerrar();
    dialog.addEventListener('close', alCerrar);
    return () => dialog.removeEventListener('close', alCerrar);
  }, [onCerrar]);

  function persistir(siguientes: ReglasLocalesOcr) {
    const guardadas = guardarReglasLocalesOcr(siguientes);
    setReglas(guardadas);
    onCambioReglas(guardadas);
  }

  function agregarPrefijo(ev: FormEvent) {
    ev.preventDefault();
    const limpio = prefijo.trim();
    if (!limpio) return;
    persistir({
      ...reglas,
      prefijos: [
        ...reglas.prefijos,
        {
          prefijo: limpio,
          destino,
          ...(conservarPrefijo ? { conservarPrefijo: true } : {}),
        },
      ],
    });
    setPrefijo('');
  }

  function quitarPrefijo(idx: number) {
    persistir({
      ...reglas,
      prefijos: reglas.prefijos.filter((_, i) => i !== idx),
    });
  }

  function agregarLocalidad(ev: FormEvent) {
    ev.preventDefault();
    const t = terminoLoc.trim();
    const e = estadoLoc.trim();
    if (!t || !e) return;
    persistir({
      ...reglas,
      localidades: [
        ...reglas.localidades,
        {
          termino: t,
          estado: e,
          ...(paisLoc ? { codigoPais: paisLoc, pais: paisLoc === 'MX' ? 'México' : 'Venezuela' } : {}),
        },
      ],
    });
    setTerminoLoc('');
    setEstadoLoc('');
    setPaisLoc('');
  }

  function quitarLocalidad(idx: number) {
    persistir({
      ...reglas,
      localidades: reglas.localidades.filter((_, i) => i !== idx),
    });
  }

  function agregarMembrete(ev: FormEvent) {
    ev.preventDefault();
    const m = membrete.trim();
    if (!m) return;
    persistir({
      ...reglas,
      membretesIgnorados: [...reglas.membretesIgnorados, m],
    });
    setMembrete('');
  }

  function quitarMembrete(idx: number) {
    persistir({
      ...reglas,
      membretesIgnorados: reglas.membretesIgnorados.filter((_, i) => i !== idx),
    });
  }

  const hayReglas =
    reglas.prefijos.length > 0 ||
    reglas.localidades.length > 0 ||
    reglas.membretesIgnorados.length > 0;

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-label="Diccionario OCR del museo"
      className="modal-terminos"
    >
      <div className="flex max-h-[88dvh] flex-col">
        <header className="flex items-start justify-between gap-3 border-b border-borde bg-papel/85 px-5 py-3.5">
          <div className="space-y-0.5">
            <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em] text-herbario">
              Asistente OCR · Configuración local
            </p>
            <h2 className="font-serif text-xl font-bold text-tinta">Diccionario OCR del museo</h2>
            <p className="text-xs leading-snug text-tinta-suave">
              Enséñale al OCR los códigos, lugares y membretes propios de tus fichas. Se guarda al instante en este navegador.
            </p>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            className="inline-flex min-h-10 shrink-0 cursor-pointer items-center rounded-lg border border-borde-fuerte/70 bg-marfil px-3 text-xs font-semibold text-tinta hover:bg-papel"
          >
            Cerrar
          </button>
        </header>

        <div className="space-y-5 overflow-y-auto px-5 py-4">
          {/* 1. Prefijos y códigos de catálogo */}
          <section className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-grid size-5 shrink-0 place-items-center rounded bg-herbario-claro font-mono text-[11px] font-bold text-herbario">
                  1
                </span>
                <h3 className="text-sm font-bold text-tinta">Prefijos y etiquetas</h3>
                {reglas.prefijos.length > 0 && (
                  <span className="rounded bg-herbario px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums text-marfil">
                    {reglas.prefijos.length}
                  </span>
                )}
              </div>
              <span className="font-mono text-[11px] text-tinta-suave">
                <code className="rounded bg-archivo px-1 py-0.5 text-tinta">MCN-</code> → Catálogo
              </span>
            </div>

            <form onSubmit={agregarPrefijo} className="space-y-2.5 rounded-xl border border-borde bg-papel/75 p-3">
              <div className="grid items-end gap-2 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
                <label className="flex min-w-0 flex-col gap-1">
                  <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-tinta-suave">
                    Si la ficha dice
                  </span>
                  <input
                    type="text"
                    placeholder="Ej. MCN-, Cat. Int., Recogió:"
                    className={`${CLASE_ENTRADA} text-xs`}
                    value={prefijo}
                    onChange={(e) => setPrefijo(e.target.value)}
                  />
                </label>

                <span
                  aria-hidden
                  className="hidden pb-2.5 font-mono text-sm font-bold text-herbario sm:inline-block"
                >
                  →
                </span>

                <label className="flex min-w-0 flex-col gap-1">
                  <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-tinta-suave">
                    Guardar en el campo
                  </span>
                  <select
                    className={`${CLASE_ENTRADA} text-xs`}
                    value={destino}
                    onChange={(e) => {
                      const next = e.target.value as DestinoPrefijoOcr;
                      setDestino(next);
                      setConservarPrefijo(next === 'numeroCatalogo');
                    }}
                  >
                    {DESTINOS_PREFIJO_OCR.map((d) => (
                      <option key={d} value={d}>
                        {ETIQUETAS_DESTINO_PREFIJO[d]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <label className="flex cursor-pointer items-center gap-2 text-xs text-tinta-suave">
                  <input
                    type="checkbox"
                    className="size-4 accent-herbario"
                    checked={conservarPrefijo}
                    onChange={(e) => setConservarPrefijo(e.target.checked)}
                  />
                  <span>
                    Incluir el prefijo en el resultado{' '}
                    <span className="font-mono text-[11px] text-tinta">
                      ({conservarPrefijo ? 'MCN-042' : '042'})
                    </span>
                  </span>
                </label>
                <button
                  type="submit"
                  disabled={!prefijo.trim()}
                  className="inline-flex min-h-9 cursor-pointer items-center rounded-lg border border-herbario-borde bg-herbario-claro px-3 text-xs font-semibold text-herbario-oscuro transition-colors hover:bg-herbario hover:text-marfil disabled:cursor-not-allowed disabled:border-borde disabled:bg-marfil disabled:text-tinta-suave disabled:opacity-50"
                >
                  + Añadir regla
                </button>
              </div>
            </form>

            {reglas.prefijos.length > 0 && (
              <ul className="space-y-1.5">
                {reglas.prefijos.map((r, idx) => (
                  <li
                    key={`${r.prefijo}-${r.destino}-${idx}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-borde bg-marfil px-3 py-2 text-xs"
                  >
                    <span className="flex flex-wrap items-center gap-1.5">
                      <code className="rounded bg-archivo px-1.5 py-0.5 font-mono font-semibold text-tinta">
                        {r.prefijo}
                      </code>
                      <span className="font-mono text-herbario">→</span>
                      <span className="font-medium text-tinta">{ETIQUETAS_DESTINO_PREFIJO[r.destino]}</span>
                      {r.conservarPrefijo && (
                        <span className="rounded border border-borde bg-papel px-1.5 py-0.5 font-mono text-[10px] text-tinta-suave">
                          conserva prefijo
                        </span>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => quitarPrefijo(idx)}
                      className="cursor-pointer rounded px-2 py-1 text-xs font-semibold text-terracota hover:bg-terracota-claro"
                    >
                      Quitar
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* 2. Equivalencias de localidades / sectores / abreviaturas */}
          <section className="space-y-2.5 border-t border-borde pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-grid size-5 shrink-0 place-items-center rounded bg-herbario-claro font-mono text-[11px] font-bold text-herbario">
                  2
                </span>
                <h3 className="text-sm font-bold text-tinta">Lugares y abreviaturas</h3>
                {reglas.localidades.length > 0 && (
                  <span className="rounded bg-herbario px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums text-marfil">
                    {reglas.localidades.length}
                  </span>
                )}
              </div>
              <span className="font-mono text-[11px] text-tinta-suave">
                <code className="rounded bg-archivo px-1 py-0.5 text-tinta">Pto. Ayacucho</code> → Amazonas
              </span>
            </div>

            <form onSubmit={agregarLocalidad} className="space-y-2.5 rounded-xl border border-borde bg-papel/75 p-3">
              <div className="grid items-end gap-2 sm:grid-cols-[minmax(0,1.25fr)_auto_minmax(0,1.1fr)_minmax(0,0.85fr)]">
                <label className="flex min-w-0 flex-col gap-1">
                  <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-tinta-suave">
                    Localidad / sector / abrev.
                  </span>
                  <input
                    type="text"
                    placeholder="Ej. Acapulco, Pto. Ayacucho"
                    className={`${CLASE_ENTRADA} text-xs`}
                    value={terminoLoc}
                    onChange={(e) => setTerminoLoc(e.target.value)}
                  />
                </label>

                <span
                  aria-hidden
                  className="hidden pb-2.5 font-mono text-sm font-bold text-herbario sm:inline-block"
                >
                  →
                </span>

                <label className="flex min-w-0 flex-col gap-1">
                  <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-tinta-suave">
                    Estado / provincia
                  </span>
                  <input
                    type="text"
                    placeholder="Ej. Guerrero, Amazonas"
                    className={`${CLASE_ENTRADA} text-xs`}
                    value={estadoLoc}
                    onChange={(e) => setEstadoLoc(e.target.value)}
                  />
                </label>

                <label className="flex min-w-0 flex-col gap-1">
                  <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-tinta-suave">
                    País
                  </span>
                  <select
                    className={`${CLASE_ENTRADA} text-xs`}
                    value={paisLoc}
                    onChange={(e) => setPaisLoc(e.target.value as '' | 'VE' | 'MX')}
                  >
                    <option value="">Automático</option>
                    <option value="VE">VE · Venezuela</option>
                    <option value="MX">MX · México</option>
                  </select>
                </label>
              </div>
              <div className="flex justify-end pt-0.5">
                <button
                  type="submit"
                  disabled={!terminoLoc.trim() || !estadoLoc.trim()}
                  className="inline-flex min-h-9 cursor-pointer items-center rounded-lg border border-herbario-borde bg-herbario-claro px-3 text-xs font-semibold text-herbario-oscuro transition-colors hover:bg-herbario hover:text-marfil disabled:cursor-not-allowed disabled:border-borde disabled:bg-marfil disabled:text-tinta-suave disabled:opacity-50"
                >
                  + Añadir lugar
                </button>
              </div>
            </form>

            {reglas.localidades.length > 0 && (
              <ul className="space-y-1.5">
                {reglas.localidades.map((r, idx) => (
                  <li
                    key={`${r.termino}-${idx}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-borde bg-marfil px-3 py-2 text-xs"
                  >
                    <span className="flex flex-wrap items-center gap-1.5">
                      <code className="rounded bg-archivo px-1.5 py-0.5 font-mono font-semibold text-tinta">
                        {r.termino}
                      </code>
                      <span className="font-mono text-herbario">→</span>
                      <span className="font-medium text-tinta">{r.estado}</span>
                      {r.codigoPais && (
                        <span className="rounded border border-borde bg-papel px-1.5 py-0.5 font-mono text-[10px] font-semibold text-herbario">
                          {r.codigoPais}
                        </span>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => quitarLocalidad(idx)}
                      className="cursor-pointer rounded px-2 py-1 text-xs font-semibold text-terracota hover:bg-terracota-claro"
                    >
                      Quitar
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* 3. Membretes institucionales propios a ignorar */}
          <section className="space-y-2.5 border-t border-borde pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-grid size-5 shrink-0 place-items-center rounded bg-herbario-claro font-mono text-[11px] font-bold text-herbario">
                  3
                </span>
                <h3 className="text-sm font-bold text-tinta">Membretes a ignorar</h3>
                {reglas.membretesIgnorados.length > 0 && (
                  <span className="rounded bg-herbario px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums text-marfil">
                    {reglas.membretesIgnorados.length}
                  </span>
                )}
              </div>
              <span className="text-[11px] text-tinta-suave">Omitir encabezados impresos del museo</span>
            </div>

            <form
              onSubmit={agregarMembrete}
              className="flex flex-col items-stretch gap-2 rounded-xl border border-borde bg-papel/75 p-3 sm:flex-row sm:items-end"
            >
              <label className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-tinta-suave">
                  Texto del encabezado a omitir
                </span>
                <input
                  type="text"
                  placeholder="Ej. FUNDACIÓN LA SALLE, MUSEO DE HISTORIA NATURAL"
                  className={`${CLASE_ENTRADA} text-xs`}
                  value={membrete}
                  onChange={(e) => setMembrete(e.target.value)}
                />
              </label>
              <button
                type="submit"
                disabled={!membrete.trim()}
                className="inline-flex min-h-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-herbario-borde bg-herbario-claro px-3.5 text-xs font-semibold text-herbario-oscuro transition-colors hover:bg-herbario hover:text-marfil disabled:cursor-not-allowed disabled:border-borde disabled:bg-marfil disabled:text-tinta-suave disabled:opacity-50"
              >
                + Añadir
              </button>
            </form>

            {reglas.membretesIgnorados.length > 0 && (
              <ul className="flex flex-wrap gap-1.5">
                {reglas.membretesIgnorados.map((m, idx) => (
                  <li
                    key={`${m}-${idx}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-borde bg-marfil py-1 pr-2 pl-3 text-xs text-tinta"
                  >
                    <span className="font-mono text-[11px]">{m}</span>
                    <button
                      type="button"
                      aria-label={`Quitar membrete ${m}`}
                      onClick={() => quitarMembrete(idx)}
                      className="cursor-pointer rounded-full px-1.5 py-0.5 text-[11px] font-bold text-terracota hover:bg-terracota-claro"
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-borde bg-papel/80 px-5 py-3">
          {hayReglas ? (
            <button
              type="button"
              onClick={() => persistir(reglasLocalesVacias())}
              className="cursor-pointer rounded-md px-2.5 py-1.5 text-xs font-semibold text-terracota hover:bg-terracota-claro"
            >
              Limpiar todas las reglas
            </button>
          ) : (
            <span className="text-xs text-tinta-suave">Guardado localmente en este navegador.</span>
          )}
          <Boton variante="principal" className="min-h-10 px-4 text-xs" onClick={onCerrar}>
            Listo
          </Boton>
        </footer>
      </div>
    </dialog>
  );
}
