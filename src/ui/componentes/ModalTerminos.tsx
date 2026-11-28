/**
 * Modal formal de bienvenida con Términos de uso, privacidad y seguridad.
 * - Se muestra una sola vez al entrar por primera vez (obligatorio aceptar).
 * - Puede volver a abrirse en modo lectura desde la pantalla Guía.
 * - Usa <dialog> nativo con showModal() (sin role="dialog" ni aria-modal redundantes).
 */
import { useEffect, useId, useRef, useState } from 'react';
import { Boton } from './basicos.tsx';

const CLAVE_TERMINOS = 'museo:terminos_aceptados:v1';

export function obtenerFechaAceptacionTerminos(): string | null {
  try {
    return localStorage.getItem(CLAVE_TERMINOS);
  } catch {
    return null;
  }
}

export function guardarAceptacionTerminos(): string {
  const fecha = new Date().toISOString();
  try {
    localStorage.setItem(CLAVE_TERMINOS, fecha);
  } catch {
    // Si el navegador bloquea almacenamiento local, permitimos continuar en la sesión actual.
  }
  return fecha;
}

interface Props {
  abierto: boolean;
  /** En el primer ingreso exige marcar la casilla y aceptar antes de continuar. */
  obligatorio?: boolean;
  fechaAceptacion?: string | null;
  onAceptar?: (fechaIso: string) => void;
  onCerrar?: () => void;
}

