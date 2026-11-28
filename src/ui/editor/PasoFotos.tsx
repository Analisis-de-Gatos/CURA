/**
 * Paso 1 · Fotos: captura directa en un toque por tipo de imagen (sin desplegables
 * redundantes), soporte de arrastrar y soltar en escritorio y gestión limpia de fotos.
 */
import { useEffect, useRef, useState, type DragEvent } from 'react';
import { ETIQUETAS_ROL_ARCHIVO, tipoMime, type RolArchivo } from '../../schema/index.ts';
import { eliminarArchivoDeRegistro, obtenerMiniatura } from '../../db/database.ts';
import { Aviso, Boton } from '../componentes/basicos.tsx';
import { useEdicionActual } from './edicion.tsx';
import { OPC_ROL_ARCHIVO } from './opciones.ts';

const ROLES_FUENTE: RolArchivo[] = ['ficha', 'etiqueta', 'libro_catalogo'];

const ROLES_SECUNDARIOS: readonly { rol: RolArchivo; etiqueta: string }[] = [
  { rol: 'etiqueta', etiqueta: 'Etiqueta' },
  { rol: 'libro_catalogo', etiqueta: 'Libro de catálogo' },
  { rol: 'detalle', etiqueta: 'Detalle' },
  { rol: 'contexto', etiqueta: 'Contexto' },
];

