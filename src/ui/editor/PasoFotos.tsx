/**
 * Paso 1 · Fotos: tomar o elegir imágenes de la pieza y de su ficha.
 * En el móvil, el botón abre directamente la cámara trasera.
 */
import { useEffect, useRef, useState } from 'react';
import { tipoMime, type RolArchivo } from '../../schema/index.ts';
import { eliminarArchivoDeRegistro, obtenerMiniatura } from '../../db/database.ts';
import { Aviso, Boton, CLASE_ENTRADA, Campo } from '../componentes/basicos.tsx';
import { useEdicionActual } from './edicion.tsx';
import { OPC_ROL_ARCHIVO } from './opciones.ts';

const ROLES_FUENTE: RolArchivo[] = ['ficha', 'etiqueta', 'libro_catalogo'];

export function PasoFotos() {
  const e = useEdicionActual();
  const [rolNuevo, setRolNuevo] = useState<RolArchivo>(e.registro.archivos.length === 0 ? 'especimen' : 'ficha');
  const [error, setError] = useState<string>();
  const [subiendo, setSubiendo] = useState(false);
  const entrada = useRef<HTMLInputElement>(null);

  async function agregar(archivos: FileList | null) {
    if (!archivos?.length) return;
    setError(undefined);
    setSubiendo(true);
    try {
      let r = e.registro;
      const imagenes: { archivoId: string; file: Blob }[] = [];
      for (const file of Array.from(archivos)) {
        if (!tipoMime.safeParse(file.type).success) {
          setError(`«${file.name}» tiene un formato no admitido (${file.type || 'desconocido'}). Use JPG o PNG; las fotos HEIC del iPhone hay que convertirlas.`);
          continue;
        }
        const id = crypto.randomUUID();
        const archivo = { id, rol: rolNuevo, nombreOriginal: file.name || `foto-${id.slice(0, 8)}.jpg`, mime: file.type, fechaCaptura: new Date().toISOString().slice(0, 10) };
        r = { ...r, archivos: [...r.archivos, archivo as (typeof r.archivos)[number]] };
        // La foto de la ficha queda enlazada como fuente de los datos (procedencia).
        if (ROLES_FUENTE.includes(rolNuevo)) {
          const proc = r.procedencia ?? { fuente: rolNuevo === 'etiqueta' ? 'etiqueta_pieza' : rolNuevo === 'libro_catalogo' ? 'libro_catalogo' : 'ficha_papel', metodo: 'transcripcion_manual', archivoFuenteIds: [], porCampo: {} };
          r = { ...r, procedencia: { ...proc, archivoFuenteIds: [...proc.archivoFuenteIds, id] } };
        }
        imagenes.push({ archivoId: id, file });
      }
      if (imagenes.length) {
        const guardado = await e.guardarAhora(imagenes, r);
        if (!guardado) setError('No se pudieron guardar las fotos. Revise los datos marcados en los otros pasos.');
        if (rolNuevo === 'especimen') setRolNuevo('ficha');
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

  return (
    <div className="space-y-5">
      <p className="text-tinta/80">
        Fotografía la pieza y su ficha. Buena luz, fondo liso, una regla al lado y el número de catálogo visible.
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        {e.registro.archivos.map((a, i) => (
          <figure key={a.id} className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-tinta/10">
            <Imagen archivoId={a.id} />
            <figcaption className="space-y-2 p-3">
              <select
                aria-label={`Qué muestra la imagen ${i + 1}`}
                className={CLASE_ENTRADA}
                value={a.rol}
                onChange={(ev) => e.cambiar(['archivos', i, 'rol'], ev.target.value)}
              >
                {OPC_ROL_ARCHIVO.map((o) => <option key={o.valor} value={o.valor}>{o.texto}</option>)}
              </select>
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="truncate text-tinta/60">{a.nombreOriginal}</span>
                <Boton variante="enlace" className="text-coral" onClick={() => void quitar(a.id)}>Quitar</Boton>
              </div>
            </figcaption>
          </figure>
        ))}
      </div>

      <div className="space-y-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-tinta/10">
        <Campo etiqueta="¿Qué vas a fotografiar?">
          {(p) => (
            <select {...p} className={CLASE_ENTRADA} value={rolNuevo} onChange={(ev) => setRolNuevo(ev.target.value as RolArchivo)}>
              {OPC_ROL_ARCHIVO.map((o) => <option key={o.valor} value={o.valor}>{o.texto}</option>)}
            </select>
          )}
        </Campo>
        <input
          ref={entrada}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/tiff"
          capture="environment"
          multiple
          className="sr-only"
          id="entrada-fotos"
          onChange={(ev) => void agregar(ev.target.files)}
        />
        <label htmlFor="entrada-fotos" className={`flex min-h-14 cursor-pointer items-center justify-center rounded-xl bg-tinta px-5 text-lg font-semibold text-crema shadow-sm hover:bg-turquesa ${subiendo ? 'opacity-50' : ''}`}>
          📷 {subiendo ? 'Guardando…' : 'Tomar o elegir foto'}
        </label>
      </div>

      {error && <Aviso tipo="error">{error}</Aviso>}
    </div>
  );
}

export function Imagen({ archivoId }: { archivoId: string }) {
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
    <img src={url} alt="" className="aspect-[4/3] w-full bg-crema object-contain" />
  ) : (
    <div className="grid aspect-[4/3] place-items-center bg-crema text-sm text-tinta/50">Sin vista previa</div>
  );
}
