/**
 * Evaluación de la prueba de uso: compara los registros que hizo el personal del
 * museo con una "versión de referencia" (la transcripción correcta de las mismas
 * fichas) y mide, campo por campo, cuánto coincide.
 *
 * Resultado por campo:
 *  - correcto:   igual a la referencia.
 *  - casi:       igual salvo mayúsculas, acentos, espacios o signos ("merida" vs "Mérida").
 *  - incorrecto: distinto.
 *  - faltante:   la referencia tiene valor y el registro no.
 *  - sobrante:   el registro tiene un valor que la referencia no tiene (no resta precisión).
 */
import {
  ESQUEMAS_POR_PERFIL, ETIQUETAS_ROL_ARCHIVO, etiquetaDeRuta, normalizarTexto, validarBorrador, validarParaExportar, type Perfil,
} from '../schema/index.ts';

export type ResultadoCampo = 'correcto' | 'casi' | 'incorrecto' | 'faltante' | 'sobrante';

export interface ComparacionCampo {
  ruta: string;
  etiqueta: string;
  referencia?: string;
  candidato?: string;
  resultado: ResultadoCampo;
}

export interface Conteo {
  correcto: number;
  casi: number;
  incorrecto: number;
  faltante: number;
  sobrante: number;
  /** Campos con valor en la referencia. */
  total: number;
  /** (correcto + casi) / total, entre 0 y 1. */
  precision: number;
}

export interface ComparacionRegistro {
  clave: string;
  encontrado: boolean;
  /** ¿El registro del personal pasaría la validación para exportar? */
  listoParaExportar: boolean;
  campos: ComparacionCampo[];
  conteo: Conteo;
}

export interface ResultadoEvaluacion {
  registros: ComparacionRegistro[];
  /** Registros del personal que no tienen pareja en la referencia. */
  sinReferencia: string[];
  global: Conteo;
  /** Campos ordenados de más a menos errores. */
  porCampo: { ruta: string; etiqueta: string; errores: number; total: number }[];
}

/**
 * Partes del registro que no se comparan: las genera el sistema, dependen de la sesión
 * o las rellena la configuración del museo (institución, colección, tipo de pieza).
 * Así la precisión mide solo lo que la persona transcribió.
 */
const EXCLUIDOS = new Set([
  'id', 'esquema', 'creado', 'modificado', 'revision', 'procedencia', 'enlaces', 'notasInternas', 'archivos',
  'institucion', 'coleccion', 'perfil',
]);
const TOLERANCIA_NUMERICA = 1e-4;

/** Vacío = sin valor. Una casilla sin marcar (false) también cuenta como vacía: nadie la escribió. */
const vacio = (v: unknown) =>
  v === undefined || v === null || v === '' || v === false || (Array.isArray(v) && v.length === 0);

function aTexto(v: unknown): string {
  if (Array.isArray(v)) return v.map(aTexto).sort().join(' | ');
  if (v !== null && typeof v === 'object') {
    return Object.entries(v as Record<string, unknown>)
      .filter(([, x]) => !vacio(x))
      .map(([, x]) => aTexto(x))
      .join(' ');
  }
  return String(v);
}

/** Aplana el registro en rutas → valor. Las listas se comparan completas, sin importar el orden. */
export function aplanar(valor: unknown, prefijo: string[] = [], salida = new Map<string, unknown>()): Map<string, unknown> {
  if (valor !== null && typeof valor === 'object' && !Array.isArray(valor)) {
    for (const [k, v] of Object.entries(valor as Record<string, unknown>)) {
      if (prefijo.length === 0 && EXCLUIDOS.has(k)) continue;
      aplanar(v, [...prefijo, k], salida);
    }
    return salida;
  }
  if (!vacio(valor)) salida.set(prefijo.join('.'), valor);
  return salida;
}

