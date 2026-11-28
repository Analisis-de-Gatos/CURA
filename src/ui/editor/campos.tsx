/**
 * Campos del formulario enlazados a una ruta del registro. La etiqueta y la ayuda
 * salen del esquema (`.meta()`), así los textos están en un solo lugar.
 */
import { metaDeRuta, sugerirCodigoPais, sugerirFechaIso, type Dimension } from '../../schema/index.ts';
import { Boton, CLASE_ENTRADA, Campo } from '../componentes/basicos.tsx';
import { useEdicionActual } from './edicion.tsx';
import type { RutaCampo } from './rutas.ts';

export interface Opcion {
  valor: string;
  texto: string;
}

interface PropsBase {
  ruta: RutaCampo;
  /** Sustituye la etiqueta del esquema, si hace falta un texto más claro. */
  etiqueta?: string;
  ayuda?: string;
  obligatorio?: boolean;
}

/**
 * Las descripciones del esquema incluyen referencias técnicas para la documentación
 * ("dcterms:type.", "(dwc:catalogNumber, Wikidata P217)"). En la interfaz se omiten.
 */
export function ayudaLlana(texto: string | undefined): string | undefined {
  if (!texto) return undefined;
  const tecnico = /(?:dwc:|dcterms:|Wikidata P\d)/;
  const limpio = texto
    // 1. Paréntesis con referencias: "(dwc:catalogNumber, Wikidata P217)"
    .replace(/\s*\([^)]*(?:dwc:|dcterms:|Wikidata P\d)[^)]*\)/g, '')
    // 2. Frases enteras técnicas: "dcterms:type." o "Se exporta en dcterms:medium…"
    .split(/(?<=\.)\s+/)
    .filter((frase) => !tecnico.test(frase))
    .join(' ')
    .trim();
  return limpio || undefined;
}

function useCampo({ ruta, etiqueta, ayuda }: PropsBase) {
  const e = useEdicionActual();
  const meta = metaDeRuta(ruta, e.esquema);
  return {
    e,
    etiqueta: etiqueta ?? meta.titulo ?? String(ruta[ruta.length - 1]),
    ayuda: ayuda ?? ayudaLlana(meta.ayuda),
    error: e.errorDe(ruta),
    valor: e.valor(ruta),
  };
}

export function CampoTexto(props: PropsBase & { largo?: boolean; placeholder?: string }) {
  const { e, etiqueta, ayuda, error, valor } = useCampo(props);
  const texto = typeof valor === 'string' ? valor : '';
  return (
    <Campo etiqueta={etiqueta} {...(ayuda ? { ayuda } : {})} {...(error ? { error } : {})} {...(props.obligatorio ? { obligatorio: true } : {})}>
      {(p) =>
        props.largo ? (
          <textarea {...p} rows={5} className={CLASE_ENTRADA} value={texto} placeholder={props.placeholder} onChange={(ev) => e.cambiar(props.ruta, ev.target.value)} />
        ) : (
          <input {...p} className={CLASE_ENTRADA} value={texto} placeholder={props.placeholder} onChange={(ev) => e.cambiar(props.ruta, ev.target.value)} />
        )
      }
    </Campo>
  );
}

export function CampoNumero(props: PropsBase & { entero?: boolean; paso?: string }) {
  const { e, etiqueta, ayuda, error, valor } = useCampo(props);
  return (
    <Campo etiqueta={etiqueta} {...(ayuda ? { ayuda } : {})} {...(error ? { error } : {})}>
      {(p) => (
        <input
          {...p}
          type="number"
          inputMode="decimal"
          step={props.paso ?? (props.entero ? '1' : 'any')}
          className={CLASE_ENTRADA}
          value={typeof valor === 'number' ? valor : ''}
          onChange={(ev) => e.cambiar(props.ruta, ev.target.value === '' ? undefined : Number(ev.target.value))}
        />
      )}
    </Campo>
  );
}

export function CampoSeleccion(props: PropsBase & { opciones: readonly Opcion[] }) {
  const { e, etiqueta, ayuda, error, valor } = useCampo(props);
  return (
    <Campo etiqueta={etiqueta} {...(ayuda ? { ayuda } : {})} {...(error ? { error } : {})} {...(props.obligatorio ? { obligatorio: true } : {})}>
      {(p) => (
        <select {...p} className={CLASE_ENTRADA} value={typeof valor === 'string' ? valor : ''} onChange={(ev) => e.cambiar(props.ruta, ev.target.value || undefined)}>
          <option value="">— Sin indicar —</option>
          {props.opciones.map((o) => (
            <option key={o.valor} value={o.valor}>{o.texto}</option>
          ))}
        </select>
      )}
    </Campo>
  );
}

