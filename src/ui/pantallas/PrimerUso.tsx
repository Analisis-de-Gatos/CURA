/**
 * Configuración del museo: se completa una sola vez en el primer uso y se puede
 * editar después desde la pantalla «Museo».
 */
import { useRef, useState, type FormEvent } from 'react';
import {
  ETIQUETAS_PERFIL,
  JURISDICCIONES,
  LICENCIAS,
  LICENCIAS_FOTOS_CONFIGURABLES,
  PERFILES,
  type CodigoJurisdiccion,
  type ConfiguracionMuseo,
  type LicenciaId,
  type Perfil,
} from '../../schema/index.ts';
import { ErrorValidacion, guardarConfiguracionMuseo } from '../../db/database.ts';
import { Aviso, Boton, CLASE_ENTRADA, Campo, Encabezado, Tarjeta } from '../componentes/basicos.tsx';
import { RestaurarRespaldo } from '../componentes/RestaurarRespaldo.tsx';
import { configuracionDeEjemplo } from '../datos-demo.ts';
import { humanizarErrorCampo } from '../utilidades.ts';

interface FilaColeccion {
  nombre: string;
  codigo: string;
  perfil: Perfil;
  wikidataQid?: string;
}

interface Formulario {
  nombre: string;
  codigo: string;
  ciudad: string;
  jurisdiccion: CodigoJurisdiccion;
  colecciones: FilaColeccion[];
  licenciaFotos: LicenciaId;
  cesion: boolean;
  cesionReferencia: string;
  contactoNombre: string;
  contactoCorreo: string;
}

const FILA_VACIA: FilaColeccion = { nombre: '', codigo: '', perfil: 'biologico' };

const INICIAL: Formulario = {
  nombre: '',
  codigo: '',
  ciudad: '',
  jurisdiccion: 'VE',
  colecciones: [FILA_VACIA],
  licenciaFotos: 'cc-by-4.0',
  cesion: false,
  cesionReferencia: '',
  contactoNombre: '',
  contactoCorreo: '',
};

const EXPLICACION_PAIS: Record<CodigoJurisdiccion, string> = {
  VE: 'Obras de autor conocido pasan a dominio público 60 años después de su fallecimiento.',
  MX: 'Obras de autor conocido pasan a dominio público 100 años después de su fallecimiento.',
};

const RUTAS_VISIBLES =
  /^(institucion\.(nombre|codigo)|licencias\.fotos|cesionPersonal\.referencia|contactos\.0\.(nombre|correo)|colecciones\.\d+\.(nombre|codigo))$/;

const filaVacia = (c: FilaColeccion) => !c.nombre.trim() && !c.codigo.trim();