export function PasoFotos() {
  const e = useEdicionActual();
  const [error, setError] = useState<string>();
  const [subiendo, setSubiendo] = useState(false);
  const [arrastrando, setArrastrando] = useState(false);
  const rolPendiente = useRef<RolArchivo>('especimen');
  const entrada = useRef<HTMLInputElement>(null);

  const tieneFotoPieza = e.registro.archivos.some((a) => a.rol === 'especimen');
  const tieneFicha = e.registro.archivos.some((a) => ROLES_FUENTE.includes(a.rol));

  function abrirSelector(rol: RolArchivo) {
    if (subiendo) return;
    rolPendiente.current = rol;
    entrada.current?.click();
  }

  async function agregar(archivos: FileList | null, rolForzado?: RolArchivo) {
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
  }

  async function quitar(archivoId: string) {
    await e.guardarAhora();
    await eliminarArchivoDeRegistro(e.registro.id, archivoId);
    await e.recargar();
  }

  function alArrastrarSobre(ev: DragEvent<HTMLDivElement>) {
    ev.preventDefault();
    if (!arrastrando) setArrastrando(true);
  }

  function alSalirArrastre(ev: DragEvent<HTMLDivElement>) {
    if (!ev.currentTarget.contains(ev.relatedTarget as Node | null)) {
      setArrastrando(false);
    }
  }

  function alSoltar(ev: DragEvent<HTMLDivElement>) {
    ev.preventDefault();
    setArrastrando(false);
    const rolSugerido: RolArchivo = !tieneFotoPieza ? 'especimen' : !tieneFicha ? 'ficha' : 'especimen';
    void agregar(ev.dataTransfer.files, rolSugerido);
  }

  return (
    <div className="space-y-5">
      <p className="text-[15px] leading-relaxed text-tinta-suave">
        Fotografía la pieza (espécimen u obra) y su ficha en papel. Busca buena luz, fondo liso y el número de catálogo visible. Puedes subir varias vistas; todas se conservan en su resolución original en este dispositivo.
      </p>

      {/* Galería de fotos ya adjuntas */}
      {e.registro.archivos.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {e.registro.archivos.map((a, i) => (
            <figure
              key={a.id}
              className="ficha-gabinete overflow-hidden rounded-xl transition-[border-color,box-shadow] duration-150 hover:border-borde-fuerte"
            >
              <div className="relative border-b border-borde bg-archivo/70">
                <Imagen archivoId={a.id} />
                <span className="absolute top-2.5 left-2.5 rounded-md border border-tinta/15 bg-marfil/95 px-2.5 py-1 font-mono text-[10.5px] font-semibold text-tinta shadow-[0_1px_4px_rgba(20,45,53,0.1)] backdrop-blur-xs">
                  {String(i + 1).padStart(2, '0')} · {ETIQUETAS_ROL_ARCHIVO[a.rol]}
                </span>
              </div>
              <figcaption className="space-y-2.5 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-mono text-xs text-tinta-suave" title={a.nombreOriginal}>
                    {a.nombreOriginal}
                  </span>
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
                    aria-label={`Cambiar tipo de imagen ${i + 1}`}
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
              </figcaption>
            </figure>
          ))}
        </div>
      )}

      {/* Zona de carga rápida en 1 toque (sin desplegable redundante) */}
      <div
        onDragOver={alArrastrarSobre}
        onDragLeave={alSalirArrastre}
        onDrop={alSoltar}
        className={`bandeja-gabinete space-y-4 rounded-2xl border-dashed p-5 transition-[border-color,background-color,box-shadow] duration-150 ${
          arrastrando
            ? 'border-herbario bg-herbario-claro/65 shadow-[inset_0_0_0_2px_rgba(31,110,92,0.28)]'
            : 'border-borde-fuerte'
        }`}
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-serif text-lg font-semibold text-tinta">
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

        {/* 2 botones directos principales: cubren el 90% de las capturas en 1 clic */}
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            disabled={subiendo}
            onClick={() => abrirSelector('especimen')}
            className={`flex min-h-16 cursor-pointer items-center gap-3.5 rounded-xl px-4 py-3 text-left disabled:cursor-not-allowed disabled:opacity-55 ${
              !tieneFotoPieza
                ? 'btn-tactil-principal text-marfil'
                : 'btn-tactil-secundario text-tinta'
            }`}
          >
            <span
              aria-hidden
              className={`inline-grid size-10 shrink-0 place-items-center rounded-lg ${
                !tieneFotoPieza ? 'bg-marfil/15 text-marfil' : 'bg-herbario-claro text-herbario'
              }`}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z" />
                <circle cx="12" cy="13" r="3" />
              </svg>
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-bold leading-tight">+ Foto de la pieza</span>
              <span
                className={`mt-0.5 block text-xs ${
                  !tieneFotoPieza ? 'text-marfil/80' : 'text-tinta-suave'
                }`}
              >
                {tieneFotoPieza ? 'Añadir otra vista del espécimen u obra' : 'Espécimen, fósil u obra principal'}
              </span>
            </span>
          </button>

          <button
            type="button"
            disabled={subiendo}
            onClick={() => abrirSelector('ficha')}
            className={`flex min-h-16 cursor-pointer items-center gap-3.5 rounded-xl px-4 py-3 text-left disabled:cursor-not-allowed disabled:opacity-55 ${
              tieneFotoPieza && !tieneFicha
                ? 'btn-tactil-principal text-marfil'
                : 'btn-tactil-secundario text-tinta'
            }`}
          >
            <span
              aria-hidden
              className={`inline-grid size-10 shrink-0 place-items-center rounded-lg ${
                tieneFotoPieza && !tieneFicha ? 'bg-marfil/15 text-marfil' : 'bg-ambar-claro text-ambar-tinta'
              }`}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect x="4" y="3" width="16" height="18" rx="2" />
                <path d="M8 8h8" />
                <path d="M8 12h8" />
                <path d="M8 16h5" />
              </svg>
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-bold leading-tight">+ Ficha en papel</span>
              <span
                className={`mt-0.5 block text-xs ${
                  tieneFotoPieza && !tieneFicha ? 'text-marfil/80' : 'text-tinta-suave'
                }`}
              >
                {tieneFicha ? 'Añadir reverso u otra hoja' : 'Aparece con zoom en Paso 2 · Ficha'}
              </span>
            </span>
          </button>
        </div>

        {/* Pastillas secundarias de 1 toque para otros tipos */}
        <div className="flex flex-wrap items-center gap-2 border-t border-borde/80 pt-3">
          <span className="font-mono text-[11px] font-medium text-tinta-suave">Otros tipos:</span>
          {ROLES_SECUNDARIOS.map((item) => (
            <button
              key={item.rol}
              type="button"
              disabled={subiendo}
              onClick={() => abrirSelector(item.rol)}
              className="btn-tactil-secundario min-h-9 cursor-pointer rounded-full px-3 text-xs font-semibold text-tinta disabled:opacity-50"
            >
              + {item.etiqueta}
            </button>
          ))}
        </div>

        <p className="hidden text-xs text-tinta-suave/85 sm:block">
          También puedes arrastrar y soltar archivos directamente en este recuadro.
        </p>
      </div>

      {error && <Aviso tipo="error">{error}</Aviso>}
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
