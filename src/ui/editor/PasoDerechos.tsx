/**
 * Paso 4 · Derechos: un asistente por imagen. Hace preguntas sencillas, aplica la
 * ley del país del museo (motor de derechos) y propone un permiso explicando por qué.
 * Una persona confirma; la decisión queda guardada con la imagen.
 */
import { useState, type ReactNode } from 'react';
import {
  ETIQUETAS_ROL_ARCHIVO, LICENCIAS, VERSION_MOTOR, aptitudDeLicencia, creditoFoto, entradaDerechosPredeterminada,
  evaluarDerechos, titularDerechos, type Archivo, type EntradaDerechos, type LicenciaId, type Registro,
} from '../../schema/index.ts';
import { Aviso, Boton, CLASE_ENTRADA, Campo } from '../componentes/basicos.tsx';
import { useEdicionActual } from './edicion.tsx';
import { Imagen } from './PasoFotos.tsx';

type Entrada = EntradaDerechos;

function entradaInicial(r: Registro, a: Archivo, config: Parameters<typeof entradaDerechosPredeterminada>[0]): Entrada {
  if (a.derechos) return a.derechos as Entrada;
  const esFicha = a.rol === 'ficha' || a.rol === 'etiqueta' || a.rol === 'libro_catalogo';
  return entradaDerechosPredeterminada(config, {
    tipoToma: esFicha ? 'reproduccion_plana' : 'fotografia',
    autoriaToma: 'personal_museo',
    contenido: esFicha ? 'documento' : r.perfil === 'cultural' ? 'objeto_3d' : 'natural',
  });
}

export function PasoDerechos() {
  const e = useEdicionActual();
  if (e.registro.archivos.length === 0) {
    return <Aviso tipo="alerta" titulo="No hay imágenes">Añade fotos en el paso «Fotos» para decidir sus permisos.</Aviso>;
  }
  return (
    <div className="space-y-5">
      <p className="text-tinta/80">
        Para cada imagen hay dos preguntas: <strong>quién la tomó</strong> y <strong>qué se ve en ella</strong>. La herramienta aplica la ley de {e.config.jurisdiccion === 'MX' ? 'México' : 'Venezuela'} y propone un permiso.
      </p>
      {e.registro.archivos.map((a, i) => <AsistenteImagen key={a.id} archivo={a} indice={i} />)}
    </div>
  );
}

function Opciones<T extends string>({ nombre, valor, opciones, onChange }: {
  nombre: string; valor: T | undefined; opciones: readonly { valor: T; texto: string; ayuda?: string }[]; onChange: (v: T) => void;
}) {
  return (
    <div className="space-y-2">
      {opciones.map((o) => (
        <label key={o.valor} className={`flex cursor-pointer gap-3 rounded-xl p-3 ring-2 ${valor === o.valor ? 'bg-turquesa/10 ring-turquesa' : 'ring-tinta/10'}`}>
          <input type="radio" name={nombre} className="mt-1 size-5 shrink-0 accent-turquesa" checked={valor === o.valor} onChange={() => onChange(o.valor)} />
          <span>
            <span className="font-semibold">{o.texto}</span>
            {o.ayuda && <span className="block text-sm text-tinta/70">{o.ayuda}</span>}
          </span>
        </label>
      ))}
    </div>
  );
}

const Pregunta = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <fieldset className="space-y-2">
    <legend className="font-bold">{titulo}</legend>
    {children}
  </fieldset>
);

function Casilla({ marcado, onChange, texto, ayuda }: { marcado: boolean; onChange: (v: boolean) => void; texto: string; ayuda?: string }) {
  return (
    <label className="flex cursor-pointer gap-3">
      <input type="checkbox" className="mt-1 size-5 shrink-0 accent-turquesa" checked={marcado} onChange={(ev) => onChange(ev.target.checked)} />
      <span>
        <span className="font-semibold">{texto}</span>
        {ayuda && <span className="block text-sm text-tinta/70">{ayuda}</span>}
      </span>
    </label>
  );
}