export function CampoSiNo(props: PropsBase) {
  const { e, etiqueta, ayuda, valor } = useCampo(props);
  return (
    <label className="flex cursor-pointer gap-3">
      <input type="checkbox" className="mt-1 size-5 shrink-0 accent-turquesa" checked={valor === true} onChange={(ev) => e.cambiar(props.ruta, ev.target.checked)} />
      <span>
        <span className="font-semibold">{etiqueta}</span>
        {ayuda && <span className="block text-sm text-tinta/70">{ayuda}</span>}
      </span>
    </label>
  );
}

/**
 * Fecha normalizada con sugerencia a partir del texto original de la ficha:
 * "marzo 1948" → botón «Usar 1948-03». Al aceptarla, se anota la procedencia del dato.
 */
export function CampoFecha(props: PropsBase & { rutaVerbatim?: RutaCampo }) {
  const { e, etiqueta, ayuda, error, valor } = useCampo(props);
  const texto = typeof valor === 'string' ? valor : '';
  const verbatim = props.rutaVerbatim ? e.valor(props.rutaVerbatim) : undefined;
  const sugerencia = typeof verbatim === 'string' ? sugerirFechaIso(verbatim) : undefined;
  const mostrar = sugerencia && sugerencia.valor !== texto;

  function aceptar() {
    if (!sugerencia || typeof verbatim !== 'string') return;
    const fichaId = e.registro.archivos.find((a) => a.rol === 'ficha' || a.rol === 'etiqueta')?.id;
    e.cambiarVarios([
      [props.ruta, sugerencia.valor],
      [['procedencia', 'porCampo', props.ruta.join('.')], { valorVerbatim: verbatim, metodo: 'transcripcion_manual', ...(fichaId ? { archivoFuenteId: fichaId } : {}) }],
    ]);
  }

  return (
    <Campo etiqueta={etiqueta} ayuda={ayuda ?? 'AAAA, AAAA-MM o AAAA-MM-DD. Un intervalo: AAAA/AAAA.'} {...(error ? { error } : {})}>
      {(p) => (
        <div className="space-y-2">
          <input {...p} className={CLASE_ENTRADA} inputMode="numeric" placeholder="p. ej. 1948-03" value={texto} onChange={(ev) => e.cambiar(props.ruta, ev.target.value)} />
          {mostrar && (
            <div className="rounded-xl bg-mostaza/20 p-3 text-sm">
              <p>
                La ficha dice «<strong>{verbatim as string}</strong>». ¿Usar <strong>{sugerencia.valor}</strong>?
              </p>
              {sugerencia.nota && <p className="text-tinta/70">{sugerencia.nota}</p>}
              <Boton variante="secundario" className="mt-2" onClick={aceptar}>Usar {sugerencia.valor}</Boton>
            </div>
          )}
        </div>
      )}
    </Campo>
  );
}

