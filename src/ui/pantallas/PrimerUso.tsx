/**
 * Primer uso: configuración del museo. Se hace una sola vez; luego se aplica
 * sola a cada pieza y a cada foto (ver src/schema/nucleo/museo.ts).
 */
import { useState, type FormEvent } from 'react';
import {
  ETIQUETAS_PERFIL, JURISDICCIONES, LICENCIAS, LICENCIAS_FOTOS_CONFIGURABLES, PERFILES,
  type CodigoJurisdiccion, type ConfiguracionMuseo, type LicenciaId, type Perfil,
} from '../../schema/index.ts';
import { ErrorValidacion, guardarConfiguracionMuseo } from '../../db/database.ts';
import { Aviso, Boton, CLASE_ENTRADA, Campo, Encabezado, Tarjeta } from '../componentes/basicos.tsx';
import { configuracionDeEjemplo } from '../datos-demo.ts';

interface Formulario {
  nombre: string;
  codigo: string;
  ciudad: string;
  jurisdiccion: CodigoJurisdiccion;
  coleccionNombre: string;
  coleccionCodigo: string;
  coleccionPerfil: Perfil;
  licenciaFotos: LicenciaId;
  cesion: boolean;
  cesionReferencia: string;
  contactoNombre: string;
  contactoCorreo: string;
}

const INICIAL: Formulario = {
  nombre: '', codigo: '', ciudad: '', jurisdiccion: 'VE',
  coleccionNombre: '', coleccionCodigo: '', coleccionPerfil: 'biologico',
  licenciaFotos: 'cc-by-4.0', cesion: false, cesionReferencia: '',
  contactoNombre: '', contactoCorreo: '',
};

const EXPLICACION_PAIS: Record<CodigoJurisdiccion, string> = {
  VE: 'Las obras de autor conocido quedan libres 60 años después de su muerte.',
  MX: 'Las obras de autor conocido quedan libres 100 años después de su muerte (o ya lo son si murió antes de 1952).',
};

/** Traduce rutas del esquema a campos del formulario, para mostrar cada error junto a su casilla. */
const CAMPO_DE_RUTA: Record<string, keyof Formulario> = {
  'institucion.nombre': 'nombre',
  'institucion.codigo': 'codigo',
  'colecciones.0.nombre': 'coleccionNombre',
  'colecciones.0.codigo': 'coleccionCodigo',
  'licencias.fotos': 'licenciaFotos',
  'cesionPersonal.referencia': 'cesionReferencia',
  'contactos.0.nombre': 'contactoNombre',
  'contactos.0.correo': 'contactoCorreo',
};