function AsistenteImagen({ archivo: a, indice: i }: { archivo: Archivo; indice: number }) {
  const e = useEdicionActual();
  const entrada = entradaInicial(e.registro, a, e.config);
  const ev = evaluarDerechos(entrada, { sensibilidad: e.registro.sensibilidad });
  const [elegida, setElegida] = useState<LicenciaId | undefined>(a.licencia?.id);
  const [persona, setPersona] = useState(() => localStorage.getItem('persona') ?? '');
  const seleccion: LicenciaId = elegida && ev.licenciasPermitidas.includes(elegida) ? elegida : ev.recomendada;

  /** Cambia una respuesta. Si el permiso confirmado deja de ser válido, se anula. */
  function responder(cambio: Partial<Entrada>) {
    const nueva = { ...entrada, ...cambio } as Entrada;
    const permitidas = evaluarDerechos(nueva, { sensibilidad: e.registro.sensibilidad }).licenciasPermitidas;
    const cambios: [readonly (string | number)[], unknown][] = [[['archivos', i, 'derechos'], nueva]];
    if (a.licencia && !permitidas.includes(a.licencia.id)) cambios.push([['archivos', i, 'licencia'], undefined]);
    e.cambiarVarios(cambios);
  }

  function confirmar() {
    if (!persona.trim()) return;
    localStorage.setItem('persona', persona.trim());
    const autor = entrada.autorToma?.nombre;
    const deTercero = entrada.autoriaToma === 'tercero' || entrada.autoriaToma === 'voluntario';
    const lic = LICENCIAS[seleccion];
    e.cambiarVarios([
      [['archivos', i, 'derechos'], entrada],
      [['archivos', i, 'licencia'], {
        id: seleccion,
        titularDerechos: deTercero && autor ? autor : titularDerechos(e.config),
        ...(lic.requiereAtribucion ? { atribucion: creditoFoto(e.config, autor) } : {}),
        versionMotor: VERSION_MOTOR,
        confirmadaPor: persona.trim(),
        fechaConfirmacion: new Date().toISOString(),
      }],
    ]);
  }

  const contenidoConAutor = entrada.contenido !== 'natural';
  const aptitud = aptitudDeLicencia(seleccion);

  return (
    <section className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-tinta/10">
      <div className="flex items-center gap-3 border-b border-tinta/10 p-3">
        <div className="w-24 shrink-0 overflow-hidden rounded-lg"><Imagen archivoId={a.id} /></div>
        <div className="min-w-0">
          <p className="font-bold">{ETIQUETAS_ROL_ARCHIVO[a.rol]}</p>
          <p className="truncate text-sm text-tinta/60">{a.nombreOriginal}</p>
          <p className="text-sm font-semibold">{a.licencia ? `✅ ${LICENCIAS[a.licencia.id].nombre}` : '⚠️ Permiso sin confirmar'}</p>
        </div>
      </div>

      <div className="space-y-5 p-4">
        <Pregunta titulo="1. ¿Qué se ve en la imagen?">
          <Opciones
            nombre={`contenido-${a.id}`}
            valor={entrada.contenido}
            onChange={(v) => responder({ contenido: v })}
            opciones={[
              { valor: 'natural', texto: 'Un animal, planta, fósil o mineral', ayuda: 'La naturaleza no tiene derechos de autor.' },
              { valor: 'documento', texto: 'Una ficha, etiqueta o página escrita' },
              { valor: 'obra_2d', texto: 'Un dibujo, pintura o foto antigua' },
              { valor: 'objeto_3d', texto: 'Un objeto hecho por personas' },
            ]}
          />
        </Pregunta>

        <Pregunta titulo="2. ¿Cómo se hizo la imagen?">
          <Opciones
            nombre={`toma-${a.id}`}
            valor={entrada.tipoToma}
            onChange={(v) => responder({ tipoToma: v })}
            opciones={[
              { valor: 'fotografia', texto: 'Es una fotografía', ayuda: 'De una pieza con volumen, o con ángulo, luz o encuadre elegidos.' },
              { valor: 'reproduccion_plana', texto: 'Es un escaneo o foto frontal de algo plano', ayuda: 'Copia fiel de una ficha, dibujo o página: no crea derechos nuevos.' },
            ]}
          />
        </Pregunta>

        <Pregunta titulo="3. ¿Quién tomó la foto o el escaneo?">
          <Opciones
            nombre={`autoria-${a.id}`}
            valor={entrada.autoriaToma}
            onChange={(v) => responder({ autoriaToma: v })}
            opciones={[
              { valor: 'personal_museo', texto: 'Personal del museo' },
              { valor: 'voluntario', texto: 'Una persona voluntaria' },
              { valor: 'tercero', texto: 'Otra persona o institución' },
              { valor: 'desconocida', texto: 'No se sabe' },
            ]}
          />
          {entrada.autoriaToma !== 'desconocida' && (
            <>
              <Campo etiqueta="Nombre de quien la tomó">
                {(p) => (
                  <input {...p} className={CLASE_ENTRADA} value={entrada.autorToma?.nombre ?? ''}
                    onChange={(x) => responder(x.target.value.trim() ? { autorToma: { nombre: x.target.value } } : { autorToma: undefined })} />
                )}
              </Campo>
              <Casilla
                marcado={entrada.cesionToma === true}
                onChange={(v) => responder({ cesionToma: v })}
                texto="Hay autorización escrita para publicarla con licencia libre"
                {...(entrada.autoriaToma === 'personal_museo' && e.config.cesionPersonal.documentada
                  ? { ayuda: `El museo tiene documentada la cesión del personal (${e.config.cesionPersonal.referencia ?? 'documento registrado'}).` }
                  : {})}
              />
            </>
          )}
        </Pregunta>

        {contenidoConAutor && (
          <Pregunta titulo="4. ¿Quién hizo lo que se ve (la ficha, el dibujo, el objeto)?">
            <Opciones
              nombre={`autor-contenido-${a.id}`}
              valor={entrada.autorContenido?.tipo}
              onChange={(v) => responder({ autorContenido: { ...(entrada.autorContenido ?? {}), tipo: v } })}
              opciones={[
                { valor: 'persona', texto: 'Una persona conocida' },
                { valor: 'institucional', texto: 'El propio museo u otra institución privada' },
                { valor: 'gobierno', texto: 'Un organismo público' },
                { valor: 'desconocido', texto: 'No se sabe (anónimo)' },
              ]}
            />
            {entrada.autorContenido?.tipo === 'persona' && (
              <div className="grid gap-3 sm:grid-cols-2">
                <Campo etiqueta="Nombre del autor">
                  {(p) => <input {...p} className={CLASE_ENTRADA} value={entrada.autorContenido?.nombre ?? ''} onChange={(x) => responder({ autorContenido: { ...entrada.autorContenido!, nombre: x.target.value } })} />}
                </Campo>
                <Campo etiqueta="Año en que murió" ayuda="Déjelo vacío si vive o no se sabe.">
                  {(p) => (
                    <input {...p} type="number" inputMode="numeric" className={CLASE_ENTRADA} value={entrada.autorContenido?.anioFallecimiento ?? ''}
                      onChange={(x) => responder({ autorContenido: { ...entrada.autorContenido!, anioFallecimiento: x.target.value ? Number(x.target.value) : undefined } })} />
                  )}
                </Campo>
              </div>
            )}
            {entrada.autorContenido && entrada.autorContenido.tipo !== 'persona' && (
              <Campo etiqueta="Año en que se publicó o se hizo" ayuda="Aproximado, si no se sabe exacto.">
                {(p) => (
                  <input {...p} type="number" inputMode="numeric" className={CLASE_ENTRADA} value={entrada.autorContenido?.anioPublicacion ?? ''}
                    onChange={(x) => responder({ autorContenido: { ...entrada.autorContenido!, anioPublicacion: x.target.value ? Number(x.target.value) : undefined } })} />
                )}
              </Campo>
            )}
            {entrada.contenido === 'obra_2d' && entrada.autorContenido && (
              <Casilla marcado={entrada.autorContenido.esFotografia === true} onChange={(v) => responder({ autorContenido: { ...entrada.autorContenido!, esFotografia: v } })} texto="Lo que se ve es una fotografía antigua" />
            )}
            <Casilla marcado={entrada.autorizacionContenido === true} onChange={(v) => responder({ autorizacionContenido: v })}
              texto="El autor o sus herederos autorizaron publicarlo" ayuda="Solo si aún tiene derechos y hay autorización por escrito." />
          </Pregunta>
        )}

        <Pregunta titulo={`${contenidoConAutor ? 5 : 4}. ¿Aparecen personas reconocibles?`}>
          <Casilla marcado={entrada.personasIdentificables === true} onChange={(v) => responder({ personasIdentificables: v })} texto="Sí, aparecen personas" />
          {entrada.personasIdentificables && (
            <Casilla marcado={entrada.consentimientoPersonas === true} onChange={(v) => responder({ consentimientoPersonas: v })} texto="Dieron su consentimiento por escrito" />
          )}
        </Pregunta>

        {/* Resultado */}
        <div className={`space-y-3 rounded-xl p-4 ${ev.recomendada === 'restringido' ? 'bg-coral/10' : 'bg-emerald-50'}`}>
          <p className="text-lg font-bold">
            {ev.recomendada === 'restringido' ? '⛔ Por ahora no se puede publicar' : `Permiso recomendado: ${LICENCIAS[ev.recomendada].nombre}`}
          </p>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {ev.motivos.map((m, k) => <li key={k}>{m}</li>)}
          </ul>
          {ev.alertas.map((m, k) => <p key={k} className="text-sm">⚠️ {m}</p>)}

          {ev.licenciasPermitidas.length > 1 && (
            <fieldset className="space-y-2">
              <legend className="font-semibold">Permiso elegido</legend>
              <Opciones
                nombre={`licencia-${a.id}`}
                valor={seleccion}
                onChange={setElegida}
                opciones={ev.licenciasPermitidas.map((l) => ({ valor: l, texto: LICENCIAS[l].nombre, ayuda: LICENCIAS[l].explicacion }))}
              />
            </fieldset>
          )}
          <p className="text-sm">
            Con este permiso podrá ir a: {aptitud.commons ? 'Commons ✅ · Wikidata ✅' : 'Commons ⛔ · Wikidata ⛔'} · GBIF {aptitud.gbif ? '✅' : '⛔'}
          </p>

          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-48 flex-1">
              <Campo etiqueta="Confirma: tu nombre">
                {(p) => <input {...p} className={CLASE_ENTRADA} value={persona} onChange={(x) => setPersona(x.target.value)} />}
              </Campo>
            </div>
            <Boton disabled={!persona.trim()} onClick={confirmar}>
              {a.licencia?.id === seleccion ? 'Volver a confirmar' : 'Confirmar permiso'}
            </Boton>
          </div>
          {a.licencia && (
            <p className="text-sm text-tinta/70">
              Confirmado por {a.licencia.confirmadaPor} el {new Date(a.licencia.fechaConfirmacion).toLocaleDateString('es')}.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
