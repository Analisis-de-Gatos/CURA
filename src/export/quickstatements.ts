/**
 * Convierte el elemento de Wikidata (mapeos/wikidata.ts) en comandos QuickStatements.
 * Sintaxis verificada en https://www.wikidata.org/wiki/Help:QuickStatements (nov. 2026):
 *  - columnas separadas por TAB; CREATE + LAST para elementos nuevos;
 *  - Les / Des para etiqueta y descripción en español;
 *  - textos entre comillas; monolingüe es:"texto";
 *  - fechas +AAAA-MM-DDT00:00:00Z/precisión (9 año, 10 mes, 11 día);
 *  - cantidades 32U174728 (unidad sin la Q); coordenadas @lat/lon;
 *  - calificadores en la misma línea.
 * QuickStatements exige una cuenta "autoconfirmada" en Wikidata.
 */
import type { Declaracion, ElementoWikidata, ValorWikidata } from '../schema/mapeos/wikidata.ts';

const PRECISION = { anio: 9, mes: 10, dia: 11 } as const;

/** Las comillas dobles rompen la sintaxis: se cambian por comillas tipográficas. */
const comillas = (s: string) => `"${s.replace(/"/g, '”').replace(/[\t\r\n]+/g, ' ')}"`;

function fecha(valor: string, precision: keyof typeof PRECISION): string {
  const [a, m, d] = valor.split('-');
  const anio = (a ?? '').padStart(4, '0');
  // Formas verificadas en la ayuda: año → 00-00; mes → día 01; día → completo.
  const mes = precision === 'anio' ? '00' : (m ?? '01');
  const dia = precision === 'anio' ? '00' : precision === 'mes' ? '01' : (d ?? '01');
  return `+${anio}-${mes}-${dia}T00:00:00Z/${PRECISION[precision]}`;
}

/** Valor en sintaxis QuickStatements, o null si no se puede expresar (pendiente). */
export function valorQS(v: ValorWikidata): string | null {
  switch (v.tipo) {
    case 'item':
      return v.qid;
    case 'texto':
      return comillas(v.valor);
    case 'monolingue':
      return `${v.idioma}:${comillas(v.texto)}`;
    case 'fecha':
      return fecha(v.valor, v.precision);
    case 'cantidad':
      return `${v.cantidad}U${v.unidadQid.replace(/^Q/, '')}`;
    case 'commons':
      return comillas(v.archivo.replace(/^File:/i, ''));
    case 'coordenadas':
      return `@${v.latitud}/${v.longitud}`;
    case 'pendiente':
      return null;
  }
}

export interface ResultadoQS {
  texto: string;
  /** Declaraciones o calificadores que no se pudieron escribir (valores pendientes). */
  omitidas: { propiedad: string; motivo: string }[];
}

/**
 * Comandos para un elemento. Si la pieza ya tiene QID, se añaden declaraciones
 * a ese elemento en lugar de crear uno nuevo (evita duplicados).
 */
export function aQuickStatements(el: ElementoWikidata, qidExistente?: string): ResultadoQS {
  const sujeto = qidExistente ?? 'LAST';
  const lineas: string[] = qidExistente ? [] : ['CREATE'];
  const omitidas: ResultadoQS['omitidas'] = [];

  for (const [idioma, texto] of Object.entries(el.etiquetas)) lineas.push([sujeto, `L${idioma}`, comillas(texto)].join('\t'));
  for (const [idioma, texto] of Object.entries(el.descripciones)) lineas.push([sujeto, `D${idioma}`, comillas(texto)].join('\t'));

  const escribir = (d: Declaracion) => {
    const valor = valorQS(d.valor);
    if (valor === null) {
      omitidas.push({ propiedad: d.propiedad, motivo: d.valor.tipo === 'pendiente' ? d.valor.descripcion : 'valor no válido' });
      return;
    }
    const partes = [sujeto, d.propiedad, valor];
    for (const c of d.calificadores ?? []) {
      const vc = valorQS(c.valor);
      if (vc === null) {
        omitidas.push({
          propiedad: `${d.propiedad} › ${c.propiedad}`,
          motivo: c.valor.tipo === 'pendiente' ? c.valor.descripcion : 'valor no válido',
        });
        continue;
      }
      partes.push(c.propiedad, vc);
    }
    lineas.push(partes.join('\t'));
  };
  el.declaraciones.forEach(escribir);
  return { texto: lineas.join('\n'), omitidas };
}
