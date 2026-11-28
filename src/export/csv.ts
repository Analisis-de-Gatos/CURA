/**
 * Escritura de CSV según RFC 4180: separador coma, comillas dobles cuando hace
 * falta y comillas internas duplicadas. Sin dependencias.
 */
export type FilaCsv = Record<string, string | number | undefined | null>;

function celda(v: string | number | undefined | null): string {
  if (v === undefined || v === null) return '';
  const s = String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Genera un CSV con las columnas en el orden dado. */
export function aCsv(columnas: readonly string[], filas: readonly FilaCsv[]): string {
  const lineas = [columnas.map(celda).join(',')];
  for (const f of filas) lineas.push(columnas.map((c) => celda(f[c])).join(','));
  return lineas.join('\r\n') + '\r\n';
}

/** Columnas de `orden` que tienen al menos un valor en las filas (evita columnas vacías). */
export function columnasUsadas(orden: readonly string[], filas: readonly FilaCsv[]): string[] {
  return orden.filter((c) => filas.some((f) => f[c] !== undefined && f[c] !== null && f[c] !== ''));
}
