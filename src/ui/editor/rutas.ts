/**
 * Lectura y escritura inmutable de valores anidados por ruta (["dwc", "eventDate"]).
 * Sin dependencias del navegador: se prueba en Node.
 */
export type RutaCampo = readonly (string | number)[];

export function leer(obj: unknown, ruta: RutaCampo): unknown {
  let actual: unknown = obj;
  for (const clave of ruta) {
    if (actual === null || typeof actual !== 'object') return undefined;
    actual = (actual as Record<string | number, unknown>)[clave];
  }
  return actual;
}

const vacio = (v: unknown) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '');

/**
 * Devuelve una copia con el valor cambiado. Un valor vacío elimina la clave,
 * para que el esquema lo trate como "sin dato" y no como texto vacío.
 * `semillas` permite crear objetos intermedios con valores obligatorios
 * (p. ej. procedencia con su fuente por defecto).
 */
export function conValor<T>(obj: T, ruta: RutaCampo, valor: unknown, semillas: Record<string, unknown> = {}): T {
  if (ruta.length === 0) return valor as T;
  const [clave, ...resto] = ruta;
  const base: Record<string | number, unknown> | unknown[] = Array.isArray(obj)
    ? [...obj]
    : { ...((obj ?? {}) as Record<string, unknown>) };
  const b = base as Record<string | number, unknown>;
  if (resto.length === 0) {
    if (vacio(valor) && !Array.isArray(base)) delete b[clave!];
    else b[clave!] = valor;
    return base as T;
  }
  const hijo = b[clave!] ?? (typeof clave === 'string' && clave in semillas ? structuredClone(semillas[clave]) : typeof resto[0] === 'number' ? [] : {});
  b[clave!] = conValor(hijo, resto, valor);
  return base as T;
}

/** Objetos que se crean con valores obligatorios la primera vez que se edita algo dentro. */
export const SEMILLAS: Record<string, unknown> = {
  procedencia: { fuente: 'ficha_papel', metodo: 'transcripcion_manual', archivoFuenteIds: [], porCampo: {} },
  ingreso: { forma: 'desconocida' },
};

/** Copia sin el valor de esa ruta. Si la ruta cae dentro de una lista, quita ese elemento entero. */
export function quitarRuta<T>(obj: T, ruta: RutaCampo): T {
  const corte = ruta.findIndex((c) => typeof c === 'number');
  const efectiva = corte >= 0 ? ruta.slice(0, corte + 1) : ruta;
  const quitar = (o: unknown, r: RutaCampo): unknown => {
    if (r.length === 0 || o === null || typeof o !== 'object') return o;
    const [clave, ...resto] = r;
    if (Array.isArray(o)) {
      if (resto.length === 0) return o.filter((_, i) => i !== clave);
      return o.map((x, i) => (i === clave ? quitar(x, resto) : x));
    }
    const copia = { ...(o as Record<string, unknown>) };
    if (resto.length === 0) delete copia[clave as string];
    else copia[clave as string] = quitar(copia[clave as string], resto);
    return copia;
  };
  return quitar(obj, efectiva) as T;
}

/**
 * Versión guardable de un borrador con errores: quita los campos inválidos (y los
 * elementos de lista inválidos) para guardar todo lo demás. Así un campo mal escrito
 * nunca hace perder el resto del trabajo.
 */
export function sinCamposInvalidos<T>(registro: T, validar: (r: T) => { ok: boolean; rutasConError: string[] }): T | undefined {
  let r = registro;
  for (let intento = 0; intento < 5; intento++) {
    const v = validar(r);
    if (v.ok) return r;
    for (const ruta of [...v.rutasConError].sort((a, b) => b.localeCompare(a))) {
      // Las rutas vienen como "dc.extent.0.valor": los números son posiciones de lista.
      r = quitarRuta(r, ruta.split('.').map((c) => (/^\d+$/.test(c) ? Number(c) : c)));
    }
  }
  return validar(r).ok ? r : undefined;
}