/** Licencias por tipo de imagen: comprueba el asistente de derechos sin depender de los ids de archivo. */
function licenciasPorRol(registro: unknown): Map<string, unknown> {
  const salida = new Map<string, unknown>();
  const archivos = (registro as { archivos?: { rol?: string; licencia?: { id?: string } }[] })?.archivos ?? [];
  const porRol = new Map<string, string[]>();
  for (const a of archivos) {
    if (!a.rol) continue;
    porRol.set(a.rol, [...(porRol.get(a.rol) ?? []), a.licencia?.id ?? '(sin licencia)']);
  }
  for (const [rol, lics] of porRol) salida.set(`archivos.${rol}.licencia`, lics);
  return salida;
}

function comparar(ref: unknown, cand: unknown): ResultadoCampo {
  if (vacio(cand)) return 'faltante';
  if (typeof ref === 'number' && typeof cand === 'number') {
    return Math.abs(ref - cand) <= TOLERANCIA_NUMERICA ? 'correcto' : 'incorrecto';
  }
  const a = aTexto(ref).trim();
  const b = aTexto(cand).trim();
  if (a === b) return 'correcto';
  return normalizarTexto(a) === normalizarTexto(b) ? 'casi' : 'incorrecto';
}

function conteo(campos: readonly ComparacionCampo[]): Conteo {
  const c = { correcto: 0, casi: 0, incorrecto: 0, faltante: 0, sobrante: 0 };
  for (const f of campos) c[f.resultado]++;
  const total = c.correcto + c.casi + c.incorrecto + c.faltante;
  return { ...c, total, precision: total ? (c.correcto + c.casi) / total : 1 };
}

/** Parsea como borrador para aplicar valores por defecto; si falla, usa el dato tal cual. */
function normalizarRegistro(dato: unknown): unknown {
  const r = validarBorrador(dato);
  return r.ok ? r.datos : dato;
}

const claveDe = (r: unknown) => {
  const x = r as { numeroCatalogo?: string; id?: string };
  return (x?.numeroCatalogo ?? x?.id ?? '?').trim().toUpperCase();
};

export function compararRegistro(referencia: unknown, candidato: unknown): ComparacionRegistro {
  const ref = normalizarRegistro(referencia);
  const cand = normalizarRegistro(candidato);
  const perfil = (ref as { perfil?: Perfil }).perfil;
  const esquema = perfil && perfil in ESQUEMAS_POR_PERFIL ? ESQUEMAS_POR_PERFIL[perfil].borrador : undefined;

  const fr = new Map([...aplanar(ref), ...licenciasPorRol(ref)]);
  const fc = new Map([...aplanar(cand), ...licenciasPorRol(cand)]);
  const etiqueta = (ruta: string) => {
    if (ruta.startsWith('archivos.')) {
      const rol = ruta.split('.')[1] as keyof typeof ETIQUETAS_ROL_ARCHIVO;
      return `Licencia de: ${ETIQUETAS_ROL_ARCHIVO[rol] ?? rol}`;
    }
    return esquema ? etiquetaDeRuta(ruta.split('.'), esquema) : ruta;
  };

  const campos: ComparacionCampo[] = [];
  for (const [ruta, vr] of fr) {
    const vc = fc.get(ruta);
    campos.push({
      ruta,
      etiqueta: etiqueta(ruta),
      referencia: aTexto(vr),
      ...(vacio(vc) ? {} : { candidato: aTexto(vc) }),
      resultado: comparar(vr, vc),
    });
  }
  for (const [ruta, vc] of fc) {
    if (!fr.has(ruta)) campos.push({ ruta, etiqueta: etiqueta(ruta), candidato: aTexto(vc), resultado: 'sobrante' });
  }
  return {
    clave: claveDe(referencia),
    encontrado: true,
    listoParaExportar: validarParaExportar(candidato).ok,
    campos,
    conteo: conteo(campos),
  };
}