/** País con sugerencia automática del código de dos letras. */
export function CampoPais({ rutaNombre, rutaCodigo }: { rutaNombre: RutaCampo; rutaCodigo: RutaCampo }) {
  const e = useEdicionActual();
  const nombre = e.valor(rutaNombre);
  const codigo = e.valor(rutaCodigo);
  const sugerido = typeof nombre === 'string' ? sugerirCodigoPais(nombre) : undefined;
  return (
    <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
      <CampoTexto ruta={rutaNombre} />
      <div className="space-y-2">
        <CampoTexto ruta={rutaCodigo} />
        {sugerido && sugerido !== codigo && (
          <Boton variante="secundario" onClick={() => e.cambiar(rutaCodigo, sugerido)}>Usar {sugerido}</Boton>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Listas
// ---------------------------------------------------------------------------

function useLista<T>(ruta: RutaCampo) {
  const e = useEdicionActual();
  const lista = (Array.isArray(e.valor(ruta)) ? e.valor(ruta) : []) as T[];
  return {
    e,
    lista,
    poner: (nueva: T[]) => e.cambiar(ruta, nueva),
    cambiarElemento: (i: number, v: T) => e.cambiar(ruta, lista.map((x, j) => (j === i ? v : x))),
    quitar: (i: number) => e.cambiar(ruta, lista.filter((_, j) => j !== i)),
  };
}

function MarcoLista({ ruta, etiqueta, ayuda, onAgregar, textoAgregar, children }: {
  ruta: RutaCampo; etiqueta?: string; ayuda?: string; onAgregar: () => void; textoAgregar: string; children: React.ReactNode;
}) {
  const e = useEdicionActual();
  const meta = metaDeRuta(ruta, e.esquema);
  const errorLista = e.errores.filter((x) => x.ruta.startsWith(ruta.join('.'))).map((x) => `${x.campo}: ${x.mensaje}`);
  return (
    <fieldset className="space-y-2">
      <legend className="font-semibold">{etiqueta ?? meta.titulo}</legend>
      {(ayuda ?? ayudaLlana(meta.ayuda)) && <p className="text-sm text-tinta/70">{ayuda ?? ayudaLlana(meta.ayuda)}</p>}
      <div className="space-y-2">{children}</div>
      {errorLista.map((m, i) => <p key={i} className="text-sm font-semibold text-coral">{m}</p>)}
      <Boton variante="secundario" onClick={onAgregar}>＋ {textoAgregar}</Boton>
    </fieldset>
  );
}

const BotonQuitar = ({ onClick, texto }: { onClick: () => void; texto: string }) => (
  <button type="button" onClick={onClick} aria-label={texto} className="grid size-12 shrink-0 place-items-center rounded-xl text-coral ring-1 ring-coral/30 hover:bg-coral/10">✕</button>
);

/** Lista de personas (recolectores, identificadores, creadores). */
export function ListaPersonas({ ruta, etiqueta, textoAgregar = 'Añadir persona', conAnios = false }: {
  ruta: RutaCampo; etiqueta?: string; textoAgregar?: string; conAnios?: boolean;
}) {
  type Persona = { nombre: string; rol?: string; anioFallecimiento?: number };
  const { lista, poner, cambiarElemento, quitar } = useLista<Persona>(ruta);
  return (
    <MarcoLista ruta={ruta} {...(etiqueta ? { etiqueta } : {})} textoAgregar={textoAgregar} onAgregar={() => poner([...lista, { nombre: '' }])}>
      {lista.map((p, i) => (
        <div key={i} className="flex flex-wrap items-start gap-2">
          <input aria-label={`Nombre ${i + 1}`} className={`${CLASE_ENTRADA} min-w-0 flex-[2]`} placeholder="Nombre" value={p.nombre} onChange={(ev) => cambiarElemento(i, { ...p, nombre: ev.target.value })} />
          {conAnios && (
            <>
              <input aria-label={`Rol ${i + 1}`} className={`${CLASE_ENTRADA} min-w-0 flex-1`} placeholder="Rol (autor, fabricante…)" value={p.rol ?? ''} onChange={(ev) => cambiarElemento(i, sinVacios({ ...p, rol: ev.target.value }))} />
              <input aria-label={`Año de fallecimiento ${i + 1}`} type="number" className={`${CLASE_ENTRADA} w-32`} placeholder="Año muerte" value={p.anioFallecimiento ?? ''} onChange={(ev) => cambiarElemento(i, sinVacios({ ...p, anioFallecimiento: ev.target.value ? Number(ev.target.value) : undefined }))} />
            </>
          )}
          <BotonQuitar texto={`Quitar persona ${i + 1}`} onClick={() => quitar(i)} />
        </div>
      ))}
    </MarcoLista>
  );
}

/** Lista de textos simples (técnicas, palabras clave). */
export function ListaTextos({ ruta, textoAgregar }: { ruta: RutaCampo; textoAgregar: string }) {
  const { lista, poner, cambiarElemento, quitar } = useLista<string>(ruta);
  return (
    <MarcoLista ruta={ruta} textoAgregar={textoAgregar} onAgregar={() => poner([...lista, ''])}>
      {lista.map((t, i) => (
        <div key={i} className="flex gap-2">
          <input aria-label={`${textoAgregar} ${i + 1}`} className={CLASE_ENTRADA} value={t} onChange={(ev) => cambiarElemento(i, ev.target.value)} />
          <BotonQuitar texto={`Quitar ${i + 1}`} onClick={() => quitar(i)} />
        </div>
      ))}
    </MarcoLista>
  );
}

/** Lista de conceptos con nombre (materiales). */
export function ListaConceptos({ ruta, textoAgregar }: { ruta: RutaCampo; textoAgregar: string }) {
  type Concepto = { nombre: string; wikidataQid?: string };
  const { lista, poner, cambiarElemento, quitar } = useLista<Concepto>(ruta);
  return (
    <MarcoLista ruta={ruta} textoAgregar={textoAgregar} onAgregar={() => poner([...lista, { nombre: '' }])}>
      {lista.map((c, i) => (
        <div key={i} className="flex gap-2">
          <input aria-label={`${textoAgregar} ${i + 1}`} className={CLASE_ENTRADA} value={c.nombre} onChange={(ev) => cambiarElemento(i, { nombre: ev.target.value })} />
          <BotonQuitar texto={`Quitar ${i + 1}`} onClick={() => quitar(i)} />
        </div>
      ))}
    </MarcoLista>
  );
}

const TIPOS_DIMENSION: { valor: Dimension['tipo']; texto: string }[] = [
  { valor: 'alto', texto: 'Alto' }, { valor: 'ancho', texto: 'Ancho' }, { valor: 'largo', texto: 'Largo' },
  { valor: 'profundidad', texto: 'Profundidad' }, { valor: 'diametro', texto: 'Diámetro' }, { valor: 'peso', texto: 'Peso' },
];
const UNIDADES: Dimension['unidad'][] = ['mm', 'cm', 'm', 'g', 'kg'];

/** Medidas: tipo, número y unidad. */
export function ListaDimensiones({ ruta }: { ruta: RutaCampo }) {
  type Dim = { tipo: Dimension['tipo']; valor?: number; unidad: Dimension['unidad'] };
  const { lista, poner, cambiarElemento, quitar } = useLista<Dim>(ruta);
  return (
    <MarcoLista ruta={ruta} textoAgregar="Añadir medida" onAgregar={() => poner([...lista, { tipo: 'alto', unidad: 'cm' }])}>
      {lista.map((d, i) => (
        <div key={i} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_3rem] gap-2 rounded-xl bg-crema/40 p-2">
          <select aria-label={`Tipo de medida ${i + 1}`} className={`${CLASE_ENTRADA} col-span-2`} value={d.tipo} onChange={(ev) => cambiarElemento(i, { ...d, tipo: ev.target.value as Dim['tipo'] })}>
            {TIPOS_DIMENSION.map((t) => <option key={t.valor} value={t.valor}>{t.texto}</option>)}
          </select>
          <BotonQuitar texto={`Quitar medida ${i + 1}`} onClick={() => quitar(i)} />
          <input aria-label={`Valor ${i + 1}`} type="number" inputMode="decimal" step="any" placeholder="Número" className={CLASE_ENTRADA} value={d.valor ?? ''} onChange={(ev) => cambiarElemento(i, sinVacios({ ...d, valor: ev.target.value ? Number(ev.target.value) : undefined }))} />
          <select aria-label={`Unidad ${i + 1}`} className={CLASE_ENTRADA} value={d.unidad} onChange={(ev) => cambiarElemento(i, { ...d, unidad: ev.target.value as Dim['unidad'] })}>
            {UNIDADES.map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
        </div>
      ))}
    </MarcoLista>
  );
}

/** Inscripciones y marcas: texto y dónde está. */
export function ListaInscripciones({ ruta }: { ruta: RutaCampo }) {
  type Ins = { texto: string; ubicacion?: string };
  const { lista, poner, cambiarElemento, quitar } = useLista<Ins>(ruta);
  return (
    <MarcoLista ruta={ruta} textoAgregar="Añadir inscripción" onAgregar={() => poner([...lista, { texto: '' }])}>
      {lista.map((x, i) => (
        <div key={i} className="flex flex-wrap gap-2">
          <input aria-label={`Texto de la inscripción ${i + 1}`} className={`${CLASE_ENTRADA} min-w-0 flex-[2]`} placeholder="Texto tal cual" value={x.texto} onChange={(ev) => cambiarElemento(i, { ...x, texto: ev.target.value })} />
          <input aria-label={`Dónde está ${i + 1}`} className={`${CLASE_ENTRADA} min-w-0 flex-1`} placeholder="Dónde (base, tapa…)" value={x.ubicacion ?? ''} onChange={(ev) => cambiarElemento(i, sinVacios({ ...x, ubicacion: ev.target.value }))} />
          <BotonQuitar texto={`Quitar inscripción ${i + 1}`} onClick={() => quitar(i)} />
        </div>
      ))}
    </MarcoLista>
  );
}

/** Quita las propiedades vacías de un objeto (para no guardar "" ni undefined). */
function sinVacios<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '')) as T;
}
