/**
 * Configuración del museo: se hace una vez (primer uso) y se puede editar después
 * desde la pantalla «Museo». Se aplica sola a cada pieza y a cada foto
 * (ver src/schema/nucleo/museo.ts).
 */
import { useState, type FormEvent } from 'react';
import {
  ETIQUETAS_PERFIL, JURISDICCIONES, LICENCIAS, LICENCIAS_FOTOS_CONFIGURABLES, PERFILES,
  type CodigoJurisdiccion, type ConfiguracionMuseo, type LicenciaId, type Perfil,
} from '../../schema/index.ts';
import { ErrorValidacion, guardarConfiguracionMuseo } from '../../db/database.ts';
import { Aviso, Boton, CLASE_ENTRADA, Campo, Encabezado, Tarjeta } from '../componentes/basicos.tsx';
import { RestaurarRespaldo } from '../componentes/RestaurarRespaldo.tsx';
import { configuracionDeEjemplo } from '../datos-demo.ts';

interface FilaColeccion {
  nombre: string;
  codigo: string;
  perfil: Perfil;
  /** Se conserva al editar, aunque no se muestre. */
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
  nombre: '', codigo: '', ciudad: '', jurisdiccion: 'VE', colecciones: [FILA_VACIA],
  licenciaFotos: 'cc-by-4.0', cesion: false, cesionReferencia: '', contactoNombre: '', contactoCorreo: '',
};

const EXPLICACION_PAIS: Record<CodigoJurisdiccion, string> = {
  VE: 'Las obras de autor conocido quedan libres 60 años después de su muerte.',
  MX: 'Las obras de autor conocido quedan libres 100 años después de su muerte (o ya lo son si murió antes de 1952).',
};

/** Rutas del esquema que tienen una casilla visible (el resto de errores se listan arriba del botón). */
const RUTAS_VISIBLES = /^(institucion\.(nombre|codigo)|licencias\.fotos|cesionPersonal\.referencia|contactos\.0\.(nombre|correo)|colecciones\.\d+\.(nombre|codigo))$/;

const filaVacia = (c: FilaColeccion) => !c.nombre.trim() && !c.codigo.trim();