/** Compara dos conjuntos de registros emparejándolos por número de catálogo. */
export function evaluarPruebaDeUso(referencias: readonly unknown[], candidatos: readonly unknown[]): ResultadoEvaluacion {
  const porClave = new Map(candidatos.map((c) => [claveDe(c), c]));
  const registros: ComparacionRegistro[] = referencias.map((ref) => {
    const cand = porClave.get(claveDe(ref));
    if (cand === undefined) {
      const campos = [...aplanar(normalizarRegistro(ref))].map(([ruta, v]) => ({
        ruta, etiqueta: ruta, referencia: aTexto(v), resultado: 'faltante' as const,
      }));
      return { clave: claveDe(ref), encontrado: false, listoParaExportar: false, campos, conteo: conteo(campos) };
    }
    return compararRegistro(ref, cand);
  });
  const clavesRef = new Set(referencias.map(claveDe));
  const sinReferencia = candidatos.map(claveDe).filter((k) => !clavesRef.has(k));

  const todos = registros.flatMap((r) => r.campos);
  const agg = new Map<string, { ruta: string; etiqueta: string; errores: number; total: number }>();
  for (const c of todos) {
    if (c.resultado === 'sobrante') continue;
    const a = agg.get(c.ruta) ?? { ruta: c.ruta, etiqueta: c.etiqueta, errores: 0, total: 0 };
    a.total++;
    if (c.resultado === 'incorrecto' || c.resultado === 'faltante') a.errores++;
    agg.set(c.ruta, a);
  }
  const porCampo = [...agg.values()].filter((a) => a.errores > 0).sort((a, b) => b.errores - a.errores || a.ruta.localeCompare(b.ruta));
  return { registros, sinReferencia, global: conteo(todos), porCampo };
}

const pct = (x: number) => `${Math.round(x * 100)} %`;
/** Escapa la barra vertical, que rompe las tablas de Markdown. */
const celda = (s: string | undefined) => (s ?? '').replace(/\|/g, '\\|');

/** Informe en Markdown, en lenguaje llano, para la presentación del reto. */
export function informeMarkdown(r: ResultadoEvaluacion, titulo = 'Resultado de la prueba de uso'): string {
  const g = r.global;
  const l: string[] = [
    `# ${titulo}`,
    '',
    `**Precisión global: ${pct(g.precision)}** de los campos coinciden con la versión de referencia (${g.correcto + g.casi} de ${g.total}).`,
    '',
    '| Resultado | Campos | Significado |',
    '| --- | --: | --- |',
    `| ✅ Correcto | ${g.correcto} | Igual a la referencia |`,
    `| 🟡 Casi | ${g.casi} | Solo cambian mayúsculas, acentos o signos |`,
    `| ❌ Incorrecto | ${g.incorrecto} | Valor distinto |`,
    `| ⬜ Faltante | ${g.faltante} | No se llenó |`,
    `| ➕ Sobrante | ${g.sobrante} | Dato extra que no estaba en la referencia (no resta) |`,
    '',
    '## Por pieza',
    '',
    '| Pieza | Precisión | Errores | ¿Lista para exportar? |',
    '| --- | --: | --: | :-: |',
  ];
  for (const reg of r.registros) {
    const err = reg.conteo.incorrecto + reg.conteo.faltante;
    l.push(`| ${reg.clave}${reg.encontrado ? '' : ' (no registrada)'} | ${pct(reg.conteo.precision)} | ${err} | ${reg.listoParaExportar ? '✅' : '❌'} |`);
  }
  if (r.porCampo.length) {
    l.push('', '## Campos con más errores', '', '| Campo | Errores | De |', '| --- | --: | --: |');
    for (const c of r.porCampo.slice(0, 10)) l.push(`| ${celda(c.etiqueta)} | ${c.errores} | ${c.total} |`);
  }
  const detalles = r.registros.flatMap((reg) =>
    reg.campos
      .filter((c) => c.resultado === 'incorrecto' || c.resultado === 'faltante')
      .map((c) => `| ${reg.clave} | ${celda(c.etiqueta)} | ${celda(c.referencia)} | ${c.candidato ? celda(c.candidato) : '—'} |`),
  );
  if (detalles.length) {
    l.push('', '## Detalle de errores', '', '| Pieza | Campo | Referencia | Registrado |', '| --- | --- | --- | --- |', ...detalles);
  }
  if (r.sinReferencia.length) l.push('', `Registros sin referencia (no evaluados): ${r.sinReferencia.join(', ')}`);
  return l.join('\n') + '\n';
}
