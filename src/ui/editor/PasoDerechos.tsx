/**
 * Paso 4 · Derechos: tarjetas plegables por imagen con resumen de estado inmediato.
 * Cada archivo se evalúa según la ley del país del museo (VE 60 años / MX 100 años)
 * y muestra con claridad si entra al paquete ZIP o queda restringido solo en local.
 */
import { useId, useState, type ReactNode } from 'react';
import {
  ETIQUETAS_ROL_ARCHIVO,
  LICENCIAS,
  VERSION_MOTOR,
  aptitudDeLicencia,
  creditoFoto,
  entradaDerechosPredeterminada,
  evaluarDerechos,
  titularDerechos,
  type Archivo,
  type EntradaDerechos,
  type LicenciaId,
  type Registro,
} from '../../schema/index.ts';
import { Aviso, Boton, CLASE_ENTRADA, Campo } from '../componentes/basicos.tsx';
import { useEdicionActual } from './edicion.tsx';
import { Imagen } from './PasoFotos.tsx';

type Entrada = EntradaDerechos;

function entradaInicial(
  r: Registro,
  a: Archivo,
  config: Parameters<typeof entradaDerechosPredeterminada>[0],
): Entrada {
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
    return (
      <Aviso tipo="alerta" titulo="Todavía no hay imágenes">
        Añade al menos una foto en el paso «Fotos» para evaluar sus derechos y licencias.
      </Aviso>
    );
  }

  const total = e.registro.archivos.length;
  const confirmadas = e.registro.archivos.filter((a) => Boolean(a.licencia)).length;
  const aptasZip = e.registro.archivos.filter((a) => a.licencia && aptitudDeLicencia(a.licencia.id).commons).length;
  const restringidas = e.registro.archivos.filter((a) => a.licencia && !aptitudDeLicencia(a.licencia.id).commons).length;
  const primeraPendiente = e.registro.archivos.findIndex((a) => !a.licencia);

  return (
    <div className="space-y-5">
      <div className="banda-petroleo flex flex-col justify-between gap-4 rounded-xl p-5 text-papel sm:flex-row sm:items-center">
        <div className="space-y-1">
          <p className="font-serif text-lg font-medium text-papel">
            Marco legal · {e.config.jurisdiccion === 'MX' ? 'México (100 años post mortem)' : 'Venezuela (60 años post mortem)'}
          </p>
          <p className="text-sm text-papel/75">
            Cada archivo conserva su licencia individual. Los restringidos se quedan solo en este dispositivo.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 font-mono text-[11px] font-semibold tabular-nums">
          <span className="rounded-full border border-papel/20 bg-papel/10 px-3 py-1 text-papel">
            {confirmadas}/{total} confirmadas
          </span>
          {aptasZip > 0 && (
            <span className="rounded-full border border-herbario-borde/40 bg-herbario/35 px-3 py-1 text-herbario-claro">
              {aptasZip} {aptasZip === 1 ? 'entra al ZIP' : 'entran al ZIP'}
            </span>
          )}
          {restringidas > 0 && (
            <span className="rounded-full border border-terracota-borde/40 bg-terracota/35 px-3 py-1 text-terracota-claro">
              {restringidas} {restringidas === 1 ? 'restringida' : 'restringidas'}
            </span>
          )}
        </div>
      </div>

      <div className="space-y-3.5">
        {e.registro.archivos.map((a, i) => (
          <AsistenteImagen
            key={a.id}
            archivo={a}
            indice={i}
            abiertaInicial={primeraPendiente === -1 ? i === 0 && total === 1 : i === primeraPendiente}
          />
        ))}
      </div>
    </div>
  );
}

