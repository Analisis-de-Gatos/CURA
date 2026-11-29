/** Modal reutilizable para crear una nueva colección en el museo (usado en Inicio y Museo). */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ETIQUETAS_PERFIL,
  PERFILES,
  type ConfiguracionMuseo,
  type Perfil,
} from '../../schema/index.ts';
import { ErrorValidacion, guardarConfiguracionMuseo } from '../../db/database.ts';
import { Aviso, Boton, CLASE_ENTRADA, Campo } from './basicos.tsx';

export function ModalNuevaColeccion({
  abierto,
  config,
  onCerrar,
  onCreada,
}: {
  abierto: boolean;
  config: ConfiguracionMuseo;
  onCerrar: () => void;
  onCreada: (coleccion: { nombre: string; codigo: string }) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [nombre, setNombre] = useState('');
  const [codigo, setCodigo] = useState('');
  const [perfil, setPerfil] = useState<Perfil>('biologico');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (abierto && !dialog.open) {
      setNombre('');
      setCodigo('');
      setPerfil('biologico');
      setError(undefined);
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

  async function guardar(ev: FormEvent) {
    ev.preventDefault();
    setError(undefined);
    const nombreLimpio = nombre.trim();
    const codigoLimpio = codigo.trim().toUpperCase();
    if (!nombreLimpio) {
      setError('Escribe un nombre para la colección.');
      return;
    }
    if (!codigoLimpio || /\s/.test(codigoLimpio)) {
      setError('Escribe unas siglas cortas sin espacios (ej. BOT, MAM, PINT).');
      return;
    }
    if (config.colecciones.some((c) => c.codigo.toUpperCase() === codigoLimpio)) {
      setError(`Ya existe una colección con las siglas «${codigoLimpio}». Elige otras.`);
      return;
    }

    setGuardando(true);
    try {
      await guardarConfiguracionMuseo({
        ...config,
        colecciones: [
          ...config.colecciones,
          {
            nombre: nombreLimpio,
            codigo: codigoLimpio,
            perfilPredeterminado: perfil,
          },
        ],
        modificado: new Date().toISOString(),
      });
      onCreada({ nombre: nombreLimpio, codigo: codigoLimpio });
    } catch (e) {
      if (e instanceof ErrorValidacion) {
        setError(e.errores[0]?.mensaje ?? e.message);
      } else {
        setError(e instanceof Error ? e.message : 'No se pudo guardar la colección.');
      }
    } finally {
      setGuardando(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-label="Crear nueva colección"
      className="modal-terminos"
    >
      <form onSubmit={(ev) => void guardar(ev)} className="flex max-h-[88dvh] flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-borde bg-papel/80 px-5 py-4">
          <div>
            <h2 className="font-serif text-xl font-bold text-tinta">Nueva colección</h2>
            <p className="text-xs text-tinta-suave">
              Agrupa piezas de un mismo tipo para organizar el catálogo y elegirla al registrar.
            </p>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            className="inline-flex min-h-10 cursor-pointer items-center rounded-lg border border-borde bg-marfil px-3 text-xs font-semibold text-tinta-suave hover:text-tinta"
          >
            Cerrar
          </button>
        </header>

        <div className="space-y-4 overflow-y-auto px-5 py-4">
          <div className="grid gap-3.5 sm:grid-cols-[2fr_1fr]">
            <Campo etiqueta="Nombre de la colección" obligatorio>
              {(p) => (
                <input
                  {...p}
                  className={CLASE_ENTRADA}
                  placeholder="Ej. Herbario o Pintura Venezolana"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                />
              )}
            </Campo>
            <Campo etiqueta="Siglas" obligatorio ayuda="Sin espacios.">
              {(p) => (
                <input
                  {...p}
                  className={`${CLASE_ENTRADA} font-mono uppercase`}
                  placeholder="Ej. BOT"
                  value={codigo}
                  autoCapitalize="characters"
                  onChange={(e) => setCodigo(e.target.value)}
                />
              )}
            </Campo>
          </div>

          <Campo etiqueta="Tipo de piezas (perfil predeterminado)">
            {(p) => (
              <select
                {...p}
                className={CLASE_ENTRADA}
                value={perfil}
                onChange={(e) => setPerfil(e.target.value as Perfil)}
              >
                {PERFILES.map((x) => (
                  <option key={x} value={x}>
                    {ETIQUETAS_PERFIL[x]}
                  </option>
                ))}
              </select>
            )}
          </Campo>

          {error && <Aviso tipo="error">{error}</Aviso>}
        </div>

        <footer className="flex flex-wrap items-center justify-end gap-2.5 border-t border-borde bg-papel/75 px-5 py-3.5">
          <Boton variante="secundario" className="min-h-11" onClick={onCerrar}>
            Cancelar
          </Boton>
          <Boton type="submit" className="min-h-11" disabled={guardando}>
            {guardando ? 'Creando…' : 'Crear colección'}
          </Boton>
        </footer>
      </form>
    </dialog>
  );
}