export function PrimerUso({ configuracionActual }: { configuracionActual?: ConfiguracionMuseo }) {
  const [f, setF] = useState<Formulario>(() => desdeConfiguracion(configuracionActual));
  const [errores, setErrores] = useState<Partial<Record<keyof Formulario, string>>>({});
  const [errorGeneral, setErrorGeneral] = useState<string>();
  const [guardando, setGuardando] = useState(false);
  const cambiar = <K extends keyof Formulario>(k: K, v: Formulario[K]) => setF((x) => ({ ...x, [k]: v }));

  async function guardar(datos: unknown) {
    setGuardando(true);
    setErrores({});
    setErrorGeneral(undefined);
    try {
      await guardarConfiguracionMuseo(datos);
      window.location.hash = '#/inicio';
    } catch (e) {
      if (e instanceof ErrorValidacion) {
        const porCampo: Partial<Record<keyof Formulario, string>> = {};
        const sinCampo: string[] = [];
        for (const err of e.errores) {
          const campo = CAMPO_DE_RUTA[err.ruta];
          if (campo) porCampo[campo] ??= err.mensaje;
          else sinCampo.push(`${err.campo}: ${err.mensaje}`);
        }
        setErrores(porCampo);
        setErrorGeneral(sinCampo.length ? sinCampo.join(' ') : 'Revise los campos marcados.');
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
    void guardar({
      id: configuracionActual?.id ?? crypto.randomUUID(),
      institucion: { nombre: f.nombre, codigo: f.codigo.trim(), ...(f.ciudad.trim() ? { ciudad: f.ciudad } : {}) },
      jurisdiccion: f.jurisdiccion,
      colecciones: [
        ...(f.coleccionNombre.trim() || f.coleccionCodigo.trim()
          ? [{ nombre: f.coleccionNombre, codigo: f.coleccionCodigo.trim(), perfilPredeterminado: f.coleccionPerfil }]
          : []),
        // Conserva las demás colecciones si se está editando una configuración existente.
        ...(configuracionActual?.colecciones.slice(1) ?? []),
      ],
      licencias: { ...(configuracionActual?.licencias ?? {}), fotos: f.licenciaFotos },
      cesionPersonal: { documentada: f.cesion, ...(f.cesionReferencia.trim() ? { referencia: f.cesionReferencia } : {}) },
      contactos: f.contactoNombre.trim()
        ? [{ nombre: f.contactoNombre, ...(f.contactoCorreo.trim() ? { correo: f.contactoCorreo.trim() } : {}) }]
        : [],
      creado: configuracionActual?.creado ?? ahora,
      modificado: ahora,
    });
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Encabezado titulo={configuracionActual ? 'Datos del museo' : 'Bienvenida: configura tu museo'}>
        Se hace una sola vez. Estos datos se aplicarán solos a cada pieza y a cada foto.
      </Encabezado>

      {!configuracionActual && (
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
      )}

      <form onSubmit={enviar} className="space-y-5" noValidate>
        <Tarjeta className="space-y-4">
          <h2 className="text-lg font-bold">1. El museo</h2>
          <Campo etiqueta="Nombre del museo o colección" obligatorio error={errores.nombre}>
            {(p) => <input {...p} className={CLASE_ENTRADA} value={f.nombre} onChange={(e) => cambiar('nombre', e.target.value)} />}
          </Campo>
          <Campo
            etiqueta="Siglas"
            obligatorio
            ayuda='Letras y números, sin espacios. Si el museo ya publica en GBIF, use las mismas. Ej.: "MHNLS".'
            error={errores.codigo}
          >
            {(p) => (
              <input {...p} className={CLASE_ENTRADA} value={f.codigo} autoCapitalize="characters" onChange={(e) => cambiar('codigo', e.target.value)} />
            )}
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
              <label
                key={c}
                className={`flex cursor-pointer flex-col gap-1 rounded-xl p-4 ring-2 ${f.jurisdiccion === c ? 'bg-turquesa/10 ring-turquesa' : 'ring-tinta/15'}`}
              >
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
          <h2 className="text-lg font-bold">3. Primera colección</h2>
          <p className="text-sm text-tinta/70">Podrás añadir más después. Ej.: «Colección de Mamíferos», siglas «MAM».</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Nombre de la colección" error={errores.coleccionNombre}>
              {(p) => <input {...p} className={CLASE_ENTRADA} value={f.coleccionNombre} onChange={(e) => cambiar('coleccionNombre', e.target.value)} />}
            </Campo>
            <Campo etiqueta="Siglas de la colección" error={errores.coleccionCodigo}>
              {(p) => <input {...p} className={CLASE_ENTRADA} value={f.coleccionCodigo} onChange={(e) => cambiar('coleccionCodigo', e.target.value)} />}
            </Campo>
          </div>
          <Campo etiqueta="¿Qué tipo de piezas guarda?">
            {(p) => (
              <select {...p} className={CLASE_ENTRADA} value={f.coleccionPerfil} onChange={(e) => cambiar('coleccionPerfil', e.target.value as Perfil)}>
                {PERFILES.map((x) => (
                  <option key={x} value={x}>{ETIQUETAS_PERFIL[x]}</option>
                ))}
              </select>
            )}
          </Campo>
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
          {errores.licenciaFotos && <p className="text-sm font-semibold text-coral">{errores.licenciaFotos}</p>}
        </Tarjeta>

        <Tarjeta className="space-y-4">
          <h2 className="text-lg font-bold">5. Fotos tomadas por el personal</h2>
          <label className="flex cursor-pointer gap-3">
            <input type="checkbox" className="mt-1 size-5 shrink-0 accent-turquesa" checked={f.cesion} onChange={(e) => cambiar('cesion', e.target.checked)} />
            <span>
              <span className="font-semibold">El personal cede al museo los derechos de sus fotos, con un documento firmado</span>
              <span className="block text-sm text-tinta/70">
                Así no hay que pedir autorización foto por foto. Márquelo solo si el documento existe.
              </span>
            </span>
          </label>
          {f.cesion && (
            <Campo etiqueta="¿Qué documento lo respalda?" obligatorio ayuda='Ej.: "Reglamento interno, art. 12".' error={errores.cesionReferencia}>
              {(p) => <input {...p} className={CLASE_ENTRADA} value={f.cesionReferencia} onChange={(e) => cambiar('cesionReferencia', e.target.value)} />}
            </Campo>
          )}
        </Tarjeta>

        <Tarjeta className="space-y-4">
          <h2 className="text-lg font-bold">6. Persona de contacto (opcional)</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Nombre" error={errores.contactoNombre}>
              {(p) => <input {...p} className={CLASE_ENTRADA} value={f.contactoNombre} onChange={(e) => cambiar('contactoNombre', e.target.value)} />}
            </Campo>
            <Campo etiqueta="Correo" error={errores.contactoCorreo}>
              {(p) => <input {...p} type="email" className={CLASE_ENTRADA} value={f.contactoCorreo} onChange={(e) => cambiar('contactoCorreo', e.target.value)} />}
            </Campo>
          </div>
        </Tarjeta>

        {errorGeneral && <Aviso tipo="error" titulo="No se pudo guardar">{errorGeneral}</Aviso>}

        <Boton type="submit" disabled={guardando} className="w-full text-lg">
          {guardando ? 'Guardando…' : configuracionActual ? 'Guardar cambios' : 'Guardar y empezar'}
        </Boton>
      </form>
    </div>
  );
}

function desdeConfiguracion(c?: ConfiguracionMuseo): Formulario {
  if (!c) return INICIAL;
  const col = c.colecciones[0];
  const contacto = c.contactos[0];
  return {
    nombre: c.institucion.nombre,
    codigo: c.institucion.codigo,
    ciudad: c.institucion.ciudad ?? '',
    jurisdiccion: c.jurisdiccion,
    coleccionNombre: col?.nombre ?? '',
    coleccionCodigo: col?.codigo ?? '',
    coleccionPerfil: col?.perfilPredeterminado ?? 'biologico',
    licenciaFotos: c.licencias.fotos,
    cesion: c.cesionPersonal.documentada,
    cesionReferencia: c.cesionPersonal.referencia ?? '',
    contactoNombre: contacto?.nombre ?? '',
    contactoCorreo: contacto?.correo ?? '',
  };
}