function Opciones<T extends string>({
  nombre,
  valor,
  opciones,
  onChange,
}: {
  nombre: string;
  valor: T | undefined;
  opciones: readonly { valor: T; texto: string; ayuda?: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="grid min-w-0 gap-2">
      {opciones.map((o) => {
        const activa = valor === o.valor;
        return (
          <label
            key={o.valor}
            className={`flex min-w-0 cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors duration-150 ${
              activa
                ? 'border-herbario bg-herbario-claro/55 shadow-[inset_0_0_0_1px_var(--color-herbario)]'
                : 'border-borde bg-papel/50 hover:border-borde-fuerte hover:bg-archivo/50'
            }`}
          >
            <input
              type="radio"
              name={nombre}
              className="mt-0.5 size-4.5 shrink-0 accent-herbario"
              checked={activa}
              onChange={() => onChange(o.valor)}
            />
            <span className="min-w-0 flex-1 break-words">
              <span className="block text-sm font-semibold text-tinta">{o.texto}</span>
              {o.ayuda && <span className="mt-0.5 block text-xs leading-relaxed text-tinta-suave">{o.ayuda}</span>}
            </span>
          </label>
        );
      })}
    </div>
  );
}

function Pregunta({ numero, titulo, children }: { numero: string; titulo: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0 space-y-2.5">
      <legend className="flex max-w-full items-baseline gap-2 break-words text-sm font-bold text-tinta">
        <span className="shrink-0 font-mono text-xs font-semibold text-herbario">{numero}</span>
        <span className="min-w-0">{titulo}</span>
      </legend>
      {children}
    </fieldset>
  );
}

function Casilla({
  marcado,
  onChange,
  texto,
  ayuda,
}: {
  marcado: boolean;
  onChange: (v: boolean) => void;
  texto: string;
  ayuda?: string;
}) {
  return (
    <label
      className={`flex min-w-0 cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors ${
        marcado ? 'border-herbario-borde bg-herbario-claro/45' : 'border-borde bg-papel/45 hover:bg-archivo/50'
      }`}
    >
      <input
        type="checkbox"
        className="mt-0.5 size-4.5 shrink-0 accent-herbario"
        checked={marcado}
        onChange={(ev) => onChange(ev.target.checked)}
      />
      <span className="min-w-0 flex-1 break-words">
        <span className="block text-sm font-semibold text-tinta">{texto}</span>
        {ayuda && <span className="mt-0.5 block text-xs leading-relaxed text-tinta-suave">{ayuda}</span>}
      </span>
    </label>
  );
}

function InsigniaDestino({ nombre, ok }: { nombre: string; ok: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${
        ok
          ? 'border-herbario-borde bg-marfil text-herbario'
          : 'border-terracota-borde bg-marfil text-terracota'
      }`}
    >
      <span>{nombre}</span>
      <span className="opacity-80">{ok ? 'Apto' : 'No apto'}</span>
    </span>
  );
}

function AsistenteImagen({
  archivo: a,
  indice: i,
  abiertaInicial,
}: {
  archivo: Archivo;
  indice: number;
  abiertaInicial: boolean;
}) {
  const e = useEdicionActual();
  const entrada = entradaInicial(e.registro, a, e.config);
  const ev = evaluarDerechos(entrada, { sensibilidad: e.registro.sensibilidad });
  const [elegida, setElegida] = useState<LicenciaId | undefined>(a.licencia?.id);
  const [persona, setPersona] = useState(() => localStorage.getItem('persona') ?? '');
  const [abierta, setAbierta] = useState(abiertaInicial);
  const panelId = useId();
  const seleccion: LicenciaId = elegida && ev.licenciasPermitidas.includes(elegida) ? elegida : ev.recomendada;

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
      [
        ['archivos', i, 'licencia'],
        {
          id: seleccion,
          titularDerechos: deTercero && autor ? autor : titularDerechos(e.config),
          ...(lic.requiereAtribucion ? { atribucion: creditoFoto(e.config, autor) } : {}),
          versionMotor: VERSION_MOTOR,
          confirmadaPor: persona.trim(),
          fechaConfirmacion: new Date().toISOString(),
        },
      ],
    ]);
  }

  const contenidoConAutor = entrada.contenido !== 'natural';
  const aptitud = aptitudDeLicencia(seleccion);
  const confirmadaApta = a.licencia ? aptitudDeLicencia(a.licencia.id).commons : undefined;

  const badgeEstado = a.licencia
    ? confirmadaApta
      ? {
          texto: `${LICENCIAS[a.licencia.id].nombre} · Entra al ZIP`,
          clase: 'border-herbario-borde bg-herbario-claro text-herbario',
        }
      : {
          texto: `${LICENCIAS[a.licencia.id].nombre} · Excluido del ZIP`,
          clase: 'border-terracota-borde bg-terracota-claro text-terracota',
        }
    : {
        texto: 'Permiso sin confirmar',
        clase: 'border-ambar-borde bg-ambar-claro text-ambar-tinta',
      };

  return (
    <div className="ficha-gabinete overflow-hidden rounded-lg">
      <button
        type="button"
        aria-expanded={abierta}
        aria-controls={panelId}
        onClick={() => setAbierta((v) => !v)}
        className="flex w-full min-w-0 cursor-pointer items-center gap-3 p-3.5 text-left !transform-none transition-colors hover:bg-archivo/50 sm:gap-3.5 sm:p-4"
      >
        <span
          aria-hidden
          className={`inline-grid size-5 shrink-0 place-items-center font-mono text-xs text-herbario transition-transform duration-200 ${
            abierta ? 'rotate-90' : ''
          }`}
        >
          ›
        </span>
        <div className="w-16 shrink-0 overflow-clip rounded-lg border border-borde bg-archivo sm:w-20">
          <Imagen archivo={a} registro={e.registro} compacta />
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="min-w-0 space-y-0.5">
            <span className="block font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em] text-tinta-suave">
              {String(i + 1).padStart(2, '0')} · {ETIQUETAS_ROL_ARCHIVO[a.rol]}
            </span>
            <span className="block max-w-full truncate font-mono text-xs text-tinta-suave/80">{a.nombreOriginal}</span>
          </div>
          <div>
            <span className={`inline-flex max-w-full break-words rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${badgeEstado.clase}`}>
              {badgeEstado.texto}
            </span>
          </div>
        </div>
        <span className={`hidden shrink-0 font-mono text-[11px] font-medium sm:inline ${abierta ? 'text-herbario' : 'text-tinta-suave'}`}>
          {abierta ? 'Contraer' : 'Revisar'}
        </span>
      </button>

      {abierta && (
      <div id={panelId} className="min-w-0 space-y-6 border-t border-borde p-4 sm:p-5">
        <Pregunta numero="01" titulo="¿Qué se ve en la imagen?">
          <Opciones
            nombre={`contenido-${a.id}`}
            valor={entrada.contenido}
            onChange={(v) => responder({ contenido: v })}
            opciones={[
              {
                valor: 'natural',
                texto: 'Un animal, planta, fósil o mineral',
                ayuda: 'La naturaleza no tiene derechos de autor; solo se licencia la fotografía.',
              },
              { valor: 'documento', texto: 'Una ficha, etiqueta o página escrita' },
              { valor: 'obra_2d', texto: 'Un dibujo, pintura o foto antigua' },
              { valor: 'objeto_3d', texto: 'Un objeto hecho por personas' },
            ]}
          />
        </Pregunta>

        <Pregunta numero="02" titulo="¿Cómo se hizo la imagen?">
          <Opciones
            nombre={`toma-${a.id}`}
            valor={entrada.tipoToma}
            onChange={(v) => responder({ tipoToma: v })}
            opciones={[
              {
                valor: 'fotografia',
                texto: 'Es una fotografía',
                ayuda: 'De una pieza con volumen, o con ángulo, luz o encuadre elegidos.',
              },
              {
                valor: 'reproduccion_plana',
                texto: 'Es un escaneo o foto frontal de algo plano',
                ayuda: 'Copia fiel de una ficha, pintura o página: no crea derechos nuevos.',
              },
            ]}
          />
        </Pregunta>

        <Pregunta numero="03" titulo="¿Quién tomó la foto o el escaneo?">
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
            <div className="space-y-3 pt-1">
              <Campo etiqueta="Nombre de quien tomó la imagen">
                {(p) => (
                  <input
                    {...p}
                    className={CLASE_ENTRADA}
                    value={entrada.autorToma?.nombre ?? ''}
                    onChange={(x) =>
                      responder(x.target.value.trim() ? { autorToma: { nombre: x.target.value } } : { autorToma: undefined })
                    }
                  />
                )}
              </Campo>
              <Casilla
                marcado={entrada.cesionToma === true}
                onChange={(v) => responder({ cesionToma: v })}
                texto="Hay autorización escrita para publicarla con licencia libre"
                {...(entrada.autoriaToma === 'personal_museo' && e.config.cesionPersonal.documentada
                  ? {
                      ayuda: `El museo tiene documentada la cesión del personal (${e.config.cesionPersonal.referencia ?? 'documento registrado'}).`,
                    }
                  : {})}
              />
            </div>
          )}
        </Pregunta>

        {contenidoConAutor && (
          <Pregunta numero="04" titulo="¿Quién creó lo que se ve (ficha, pintura, dibujo u objeto)?">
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
              <div className="grid gap-3 pt-1 sm:grid-cols-2">
                <Campo etiqueta="Nombre del autor">
                  {(p) => (
                    <input
                      {...p}
                      className={CLASE_ENTRADA}
                      value={entrada.autorContenido?.nombre ?? ''}
                      onChange={(x) => responder({ autorContenido: { ...entrada.autorContenido!, nombre: x.target.value } })}
                    />
                  )}
                </Campo>
                <Campo etiqueta="Año de fallecimiento" ayuda="Déjalo vacío si vive o no se conoce.">
                  {(p) => (
                    <input
                      {...p}
                      type="number"
                      inputMode="numeric"
                      className={`${CLASE_ENTRADA} font-mono`}
                      value={entrada.autorContenido?.anioFallecimiento ?? ''}
                      onChange={(x) =>
                        responder({
                          autorContenido: {
                            ...entrada.autorContenido!,
                            anioFallecimiento: x.target.value ? Number(x.target.value) : undefined,
                          },
                        })
                      }
                    />
                  )}
                </Campo>
              </div>
            )}
            {entrada.autorContenido && entrada.autorContenido.tipo !== 'persona' && (
              <Campo etiqueta="Año en que se publicó o creó" ayuda="Aproximado, si no se conoce exacto.">
                {(p) => (
                  <input
                    {...p}
                    type="number"
                    inputMode="numeric"
                    className={`${CLASE_ENTRADA} font-mono`}
                    value={entrada.autorContenido?.anioPublicacion ?? ''}
                    onChange={(x) =>
                      responder({
                        autorContenido: {
                          ...entrada.autorContenido!,
                          anioPublicacion: x.target.value ? Number(x.target.value) : undefined,
                        },
                      })
                    }
                  />
                )}
              </Campo>
            )}
            {entrada.contenido === 'obra_2d' && entrada.autorContenido && (
              <Casilla
                marcado={entrada.autorContenido.esFotografia === true}
                onChange={(v) => responder({ autorContenido: { ...entrada.autorContenido!, esFotografia: v } })}
                texto="Lo que se ve es una fotografía antigua"
              />
            )}
            <Casilla
              marcado={entrada.autorizacionContenido === true}
              onChange={(v) => responder({ autorizacionContenido: v })}
              texto="El autor o sus herederos autorizaron publicarlo"
              ayuda="Marcar solo si aún tiene derechos vigentes y existe permiso por escrito."
            />
          </Pregunta>
        )}

        <Pregunta numero={contenidoConAutor ? '05' : '04'} titulo="¿Aparecen personas reconocibles?">
          <div className="space-y-2">
            <Casilla
              marcado={entrada.personasIdentificables === true}
              onChange={(v) => responder({ personasIdentificables: v })}
              texto="Sí, aparecen personas reconocibles"
            />
            {entrada.personasIdentificables && (
              <Casilla
                marcado={entrada.consentimientoPersonas === true}
                onChange={(v) => responder({ consentimientoPersonas: v })}
                texto="Dieron su consentimiento por escrito"
              />
            )}
          </div>
        </Pregunta>

        {/* Veredicto del motor de derechos */}
        <div
          className={`animar-veredicto space-y-4 rounded-xl border p-4 shadow-[0_2px_10px_-6px_rgba(20,45,53,0.14)] sm:p-5 ${
            ev.recomendada === 'restringido'
              ? 'border-terracota-borde bg-terracota-claro/80'
              : 'border-herbario-borde bg-herbario-claro/70'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-serif text-xl font-medium text-tinta">
              {ev.recomendada === 'restringido'
                ? 'Por ahora no se puede publicar'
                : `Licencia recomendada: ${LICENCIAS[ev.recomendada].nombre}`}
            </p>
            <span
              className={`rounded-full px-2.5 py-1 font-mono text-[10.5px] font-semibold tracking-[0.06em] ${
                ev.recomendada === 'restringido' ? 'bg-terracota text-marfil' : 'bg-herbario text-marfil'
              }`}
            >
              {ev.recomendada === 'restringido' ? 'EXCLUIDO DEL ZIP' : 'APTO PARA PUBLICAR'}
            </span>
          </div>

          <ul className="space-y-1 text-sm text-tinta-suave">
            {ev.motivos.map((m, k) => (
              <li key={k} className="flex gap-2">
                <span aria-hidden className="font-mono text-tinta-suave/70">
                  —
                </span>
                <span>{m}</span>
              </li>
            ))}
          </ul>

          {ev.alertas.length > 0 && (
            <div className="space-y-1 rounded-md border border-ambar-borde bg-ambar-claro/80 px-3 py-2 text-xs text-ambar-tinta">
              {ev.alertas.map((m, k) => (
                <p key={k}>
                  <strong className="font-mono uppercase tracking-[0.06em]">Atención:</strong> {m}
                </p>
              ))}
            </div>
          )}

          {ev.licenciasPermitidas.length > 1 && (
            <fieldset className="space-y-2">
              <legend className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-tinta-suave">
                Elegir licencia aplicable
              </legend>
              <Opciones
                nombre={`licencia-${a.id}`}
                valor={seleccion}
                onChange={setElegida}
                opciones={ev.licenciasPermitidas.map((l) => ({
                  valor: l,
                  texto: LICENCIAS[l].nombre,
                  ayuda: LICENCIAS[l].explicacion,
                }))}
              />
            </fieldset>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] text-tinta-suave">Destinos:</span>
            <InsigniaDestino nombre="Commons" ok={aptitud.commons} />
            <InsigniaDestino nombre="Wikidata" ok={aptitud.commons} />
            <InsigniaDestino nombre="GBIF" ok={aptitud.gbif} />
          </div>

          <div className="flex flex-col items-stretch gap-3 border-t border-borde/70 pt-3 sm:flex-row sm:items-end">
            <div className="min-w-0 flex-1">
              <Campo etiqueta="Confirmar con tu nombre">
                {(p) => (
                  <input
                    {...p}
                    className={CLASE_ENTRADA}
                    placeholder="Ej. Ana Pérez"
                    value={persona}
                    onChange={(x) => setPersona(x.target.value)}
                  />
                )}
              </Campo>
            </div>
            <Boton className="w-full sm:w-auto" disabled={!persona.trim()} onClick={confirmar}>
              {a.licencia?.id === seleccion ? 'Actualizar confirmación' : 'Confirmar permiso'}
            </Boton>
          </div>

          {a.licencia && (
            <p className="font-mono text-xs text-tinta-suave">
              Confirmado por {a.licencia.confirmadaPor} el {new Date(a.licencia.fechaConfirmacion).toLocaleDateString('es')}.
            </p>
          )}
        </div>
      </div>
      )}
    </div>
  );
}