export function PrimerUso({ configuracionActual }: { configuracionActual?: ConfiguracionMuseo }) {
  const [f, setF] = useState<Formulario>(() => desdeConfiguracion(configuracionActual));
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [errorGeneral, setErrorGeneral] = useState<string>();
  const [guardado, setGuardado] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const cambiar = <K extends keyof Formulario>(k: K, v: Formulario[K]) => {
    setGuardado(false);
    setF((x) => ({ ...x, [k]: v }));
  };
  const cambiarColeccion = (i: number, c: Partial<FilaColeccion>) =>
    cambiar('colecciones', f.colecciones.map((x, j) => (j === i ? { ...x, ...c } : x)));

  /** Guarda; `indices` traduce la posición en el esquema a la fila del formulario (se omiten filas vacías). */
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
          else otros.push(`${err.campo}: ${err.mensaje}`);
        }
        setErrores(porRuta);
        setErrorGeneral(otros.length ? otros.join(' ') : 'Revise los campos marcados.');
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
        colecciones: indices.map((i) => {
          const c = f.colecciones[i]!;
          return { nombre: c.nombre, codigo: c.codigo.trim(), perfilPredeterminado: c.perfil, ...(c.wikidataQid ? { wikidataQid: c.wikidataQid } : {}) };
        }),
        licencias: { ...(configuracionActual?.licencias ?? {}), fotos: f.licenciaFotos },
        cesionPersonal: { documentada: f.cesion, ...(f.cesionReferencia.trim() ? { referencia: f.cesionReferencia } : {}) },
        contactos: f.contactoNombre.trim()
          ? [{ nombre: f.contactoNombre, ...(f.contactoCorreo.trim() ? { correo: f.contactoCorreo.trim() } : {}) }, ...(configuracionActual?.contactos.slice(1) ?? [])]
          : [],
        ...(configuracionActual?.publicacion ? { publicacion: configuracionActual.publicacion } : {}),
        creado: configuracionActual?.creado ?? ahora,
        modificado: ahora,
      },
      indices,
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      {!configuracionActual && (
        <>
          <Encabezado titulo="Bienvenida: configura tu museo">
            Se hace una sola vez. Estos datos se aplicarán solos a cada pieza y a cada foto.
          </Encabezado>
          <Aviso tipo="info" titulo="¿Solo quieres probar la herramienta?">
            <p>Usa un museo ficticio de ejemplo y luego carga piezas de demostración desde el inicio.</p>
            <div className="mt-3 flex flex-wrap gap-3">
              <Boton variante="secundario" disabled={guardando} onClick={() => void guardar(configuracionDeEjemplo('venezuela'))}>
                Museo de ejemplo 🇻🇪
              </Boton>
              <Boton variante="secundario" disabled={guardando} onClick={() => void guardar(configuracionDeEjemplo('mexico'))}>
                Museo de ejemplo 🇲🇽
              </Boton>
            </div>
          </Aviso>
          <details className="rounded-xl bg-white p-4 ring-1 ring-tinta/10">
            <summary className="cursor-pointer font-semibold">¿Ya usabas la herramienta en otro dispositivo? Restaura tu respaldo</summary>
            <div className="mt-3"><RestaurarRespaldo primerUso /></div>
          </details>
        </>
      )}

      <form onSubmit={enviar} className="space-y-5" noValidate>
        <Tarjeta className="space-y-4">
          <h2 className="text-lg font-bold">1. El museo</h2>
          <Campo etiqueta="Nombre del museo o colección" obligatorio error={errores['institucion.nombre']}>
            {(p) => <input {...p} className={CLASE_ENTRADA} value={f.nombre} onChange={(e) => cambiar('nombre', e.target.value)} />}
          </Campo>
          <Campo
            etiqueta="Siglas"
            obligatorio
            ayuda='Letras y números, sin espacios. Si el museo ya publica en GBIF, use las mismas. Ej.: "MHNLS".'
            error={errores['institucion.codigo']}
          >
            {(p) => <input {...p} className={CLASE_ENTRADA} value={f.codigo} autoCapitalize="characters" onChange={(e) => cambiar('codigo', e.target.value)} />}
          </Campo>
          <Campo etiqueta="Ciudad">
            {(p) => <input {...p} className={CLASE_ENTRADA} value={f.ciudad} onChange={(e) => cambiar('ciudad', e.target.value)} />}
          </Campo>
        </Tarjeta>

        <Tarjeta className="space-y-3">
          <h2 className="text-lg font-bold">2. País del museo</h2>
          <p className="text-sm text-tinta/70">Define qué ley de derechos de autor se aplica a las fotos y documentos.</p>
          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="sr-only">País</legend>
            {(Object.keys(JURISDICCIONES) as CodigoJurisdiccion[]).map((c) => (
              <label key={c} className={`flex cursor-pointer flex-col gap-1 rounded-xl p-4 ring-2 ${f.jurisdiccion === c ? 'bg-turquesa/10 ring-turquesa' : 'ring-tinta/15'}`}>
                <span className="flex items-center gap-2 font-semibold">
                  <input type="radio" name="pais" className="size-5 accent-turquesa" checked={f.jurisdiccion === c} onChange={() => cambiar('jurisdiccion', c)} />
                  {JURISDICCIONES[c].nombre}
                </span>
                <span className="text-sm text-tinta/70">{EXPLICACION_PAIS[c]}</span>
              </label>
            ))}
          </fieldset>
        </Tarjeta>

        <Tarjeta className="space-y-4">
          <h2 className="text-lg font-bold">3. Colecciones</h2>
          <p className="text-sm text-tinta/70">
            Cada colección agrupa piezas de un mismo tipo. Ej.: «Colección de Mamíferos», siglas «MAM».
          </p>
          <ul className="space-y-3">
            {f.colecciones.map((c, i) => (
              <li key={i} className="space-y-3 rounded-xl bg-crema/50 p-3 ring-1 ring-tinta/10">
                <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
                  <Campo etiqueta="Nombre" error={errores[`colecciones.${i}.nombre`]}>
                    {(p) => <input {...p} className={CLASE_ENTRADA} value={c.nombre} onChange={(e) => cambiarColeccion(i, { nombre: e.target.value })} />}
                  </Campo>
                  <Campo etiqueta="Siglas" error={errores[`colecciones.${i}.codigo`]}>
                    {(p) => <input {...p} className={CLASE_ENTRADA} value={c.codigo} autoCapitalize="characters" onChange={(e) => cambiarColeccion(i, { codigo: e.target.value })} />}
                  </Campo>
                </div>
                <Campo etiqueta="Tipo de piezas">
                  {(p) => (
                    <select {...p} className={CLASE_ENTRADA} value={c.perfil} onChange={(e) => cambiarColeccion(i, { perfil: e.target.value as Perfil })}>
                      {PERFILES.map((x) => <option key={x} value={x}>{ETIQUETAS_PERFIL[x]}</option>)}
                    </select>
                  )}
                </Campo>
                {f.colecciones.length > 1 && (
                  <Boton variante="enlacePeligro" onClick={() => cambiar('colecciones', f.colecciones.filter((_, j) => j !== i))}>
                    Quitar esta colección
                  </Boton>
                )}
              </li>
            ))}
          </ul>
          <Boton variante="secundario" onClick={() => cambiar('colecciones', [...f.colecciones, FILA_VACIA])}>＋ Añadir colección</Boton>
          {configuracionActual && (
            <p className="text-sm text-tinta/60">Quitar una colección no borra sus piezas: conservan el nombre y las siglas que tenían.</p>
          )}
        </Tarjeta>

        <Tarjeta className="space-y-3">
          <h2 className="text-lg font-bold">4. Permiso preferido para las fotos</h2>
          <p className="text-sm text-tinta/70">Se propondrá por defecto. El asistente de derechos lo cambiará si en algún caso no es posible.</p>
          <fieldset className="space-y-2">
            <legend className="sr-only">Licencia preferida</legend>
            {LICENCIAS_FOTOS_CONFIGURABLES.map((id) => (
              <label key={id} className={`flex cursor-pointer gap-3 rounded-xl p-3 ring-2 ${f.licenciaFotos === id ? 'bg-turquesa/10 ring-turquesa' : 'ring-tinta/10'}`}>
                <input type="radio" name="licencia" className="mt-1 size-5 shrink-0 accent-turquesa" checked={f.licenciaFotos === id} onChange={() => cambiar('licenciaFotos', id)} />
                <span>
                  <span className="font-semibold">{LICENCIAS[id].nombre}</span>
                  {id === 'cc-by-4.0' && <span className="ml-2 rounded-full bg-mostaza/40 px-2 py-0.5 text-xs font-bold">Recomendada</span>}
                  <span className="block text-sm text-tinta/70">{LICENCIAS[id].explicacion}</span>
                </span>
              </label>
            ))}
          </fieldset>
          {errores['licencias.fotos'] && <p className="text-sm font-semibold text-coral">{errores['licencias.fotos']}</p>}
        </Tarjeta>

        <Tarjeta className="space-y-4">
          <h2 className="text-lg font-bold">5. Fotos tomadas por el personal</h2>
          <label className="flex cursor-pointer gap-3">
            <input type="checkbox" className="mt-1 size-5 shrink-0 accent-turquesa" checked={f.cesion} onChange={(e) => cambiar('cesion', e.target.checked)} />
            <span>
              <span className="font-semibold">El personal cede al museo los derechos de sus fotos, con un documento firmado</span>
              <span className="block text-sm text-tinta/70">Así no hay que pedir autorización foto por foto. Márquelo solo si el documento existe.</span>
            </span>
          </label>
          {f.cesion && (
            <Campo etiqueta="¿Qué documento lo respalda?" obligatorio ayuda='Ej.: "Reglamento interno, art. 12".' error={errores['cesionPersonal.referencia']}>
              {(p) => <input {...p} className={CLASE_ENTRADA} value={f.cesionReferencia} onChange={(e) => cambiar('cesionReferencia', e.target.value)} />}
            </Campo>
          )}
        </Tarjeta>

        <Tarjeta className="space-y-4">
          <h2 className="text-lg font-bold">6. Persona de contacto (opcional)</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Nombre" error={errores['contactos.0.nombre']}>
              {(p) => <input {...p} className={CLASE_ENTRADA} value={f.contactoNombre} onChange={(e) => cambiar('contactoNombre', e.target.value)} />}
            </Campo>
            <Campo etiqueta="Correo" error={errores['contactos.0.correo']}>
              {(p) => <input {...p} type="email" className={CLASE_ENTRADA} value={f.contactoCorreo} onChange={(e) => cambiar('contactoCorreo', e.target.value)} />}
            </Campo>
          </div>
        </Tarjeta>

        {errorGeneral && <Aviso tipo="error" titulo="No se pudo guardar">{errorGeneral}</Aviso>}
        {guardado && <Aviso tipo="exito" titulo="Datos del museo guardados." />}

        <Boton type="submit" disabled={guardando} className="w-full text-lg">
          {guardando ? 'Guardando…' : configuracionActual ? 'Guardar cambios' : 'Guardar y empezar'}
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
      ? c.colecciones.map((x) => ({ nombre: x.nombre, codigo: x.codigo, perfil: x.perfilPredeterminado ?? 'biologico', ...(x.wikidataQid ? { wikidataQid: x.wikidataQid } : {}) }))
      : [FILA_VACIA],
    licenciaFotos: c.licencias.fotos,
    cesion: c.cesionPersonal.documentada,
    cesionReferencia: c.cesionPersonal.referencia ?? '',
    contactoNombre: contacto?.nombre ?? '',
    contactoCorreo: contacto?.correo ?? '',
  };
}