export function ModalTerminos({ abierto, obligatorio = false, fechaAceptacion, onAceptar, onCerrar }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const tituloId = useId();
  const [leido, setLeido] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (abierto && !dialog.open) {
      dialog.showModal();
    } else if (!abierto && dialog.open) {
      dialog.close();
    }
  }, [abierto]);

  function confirmar() {
    if (obligatorio && !leido) return;
    const fecha = guardarAceptacionTerminos();
    dialogRef.current?.close();
    onAceptar?.(fecha);
  }

  function cerrar() {
    if (obligatorio) return;
    dialogRef.current?.close();
    onCerrar?.();
  }

  const fechaLegible = fechaAceptacion
    ? new Date(fechaAceptacion).toLocaleDateString('es', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={tituloId}
      {...({ closedby: obligatorio ? 'none' : 'any' } as Record<string, string>)}
      onCancel={(e) => {
        if (obligatorio) {
          e.preventDefault();
        } else {
          onCerrar?.();
        }
      }}
      onClose={() => {
        if (!obligatorio) onCerrar?.();
      }}
      className="modal-terminos"
    >
      <div className="flex max-h-[88dvh] flex-col">
        {/* Cabecera formal */}
        <header className="cabecera-gabinete shrink-0 border-b border-papel/15 px-6 py-5 text-papel">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-papel/80">
            CURA · Cultura y Registro Abierto · Aviso de uso
          </p>
          <h1 id={tituloId} className="mt-1 font-serif text-2xl font-bold leading-snug text-papel">
            Términos de uso, privacidad y seguridad
          </h1>
          <p className="mt-1 text-sm text-papel/85">
            {obligatorio
              ? 'Antes de comenzar, revisa estos cinco puntos claros sobre cómo se cuidan tus datos, tus fotografías y tu cuenta.'
              : fechaLegible
                ? `Aceptados el ${fechaLegible}. Puedes consultarlos siempre que lo necesites.`
                : 'Condiciones de uso, privacidad y resguardo de tu colección.'}
          </p>
        </header>

        {/* Contenido claro y sin tecnicismos */}
        <div className="space-y-4 overflow-y-auto px-6 py-5 text-base leading-relaxed text-tinta">
          <section className="rounded-xl border border-borde bg-papel/70 p-4">
            <h2 className="font-serif text-lg font-bold text-tinta">1. Tus fotos y fichas viven en este equipo</h2>
            <p className="mt-1 text-sm text-tinta-suave">
              Todo lo que registras se guarda directamente en este computador o teléfono y funciona sin internet. No existe un servidor externo donde se copien tus piezas sin tu permiso.
            </p>
          </section>

          <section className="rounded-xl border border-borde bg-papel/70 p-4">
            <h2 className="font-serif text-lg font-bold text-tinta">2. Conexión segura con Wikimedia</h2>
            <p className="mt-1 text-sm text-tinta-suave">
              Si decides usar la subida directa a Wikimedia Commons o Wikidata, iniciarás sesión en la página oficial de Wikimedia. Esta herramienta <strong className="text-tinta">nunca pide ni guarda tu contraseña</strong>, cierra tu sesión automáticamente al cerrar la pestaña y te permite retirar el permiso cuando quieras desde tu cuenta de Wikimedia.
            </p>
          </section>

          <section className="rounded-xl border border-borde bg-papel/70 p-4">
            <h2 className="font-serif text-lg font-bold text-tinta">3. Protección de material privado y responsabilidad</h2>
            <p className="mt-1 text-sm text-tinta-suave">
              Las fotos marcadas como privadas o restringidas, tus notas internas y la ubicación exacta de especies protegidas <strong className="text-tinta">nunca salen de este equipo</strong>. El museo o la persona que publica es responsable de contar con los permisos y derechos necesarios sobre las piezas que decida hacer públicas.
            </p>
          </section>

          <section className="rounded-xl border border-borde bg-papel/70 p-4">
            <h2 className="font-serif text-lg font-bold text-tinta">4. Subidas responsables en lotes pequeños</h2>
            <p className="mt-1 text-sm text-tinta-suave">
              Para respetar las normas de la comunidad de Wikimedia y cuidar la cuenta del museo, cada envío directo admite <strong className="text-tinta">menos de 50 subidas por lote</strong> (sumando fotos y fichas) y avanza de forma pausada. Si deseas publicar una colección más grande, divídela en tandas pequeñas o utiliza el paquete descargable.
            </p>
          </section>

          <section className="rounded-xl border border-borde bg-papel/70 p-4">
            <h2 className="font-serif text-lg font-bold text-tinta">5. Software libre, gratuito y sin rastreo</h2>
            <p className="mt-1 text-sm text-tinta-suave">
              Esta herramienta es abierta, gratuita, sin publicidad y sin seguimiento de actividad. Como los registros viven únicamente en este navegador, te recomendamos guardar una copia de respaldo periódica desde la sección <strong className="text-tinta">Museo</strong>.
            </p>
          </section>
        </div>

        {/* Pie con aceptación única o botón de cierre */}
        <footer className="shrink-0 space-y-3 border-t border-borde bg-papel px-6 py-4">
          {obligatorio ? (
            <>
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-borde-fuerte bg-marfil p-3.5">
                <input
                  type="checkbox"
                  autoFocus
                  className="mt-0.5 size-5 shrink-0 cursor-pointer accent-herbario"
                  checked={leido}
                  onChange={(e) => setLeido(e.target.checked)}
                />
                <span className="text-sm font-medium leading-snug text-tinta">
                  He leído y acepto los términos de uso, privacidad y seguridad para trabajar con mi catálogo.
                </span>
              </label>
              <div className="flex justify-end">
                <Boton disabled={!leido} onClick={confirmar} className="w-full sm:w-auto">
                  Aceptar y entrar
                </Boton>
              </div>
            </>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <a
                href="https://meta.wikimedia.org/wiki/Special:OAuthManageMyGrants"
                target="_blank"
                rel="noreferrer"
                className="text-sm font-semibold text-herbario underline decoration-herbario/50 underline-offset-4 hover:text-tinta"
              >
                Administrar permisos en mi cuenta Wikimedia ↗
              </a>
              <Boton autoFocus onClick={cerrar}>
                Cerrar
              </Boton>
            </div>
          )}
        </footer>
      </div>
    </dialog>
  );
}
