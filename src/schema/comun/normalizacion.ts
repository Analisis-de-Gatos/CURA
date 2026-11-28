/**
 * Ayudas para el paso "Normalizar": proponen el valor estándar a partir de lo que
 * dice la ficha. Son SUGERENCIAS: la persona decide si las acepta, y el texto
 * original se conserva siempre en el campo "verbatim".
 */
import { fechaIso } from './primitivos.ts';

const MESES: Record<string, number> = {
  enero: 1, ene: 1, febrero: 2, feb: 2, marzo: 3, mar: 3, abril: 4, abr: 4, mayo: 5, may: 5,
  junio: 6, jun: 6, julio: 7, jul: 7, agosto: 8, ago: 8, septiembre: 9, setiembre: 9, sep: 9, set: 9, sept: 9,
  octubre: 10, oct: 10, noviembre: 11, nov: 11, diciembre: 12, dic: 12,
};
const ROMANOS: Record<string, number> = {
  i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9, x: 10, xi: 11, xii: 12,
};

const dd = (n: number) => String(n).padStart(2, '0');

/** Años de 2 cifras: se asumen del siglo XX (las fichas de museo suelen serlo). */
function anioCompleto(texto: string): number | undefined {
  const n = Number(texto);
  if (!Number.isInteger(n)) return undefined;
  if (texto.length === 4) return n;
  if (texto.length === 2) return 1900 + n;
  return undefined;
}

function sinAcentos(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

export interface SugerenciaFecha {
  valor: string;
  /** Explicación para mostrar, p. ej. "Año de 2 cifras: se asumió 19xx". */
  nota?: string;
}

/**
 * Propone una fecha ISO 8601 a partir del texto de la ficha.
 *   "marzo 1948" → 1948-03 · "14/05/1987" → 1987-05-14 · "14-V-1987" → 1987-05-14
 *   "1950-1959" → 1950/1959 · "3 mar 48" → 1948-03-03 (avisa del siglo)
 * Devuelve undefined si no está seguro (p. ej. "ca. 1950" o "primavera").
 */
export function sugerirFechaIso(texto: string): SugerenciaFecha | undefined {
  const t = sinAcentos(texto).replace(/\s+/g, ' ').trim().replace(/[.,]$/, '');
  if (!t) return undefined;
  if (/\b(ca|circa|aprox|aproximadamente|hacia|antes|despues|siglo|s\.)\b/.test(t)) return undefined;

  let m: RegExpExecArray | null;
  let valor: string | undefined;
  let nota: string | undefined;
  const avisoSiglo = (a: string) => (a.length === 2 ? 'Año escrito con 2 cifras: se asumió 19' + a + '. Compruébelo.' : undefined);

  // Ya en formato ISO
  if ((m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/.exec(t))) valor = t;
  // Intervalo de años: 1950-1959, 1950 a 1959
  else if ((m = /^(\d{4}) ?(?:-|a|al|\/) ?(\d{4})$/.exec(t))) valor = `${m[1]}/${m[2]}`;
  // dd/mm/aaaa, dd-mm-aa, dd.mm.aaaa
  else if ((m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/.exec(t))) {
    const a = anioCompleto(m[3]!);
    if (a) valor = `${a}-${dd(Number(m[2]))}-${dd(Number(m[1]))}`;
    nota = avisoSiglo(m[3]!);
  }
  // dd-mes romano-aaaa: 14-V-1987, 14.v.87
  else if ((m = /^(\d{1,2})[ ./-]([ivx]+)[ ./-](\d{2}|\d{4})$/.exec(t)) && ROMANOS[m[2]!]) {
    const a = anioCompleto(m[3]!);
    if (a) valor = `${a}-${dd(ROMANOS[m[2]!]!)}-${dd(Number(m[1]))}`;
    nota = avisoSiglo(m[3]!);
  }
  // [dd] [de] mes [de] aaaa: "14 de mayo de 1987", "marzo 1948", "3 mar 48"
  else if ((m = /^(?:(\d{1,2}) (?:de )?)?([a-z]+)\.? (?:de |del )?(\d{2}|\d{4})$/.exec(t)) && MESES[m[2]!]) {
    const a = anioCompleto(m[3]!);
    const mes = MESES[m[2]!]!;
    if (a) valor = m[1] ? `${a}-${dd(mes)}-${dd(Number(m[1]))}` : `${a}-${dd(mes)}`;
    nota = avisoSiglo(m[3]!);
  }
  // mes romano-aaaa: V-1987
  else if ((m = /^([ivx]+)[ ./-](\d{4})$/.exec(t)) && ROMANOS[m[1]!]) valor = `${m[2]}-${dd(ROMANOS[m[1]!]!)}`;

  if (!valor || !fechaIso.safeParse(valor).success) return undefined;
  return nota ? { valor, nota } : { valor };
}

const PAISES: Record<string, string> = {
  venezuela: 'VE', mexico: 'MX', colombia: 'CO', ecuador: 'EC', peru: 'PE', bolivia: 'BO', chile: 'CL',
  argentina: 'AR', uruguay: 'UY', paraguay: 'PY', brasil: 'BR', brazil: 'BR', guyana: 'GY', surinam: 'SR',
  panama: 'PA', 'costa rica': 'CR', nicaragua: 'NI', honduras: 'HN', 'el salvador': 'SV', guatemala: 'GT',
  belice: 'BZ', cuba: 'CU', 'republica dominicana': 'DO', 'puerto rico': 'PR', 'trinidad y tobago': 'TT',
  espana: 'ES', 'estados unidos': 'US',
};

/** Código ISO de dos letras a partir del nombre del país ("Venezuela" → "VE"). */
export function sugerirCodigoPais(nombre: string): string | undefined {
  return PAISES[sinAcentos(nombre).replace(/\s+/g, ' ').trim()];
}