export function PrimerUso({ configuracionActual }: { configuracionActual?: ConfiguracionMuseo }) {
  const [f, setF] = useState<Formulario>(() => desdeConfiguracion(configuracionActual));
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [errorGeneral, setErrorGeneral] = useState<string>();
  const [guardado, setGuardado] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const cambiar = <K extends keyof Formulario>(k: K, v: Formulario[K]) => {
    setGuardado(false);
    setF((x) => ({ ...x, [k]: v }));
  };
  const cambiarColeccion = (i: number, c: Partial<FilaColeccion>) =>
    cambiar('colecciones', f.colecciones.map((x, j) => (j === i ? { ...x, ...c } : x)));

  async function guardar(datos: unknown, indices: number[] = []) {
    setGuardando(true);
    setErrores({});
    setErrorGeneral(undefined);
    try {
      await guardarConfiguracionMuseo(datos);
      if (configuracionActual) setGuardado(true);
      else window.location.hash = '#/inicio';
    } catch (e) {
      if (e instanceof ErrorValidacion) {
        const porRuta: Record<string, string> = {};
        const otros: string[] = [];
        for (const err of e.errores) {
          const ruta = err.ruta.replace(/^colecciones\.(\d+)/, (_, n: string) => `colecciones.${indices[Number(n)] ?? n}`);
          if (RUTAS_VISIBLES.test(ruta)) porRuta[ruta] ??= err.mensaje;
          else otros.push(`${err.campo}: ${humanizarErrorCampo(err.mensaje)}`);
        }
        setErrores(porRuta);
        setErrorGeneral(otros.length ? otros.join(' ') : 'Revise los campos marcados.');
        requestAnimationFrame(() => {
          const primero = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
          if (primero) {
            primero.scrollIntoView({ behavior: 'smooth', block: 'center' });
            primero.focus({ preventScroll: true });
          }
        });
      } else {
        setErrorGeneral(e instanceof Error ? e.message : 'No se pudo guardar.');
      }
    } finally {
      setGuardando(false);
    }
  }

  function enviar(ev: FormEvent) {
    ev.preventDefault();
    const ahora = new Date().toISOString();
    const indices = f.colecciones.map((c, i) => (filaVacia(c) ? -1 : i)).filter((i) => i >= 0);
    void guardar(
      {
        id: configuracionActual?.id ?? crypto.randomUUID(),
        institucion: {
          ...(configuracionActual?.institucion ?? {}),
          nombre: f.nombre,
          codigo: f.codigo.trim(),
          ...(f.ciudad.trim() ? { ciudad: f.ciudad } : { ciudad: undefined }),
        },
        jurisdiccion: f.jurisdiccion,
        colecciones: configuracionActual
          ? configuracionActual.colecciones
          : indices.map((i) => {
              const c = f.colecciones[i]!;
              return {
                nombre: c.nombre,
                codigo: c.codigo.trim(),
                perfilPredeterminado: c.perfil,
                ...(c.wikidataQid ? { wikidataQid: c.wikidataQid } : {}),
              };
            }),
        licencias: { ...(configuracionActual?.licencias ?? {}), fotos: f.licenciaFotos },
        cesionPersonal: {
          documentada: f.cesion,
          ...(f.cesionReferencia.trim() ? { referencia: f.cesionReferencia } : {}),
        },
        contactos:
          f.contactoNombre.trim() || f.contactoCorreo.trim()
            ? [
                {
                  nombre: f.contactoNombre.trim(),
                  ...(f.contactoCorreo.trim() ? { correo: f.contactoCorreo.trim() } : {}),
                },
                ...(configuracionActual?.contactos.slice(1) ?? []),
              ]
            : [],
        ...(configuracionActual?.publicacion ? { publicacion: configuracionActual.publicacion } : {}),
        creado: configuracionActual?.creado ?? ahora,
        modificado: ahora,
      },
      indices,
    );
  }

  return (
    <div className="space-y-6">
      {!configuracionActual && (
        <>
          <Encabezado sobretitulo="Configuración inicial" titulo="Bienvenida: prepara tu gabinete">
            Registra los datos de tu museo o colección una sola vez. Se aplicarán automáticamente a cada espécimen, obra y fotografía, incluso sin internet.
          </Encabezado>

          <Aviso tipo="info" titulo="¿Solo quieres probar la herramienta ahora?">
            <p>Carga un museo de demostración y explora piezas reales de biodiversidad y arte venezolano.</p>
            <div className="mt-3 flex flex-wrap gap-2.5">
              <Boton
                variante="secundario"
                disabled={guardando}
                onClick={() => void guardar(configuracionDeEjemplo('venezuela'))}
              >
                <span className="font-mono text-xs text-herbario">VE</span> Museo de ejemplo (Venezuela)
              </Boton>
              <Boton
                variante="secundario"
                disabled={guardando}
                onClick={() => void guardar(configuracionDeEjemplo('mexico'))}
              >
                <span className="font-mono text-xs text-herbario">MX</span> Museo de ejemplo (México)
              </Boton>
            </div>
          </Aviso>

          <details className="acordeon-gabinete ficha-gabinete group rounded-lg">
            <summary className="flex min-h-12 cursor-pointer items-center gap-2.5 px-4 py-3 text-sm font-semibold text-tinta">
              <span aria-hidden className="font-mono text-xs text-herbario transition-transform duration-200 group-open:rotate-90">
                ›
              </span>
              <span>¿Ya usabas la herramienta en otro dispositivo? Restaura tu respaldo .zip</span>
            </summary>
            <div className="border-t border-borde p-4">
              <RestaurarRespaldo primerUso />
            </div>
          </details>
        </>
      )}

      <form ref={formRef} onSubmit={enviar} className="space-y-5" noValidate>
        <Tarjeta className="space-y-4">
          <h2 className="border-b border-borde pb-2.5 font-serif text-xl font-medium text-tinta">
            El museo o colección
          </h2>
          <Campo etiqueta="Nombre del museo o colección" obligatorio error={errores['institucion.nombre']}>
            {(p) => <input {...p} className={CLASE_ENTRADA} value={f.nombre} onChange={(e) => cambiar('nombre', e.target.value)} />}
          </Campo>
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <Campo
              etiqueta="Siglas"
              obligatorio
              ayuda='Sin espacios. Ej.: "MHNLS" o "GAN".'
              error={errores['institucion.codigo']}
            >
              {(p) => (
                <input
                  {...p}
                  className={`${CLASE_ENTRADA} font-mono uppercase`}
                  placeholder="Ej. MHNLS"
                  value={f.codigo}
                  autoCapitalize="characters"
                  onChange={(e) => cambiar('codigo', e.target.value)}
                />
              )}
            </Campo>
            <Campo etiqueta="Ciudad" ayuda='Ej.: "Caracas" o "Mérida".'>
              {(p) => (
                <input
                  {...p}
                  className={CLASE_ENTRADA}
                  placeholder="Ej. Caracas"
                  value={f.ciudad}
                  onChange={(e) => cambiar('ciudad', e.target.value)}
                />
              )}
            </Campo>
          </div>
        </Tarjeta>

        <Tarjeta className="space-y-3.5">
          <h2 className="border-b border-borde pb-2.5 font-serif text-xl font-medium text-tinta">
            País del museo
          </h2>
          <p className="text-sm text-tinta-suave">Define la ley de derechos de autor que aplica el asistente por cada archivo.</p>
          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="sr-only">País</legend>
            {(Object.keys(JURISDICCIONES) as CodigoJurisdiccion[]).map((c) => {
              const activo = f.jurisdiccion === c;
              return (
                <label
                  key={c}
                  className={`flex cursor-pointer flex-col gap-1.5 rounded-md border p-4 transition-colors ${
                    activo
                      ? 'border-herbario bg-herbario-claro/55 shadow-[inset_0_0_0_1px_var(--color-herbario)]'
                      : 'border-borde bg-papel/50 hover:border-borde-fuerte'
                  }`}
                >
                  <span className="flex items-center gap-2.5 font-semibold text-tinta">
                    <input
                      type="radio"
                      name="pais"
                      className="size-4.5 accent-herbario"
                      checked={activo}
                      onChange={() => cambiar('jurisdiccion', c)}
                    />
                    <span className="rounded border border-borde-fuerte bg-marfil px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-herbario">
                      {c}
                    </span>
                    <span>{JURISDICCIONES[c].nombre}</span>
                  </span>
                  <span className="text-xs leading-relaxed text-tinta-suave">{EXPLICACION_PAIS[c]}</span>
                </label>
              );
            })}
          </fieldset>
        </Tarjeta>

        {!configuracionActual && (
          <Tarjeta className="space-y-4">
            <h2 className="border-b border-borde pb-2.5 font-serif text-xl font-medium text-tinta">
              Secciones del catálogo (opcional)
            </h2>
            <p className="text-sm text-tinta-suave">
              Agrupa piezas de un mismo tipo (colecciones biológicas, fósiles, minerales u obras). Puedes definirlas ahora o crearlas más tarde desde el catálogo o «Museo».
            </p>
            {f.colecciones.length === 0 ? (
              <p className="rounded-md border border-dashed border-borde bg-papel/60 px-4 py-3 text-sm text-tinta-suave">
                Sin colecciones iniciales. Podrás añadirlas en cualquier momento después de abrir el gabinete.
              </p>
            ) : (
            <ul className="space-y-3">
              {f.colecciones.map((c, i) => (
                <li key={i} className="space-y-3 rounded-md border border-borde bg-papel/65 p-4">
                  <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
                    <Campo etiqueta="Nombre" error={errores[`colecciones.${i}.nombre`]}>
                      {(p) => (
                        <input
                          {...p}
                          className={CLASE_ENTRADA}
                          placeholder="Ej. Herbario o Pintura Venezolana"
                          value={c.nombre}
                          onChange={(e) => cambiarColeccion(i, { nombre: e.target.value })}
                        />
                      )}
                    </Campo>
                    <Campo etiqueta="Siglas" error={errores[`colecciones.${i}.codigo`]}>
                      {(p) => (
                        <input
                          {...p}
                          className={`${CLASE_ENTRADA} font-mono uppercase`}
                          placeholder="Ej. BOT"
                          value={c.codigo}
                          autoCapitalize="characters"
                          onChange={(e) => cambiarColeccion(i, { codigo: e.target.value })}
                        />
                      )}
                    </Campo>
                  </div>
                  <Campo etiqueta="Tipo de piezas (perfil)">
                    {(p) => (
                      <select
                        {...p}
                        className={CLASE_ENTRADA}
                        value={c.perfil}
                        onChange={(e) => cambiarColeccion(i, { perfil: e.target.value as Perfil })}
                      >
                        {PERFILES.map((x) => (
                          <option key={x} value={x}>
                            {ETIQUETAS_PERFIL[x]}
                          </option>
                        ))}
                      </select>
                    )}
                  </Campo>
                  <Boton
                    variante="enlacePeligro"
                    className="min-h-9 text-xs"
                    onClick={() => cambiar('colecciones', f.colecciones.filter((_, j) => j !== i))}
                  >
                    Quitar esta colección
                  </Boton>
                </li>
              ))}
            </ul>
            )}
            <Boton variante="secundario" onClick={() => cambiar('colecciones', [...f.colecciones, FILA_VACIA])}>
              + Añadir colección
            </Boton>
          </Tarjeta>
        )}

        <Tarjeta className="space-y-3.5">
          <h2 className="border-b border-borde pb-2.5 font-serif text-xl font-medium text-tinta">
            Permiso preferido para las fotos
          </h2>
          <p className="text-sm text-tinta-suave">
            Se propone por defecto; el asistente de derechos la ajustará si un archivo requiere otra licencia.
          </p>
          <fieldset className="space-y-2">
            <legend className="sr-only">Licencia preferida</legend>
            {LICENCIAS_FOTOS_CONFIGURABLES.map((id) => {
              const activa = f.licenciaFotos === id;
              return (
                <label
                  key={id}
                  className={`flex cursor-pointer items-start gap-3 rounded-md border p-3.5 transition-colors ${
                    activa
                      ? 'border-herbario bg-herbario-claro/55 shadow-[inset_0_0_0_1px_var(--color-herbario)]'
                      : 'border-borde bg-papel/50 hover:border-borde-fuerte'
                  }`}
                >
                  <input
                    type="radio"
                    name="licencia"
                    className="mt-0.5 size-4.5 shrink-0 accent-herbario"
                    checked={activa}
                    onChange={() => cambiar('licenciaFotos', id)}
                  />
                  <span>
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-tinta">{LICENCIAS[id].nombre}</span>
                      {id === 'cc-by-4.0' && (
                        <span className="rounded border border-ambar-borde bg-ambar-claro px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-ambar-tinta">
                          Recomendada
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-tinta-suave">{LICENCIAS[id].explicacion}</span>
                  </span>
                </label>
              );
            })}
          </fieldset>
          {errores['licencias.fotos'] && <p className="text-sm font-semibold text-terracota">{errores['licencias.fotos']}</p>}
        </Tarjeta>

        <Tarjeta className="space-y-4">
          <h2 className="border-b border-borde pb-2.5 font-serif text-xl font-medium text-tinta">
            Fotos tomadas por el personal
          </h2>
          <label className={`flex cursor-pointer items-start gap-3 rounded-md border p-3.5 transition-colors ${f.cesion ? 'border-herbario-borde bg-herbario-claro/45' : 'border-borde bg-papel/50'}`}>
            <input
              type="checkbox"
              className="mt-0.5 size-4.5 shrink-0 accent-herbario"
              checked={f.cesion}
              onChange={(e) => cambiar('cesion', e.target.checked)}
            />
            <span>
              <span className="block text-sm font-semibold text-tinta">
                El personal cede al museo los derechos de sus fotos mediante documento firmado
              </span>
              <span className="mt-0.5 block text-xs leading-relaxed text-tinta-suave">
                Evita pedir autorización foto por foto. Márcalo únicamente si el respaldo existe.
              </span>
            </span>
          </label>
          {f.cesion && (
            <Campo
              etiqueta="¿Qué documento lo respalda?"
              obligatorio
              ayuda='Ej.: "Reglamento interno, art. 12".'
              error={errores['cesionPersonal.referencia']}
            >
              {(p) => (
                <input
                  {...p}
                  className={CLASE_ENTRADA}
                  value={f.cesionReferencia}
                  onChange={(e) => cambiar('cesionReferencia', e.target.value)}
                />
              )}
            </Campo>
          )}
        </Tarjeta>

        <Tarjeta className="space-y-4">
          <h2 className="border-b border-borde pb-2.5 font-serif text-xl font-medium text-tinta">
            Persona responsable (opcional)
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Nombre" error={errores['contactos.0.nombre']}>
              {(p) => <input {...p} className={CLASE_ENTRADA} value={f.contactoNombre} onChange={(e) => cambiar('contactoNombre', e.target.value)} />}
            </Campo>
            <Campo etiqueta="Correo electrónico" error={errores['contactos.0.correo']}>
              {(p) => (
                <input
                  {...p}
                  type="email"
                  placeholder="Ej. curaduria@museo.org"
                  className={CLASE_ENTRADA}
                  value={f.contactoCorreo}
                  onChange={(e) => cambiar('contactoCorreo', e.target.value)}
                />
              )}
            </Campo>
          </div>
        </Tarjeta>

        {errorGeneral && (
          <Aviso tipo="error" titulo="No se pudo guardar">
            {errorGeneral}
          </Aviso>
        )}
        {guardado && <Aviso tipo="exito" titulo="Datos del museo actualizados en este dispositivo." />}

        <Boton type="submit" disabled={guardando} className="w-full py-3.5 text-base">
          {guardando ? 'Guardando…' : configuracionActual ? 'Guardar cambios del museo' : 'Guardar y abrir el gabinete'}
        </Boton>
      </form>
    </div>
  );
}

function desdeConfiguracion(c?: ConfiguracionMuseo): Formulario {
  if (!c) return INICIAL;
  const contacto = c.contactos[0];
  return {
    nombre: c.institucion.nombre,
    codigo: c.institucion.codigo,
    ciudad: c.institucion.ciudad ?? '',
    jurisdiccion: c.jurisdiccion,
    colecciones: c.colecciones.length
      ? c.colecciones.map((x) => ({
          nombre: x.nombre,
          codigo: x.codigo,
          perfil: x.perfilPredeterminado ?? 'biologico',
          ...(x.wikidataQid ? { wikidataQid: x.wikidataQid } : {}),
        }))
      : [FILA_VACIA],
    licenciaFotos: c.licencias.fotos,
    cesion: c.cesionPersonal.documentada,
    cesionReferencia: c.cesionPersonal.referencia ?? '',
    contactoNombre: contacto?.nombre ?? '',
    contactoCorreo: contacto?.correo ?? '',
  };
}
