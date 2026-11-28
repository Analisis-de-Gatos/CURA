/**
 * Paso 1 · Fotos: captura directa en un toque (Foto de la pieza / Ficha en papel),
 * arrastrar y soltar en toda la ventana con viñeta oscura de confirmación,
 * y selector único de tipo por imagen.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { tipoMime, type RolArchivo } from '../../schema/index.ts';
import { eliminarArchivoDeRegistro, obtenerMiniatura } from '../../db/database.ts';
import { Aviso, Boton } from '../componentes/basicos.tsx';
import { useEdicionActual } from './edicion.tsx';
import { OPC_ROL_ARCHIVO } from './opciones.ts';

const ROLES_FUENTE: RolArchivo[] = ['ficha', 'etiqueta', 'libro_catalogo'];

function traeArchivos(ev: DragEvent): boolean {
  const tipos = ev.dataTransfer?.types;
  return Boolean(tipos && Array.from(tipos).includes('Files'));
}

export function PasoFotos() {
  const e = useEdicionActual();
  const [error, setError] = useState<string>();
  const [subiendo, setSubiendo] = useState(false);
  const [arrastrando, setArrastrando] = useState(false);
  const rolPendiente = useRef<RolArchivo>('especimen');
  const profundidadArrastre = useRef(0);
  const entrada = useRef<HTMLInputElement>(null);

  const rolSugeridoArrastre: RolArchivo = !e.registro.archivos.some((a) => a.rol === 'especimen')
    ? 'especimen'
    : !e.registro.archivos.some((a) => ROLES_FUENTE.includes(a.rol))
      ? 'ficha'
      : 'especimen';

  function abrirSelector(rol: RolArchivo) {
    if (subiendo) return;
    rolPendiente.current = rol;
    entrada.current?.click();
  }

  const agregar = useCallback(
    async (archivos: FileList | null, rolForzado?: RolArchivo) => {
      if (!archivos?.length) return;
      const rol = rolForzado ?? rolPendiente.current;
      setError(undefined);
      setSubiendo(true);
      try {
        let r = e.registro;
        const imagenes: { archivoId: string; file: Blob }[] = [];
        for (const file of Array.from(archivos)) {
          if (!tipoMime.safeParse(file.type).success) {
            setError(
              `«${file.name}» tiene un formato no admitido (${file.type || 'desconocido'}). Use JPG o PNG; las fotos HEIC del iPhone hay que convertirlas.`,
            );
            continue;
          }
          const id = crypto.randomUUID();
          const archivo = {
            id,
            rol,
            nombreOriginal: file.name || `foto-${id.slice(0, 8)}.jpg`,
            mime: file.type,
            fechaCaptura: new Date().toISOString().slice(0, 10),
          };
          r = { ...r, archivos: [...r.archivos, archivo as (typeof r.archivos)[number]] };
          if (ROLES_FUENTE.includes(rol)) {
            const proc = r.procedencia ?? {
              fuente:
                rol === 'etiqueta'
                  ? 'etiqueta_pieza'
                  : rol === 'libro_catalogo'
                    ? 'libro_catalogo'
                    : 'ficha_papel',
              metodo: 'transcripcion_manual',
              archivoFuenteIds: [],
              porCampo: {},
            };
            r = { ...r, procedencia: { ...proc, archivoFuenteIds: [...proc.archivoFuenteIds, id] } };
          }
          imagenes.push({ archivoId: id, file });
        }
        if (imagenes.length) {
          const guardado = await e.guardarAhora(imagenes, r);
          if (!guardado) setError('No se pudieron guardar las fotos. Revise los datos marcados en los otros pasos.');
        }
      } finally {
        setSubiendo(false);
        if (entrada.current) entrada.current.value = '';
      }
    },
    [e],
  );

  // Hitbox global en toda la ventana para arrastrar y soltar imágenes sin fallar el objetivo.
  useEffect(() => {
    const alEntrar = (ev: DragEvent) => {
      if (!traeArchivos(ev)) return;
      ev.preventDefault();
      profundidadArrastre.current += 1;
      setArrastrando(true);
    };

    const alArrastrarSobre = (ev: DragEvent) => {
      if (!traeArchivos(ev)) return;
      ev.preventDefault();
      if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'copy';
      if (!arrastrando) setArrastrando(true);
    };

    const alSalir = (ev: DragEvent) => {
      if (profundidadArrastre.current <= 0) return;
      profundidadArrastre.current -= 1;
      if (profundidadArrastre.current <= 0 || ev.relatedTarget === null) {
        profundidadArrastre.current = 0;
        setArrastrando(false);
      }
    };

    const alSoltar = (ev: DragEvent) => {
      if (!traeArchivos(ev)) return;
      ev.preventDefault();
      profundidadArrastre.current = 0;
      setArrastrando(false);
      if (ev.dataTransfer?.files?.length) {
        void agregar(ev.dataTransfer.files, rolSugeridoArrastre);
      }
    };

    const reiniciar = () => {
      profundidadArrastre.current = 0;
      setArrastrando(false);
    };

    window.addEventListener('dragenter', alEntrar);
    window.addEventListener('dragover', alArrastrarSobre);
    window.addEventListener('dragleave', alSalir);
    window.addEventListener('drop', alSoltar);
    window.addEventListener('blur', reiniciar);
    return () => {
      window.removeEventListener('dragenter', alEntrar);
      window.removeEventListener('dragover', alArrastrarSobre);
      window.removeEventListener('dragleave', alSalir);
      window.removeEventListener('drop', alSoltar);
      window.removeEventListener('blur', reiniciar);
    };
  }, [agregar, arrastrando, rolSugeridoArrastre]);

  async function quitar(archivoId: string) {
    await e.guardarAhora();
    await eliminarArchivoDeRegistro(e.registro.id, archivoId);
    await e.recargar();
  }

  return (
    <div className="space-y-5">
      <p className="text-[15px] leading-relaxed text-tinta-suave">
        Fotografía la pieza (espécimen u obra) y su ficha en papel. Busca buena luz, fondo liso y el número de catálogo visible. Puedes subir varias vistas; todas se conservan en su resolución original en este dispositivo.
      </p>

      {/* Galería de fotos ya adjuntas (imagen limpia sin superposiciones; Tipo único en el pie) */}
      {e.registro.archivos.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {e.registro.archivos.map((a, i) => (
            <figure
              key={a.id}
              className="ficha-gabinete overflow-hidden rounded-xl transition-[border-color,box-shadow] duration-150 hover:border-borde-fuerte"
            >
              <div className="border-b border-borde bg-archivo/70">
                <Imagen archivoId={a.id} />
              </div>
              <figcaption className="space-y-2.5 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="shrink-0 rounded bg-archivo px-1.5 py-0.5 font-mono text-[10.5px] font-semibold tabular-nums text-tinta-suave">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span className="truncate font-mono text-xs text-tinta-suave" title={a.nombreOriginal}>
                      {a.nombreOriginal}
                    </span>
                  </div>
                  <Boton variante="enlacePeligro" className="min-h-9 shrink-0 text-xs" onClick={() => void quitar(a.id)}>
                    Quitar
                  </Boton>
                </div>
                <div className="flex items-center gap-2 border-t border-borde/70 pt-2.5">
                  <label
                    htmlFor={`rol-foto-${a.id}`}
                    className="shrink-0 font-mono text-[11px] font-medium text-tinta-suave"
                  >
                    Tipo:
                  </label>
                  <select
                    id={`rol-foto-${a.id}`}
                    aria-label={`Tipo de la imagen ${i + 1}`}
                    className="min-h-9 w-full rounded-md border border-borde bg-papel/80 px-2.5 py-1 text-xs font-medium text-tinta transition-colors focus:border-herbario focus:bg-marfil focus:outline-none focus:ring-2 focus:ring-herbario/15"
                    value={a.rol}
                    onChange={(ev) => e.cambiar(['archivos', i, 'rol'], ev.target.value)}
                  >
                    {OPC_ROL_ARCHIVO.map((o) => (
                      <option key={o.valor} value={o.valor}>
                        {o.texto}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1 border-t border-borde/70 pt-2.5">
                  <label
                    htmlFor={`alt-foto-${a.id}`}
                    className="flex flex-wrap items-baseline justify-between gap-1 text-xs font-semibold text-tinta"
                  >
                    <span>Descripción accesible (texto alternativo)</span>
                    <span className="font-mono text-[10.5px] font-normal text-tinta-suave/80">alt</span>
                  </label>
                  <input
                    id={`alt-foto-${a.id}`}
                    className="min-h-9 w-full rounded-md border border-borde bg-papel/80 px-2.5 py-1.5 text-xs text-tinta placeholder:text-tinta-suave/60 transition-colors focus:border-herbario focus:bg-marfil focus:outline-none focus:ring-2 focus:ring-herbario/15"
                    placeholder="Describe brevemente qué se ve (para personas con discapacidad visual)…"
                    value={a.descripcion ?? ''}
                    onChange={(ev) => e.cambiar(['archivos', i, 'descripcion'], ev.target.value || undefined)}
                  />
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      )}

      {/* Zona de carga rápida con 2 botones fijos y previsibles */}
      <div className="bandeja-gabinete space-y-4 rounded-2xl border-dashed border-borde-fuerte p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-lg font-semibold text-tinta">
            {subiendo ? 'Guardando imagen en el dispositivo…' : 'Añadir fotos o escaneos'}
          </h3>
          <span className="font-mono text-[11px] text-tinta-suave">JPG · PNG · WEBP · TIFF</span>
        </div>

        <input
          ref={entrada}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/tiff"
          capture="environment"
          multiple
          className="sr-only"
          onChange={(ev) => void agregar(ev.target.files)}
        />

        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            disabled={subiendo}
            onClick={() => abrirSelector('especimen')}
            className="btn-tactil-principal flex min-h-16 cursor-pointer items-center gap-3.5 rounded-xl px-4 py-3 text-left text-marfil disabled:cursor-not-allowed disabled:opacity-55"
          >
            <span aria-hidden className="inline-grid size-10 shrink-0 place-items-center rounded-lg bg-marfil/15 text-marfil">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z" />
                <circle cx="12" cy="13" r="3" />
              </svg>
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-bold leading-tight">+ Foto de la pieza</span>
              <span className="mt-0.5 block text-xs text-marfil/80">Espécimen, fósil u obra principal</span>
            </span>
          </button>

          <button
            type="button"
            disabled={subiendo}
            onClick={() => abrirSelector('ficha')}
            className="btn-tactil-secundario flex min-h-16 cursor-pointer items-center gap-3.5 rounded-xl px-4 py-3 text-left text-tinta disabled:cursor-not-allowed disabled:opacity-55"
          >
            <span aria-hidden className="inline-grid size-10 shrink-0 place-items-center rounded-lg bg-ambar-claro text-ambar-tinta">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect x="4" y="3" width="16" height="18" rx="2" />
                <path d="M8 8h8" />
                <path d="M8 12h8" />
                <path d="M8 16h5" />
              </svg>
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-bold leading-tight">+ Ficha en papel</span>
              <span className="mt-0.5 block text-xs text-tinta-suave">Aparece con zoom en Paso 2 · Ficha</span>
            </span>
          </button>
        </div>

        <p className="border-t border-borde/80 pt-3 text-xs leading-relaxed text-tinta-suave">
          ¿También tienes una <strong className="font-semibold text-tinta">etiqueta</strong>,{' '}
          <strong className="font-semibold text-tinta">página de libro</strong>,{' '}
          <strong className="font-semibold text-tinta">detalle</strong> o foto de{' '}
          <strong className="font-semibold text-tinta">contexto</strong>? Súbela con cualquiera de los botones (o arrástrala a cualquier parte de la pantalla) y elige su <strong className="font-semibold text-tinta">Tipo</strong> debajo de la imagen.
        </p>
      </div>

      {error && <Aviso tipo="error">{error}</Aviso>}

      {/* Viñeta de pantalla completa montada en document.body (evita recorte por transform de ancestros) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <div
            aria-hidden={!arrastrando}
            className={`pointer-events-none fixed inset-0 z-50 grid place-items-center p-6 transition-opacity duration-180 ${
              arrastrando ? 'opacity-100' : 'opacity-0'
            }`}
            style={{
              background:
                'radial-gradient(ellipse at center, rgba(10, 22, 26, 0.42) 0%, rgba(6, 14, 17, 0.76) 100%)',
              backdropFilter: arrastrando ? 'blur(2px)' : 'none',
            }}
          >
            <div
              className={`w-full max-w-md rounded-2xl border-2 border-dashed border-papel/75 bg-tinta/95 px-7 py-8 text-center text-papel shadow-[0_24px_60px_rgba(0,0,0,0.45)] transition-transform duration-180 ${
                arrastrando ? 'scale-100' : 'scale-95'
              }`}
            >
              <span
                aria-hidden
                className="mx-auto mb-3.5 inline-grid size-14 place-items-center rounded-2xl bg-herbario text-marfil shadow-[0_6px_18px_rgba(31,110,92,0.45)]"
              >
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 16V4" />
                  <path d="m7 9 5-5 5 5" />
                  <path d="M4 20h16" />
                </svg>
              </span>
              <p className="text-xl font-bold tracking-[-0.02em] text-papel">Suelta la imagen aquí</p>
              <p className="mt-1.5 text-sm leading-relaxed text-papel/80">
                Se añadirá como{' '}
                <strong className="font-semibold text-papel">
                  {rolSugeridoArrastre === 'ficha' ? 'Ficha en papel' : 'Foto de la pieza'}
                </strong>{' '}
                (luego puedes cambiar su Tipo).
              </p>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

export function Imagen({ archivoId, compacta = false }: { archivoId: string; compacta?: boolean }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    let creada: string | undefined;
    let vigente = true;
    void obtenerMiniatura(archivoId).then((b) => {
      if (b && vigente) {
        creada = URL.createObjectURL(b);
        setUrl(creada);
      }
    });
    return () => {
      vigente = false;
      if (creada) URL.revokeObjectURL(creada);
    };
  }, [archivoId]);
  return url ? (
    <img src={url} alt="" className="aspect-[4/3] w-full bg-archivo object-contain" />
  ) : (
    <div
      className={`grid aspect-[4/3] place-items-center bg-archivo text-center font-mono text-tinta-suave/70 ${
        compacta ? 'text-[10px] tracking-[0.08em]' : 'px-2 text-xs'
      }`}
    >
      {compacta ? 'IMG' : 'Sin vista previa local'}
    </div>
  );
}
