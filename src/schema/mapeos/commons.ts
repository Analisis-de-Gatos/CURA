/**
 * Mapeo registro + archivo → página de descripción en Wikimedia Commons.
 * - Piezas naturales: {{Information}} (+ {{Object location}} si no es sensible).
 * - Objetos culturales: {{Artwork}}.
 * Parámetros verificados en las páginas de las plantillas (nov. 2026).
 */
import { ETIQUETAS_ROL_ARCHIVO } from '../comun/vocabularios.ts';
import { LICENCIAS } from '../derechos/licencias.ts';
import { evaluarDerechos } from '../derechos/motor.ts';
import type { Archivo } from '../nucleo/archivo.ts';
import type { Registro } from '../perfiles/registro-perfiles.ts';
import { nombreCanonico } from '../enlazado/diccionario.ts';

export interface PaginaCommons {
  nombreArchivo: string;
  plantilla: 'Information' | 'Artwork';
  parametros: Record<string, string>;
  /** Plantillas de licencia (sin llaves). */
  licencias: string[];
  categorias: string[];
  wikitexto: string;
  advertencias: string[];
}

const EXTENSION: Record<Archivo['mime'], string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/tiff': 'tif',
  'application/pdf': 'pdf',
};

/** Caracteres no permitidos en títulos de Commons. */
const limpiar = (s: string) => s.replace(/[#<>[\]|{}:/\\]+/g, '-').replace(/\s+/g, ' ').trim();

function tituloPieza(r: Registro): string {
  switch (r.perfil) {
    case 'biologico':
    case 'paleontologico':
      return r.dwc.scientificName ? nombreCanonico(r.dwc.scientificName) : 'Espécimen';
    case 'geologico':
      return r.muestra.nombre ?? 'Muestra geológica';
    case 'cultural':
      return r.dc.title ?? r.dc.type ?? 'Objeto';
  }
}

/** "Didelphis marsupialis - MCNE MAM-0104 - Foto de la pieza 1.jpg" */
export function sugerirNombreCommons(r: Registro, a: Archivo): string {
  const delMismoRol = r.archivos.filter((x) => x.rol === a.rol);
  const n = delMismoRol.findIndex((x) => x.id === a.id) + 1;
  const ref = [r.institucion?.codigo, r.numeroCatalogo].filter(Boolean).join(' ');
  const partes = [tituloPieza(r), ref, `${ETIQUETAS_ROL_ARCHIVO[a.rol]}${delMismoRol.length > 1 ? ` ${n}` : ''}`];
  return `${limpiar(partes.filter(Boolean).join(' - '))}.${EXTENSION[a.mime]}`;
}

function descripcionPieza(r: Registro, a: Archivo): string {
  const partes: string[] = [];
  if (a.descripcion) partes.push(a.descripcion);
  const inst = r.institucion?.nombre;
  const ref = [r.institucion?.codigo, r.numeroCatalogo].filter(Boolean).join(' ');
  switch (r.perfil) {
    case 'biologico':
    case 'paleontologico': {
      const d = r.dwc;
      partes.push(
        `${ETIQUETAS_ROL_ARCHIVO[a.rol]}: ${r.perfil === 'paleontologico' ? 'fósil de ' : 'espécimen de '}''${d.scientificName ?? '?'}''` +
          (d.vernacularName ? ` (${d.vernacularName})` : '') + '.',
      );
      if (!r.sensibilidad.especieAmenazada && (d.locality ?? d.verbatimLocality)) {
        partes.push(`Localidad: ${d.locality ?? d.verbatimLocality}${d.country ? `, ${d.country}` : ''}.`);
      }
      if (d.eventDate ?? d.verbatimEventDate) partes.push(`Colecta: ${d.eventDate ?? d.verbatimEventDate}.`);
      if (d.recordedBy.length) partes.push(`Leg. ${d.recordedBy.map((p) => p.nombre).join(', ')}.`);
      break;
    }
    case 'geologico':
      partes.push(`${ETIQUETAS_ROL_ARCHIVO[a.rol]}: ${r.muestra.nombre ?? 'muestra'}${r.muestra.variedad ? ` (${r.muestra.variedad})` : ''}.`);
      break;
    case 'cultural':
      break;
  }
  if (inst) partes.push(`${inst}${ref ? `, ${ref}` : ''}.`);
  return partes.join(' ');
}

export function aPaginaCommons(r: Registro, a: Archivo): PaginaCommons {
  const advertencias: string[] = [];
  const nombreArchivo = a.nombreCommons ?? sugerirNombreCommons(r, a);
  const autor = a.derechos?.autorToma?.nombre ?? a.licencia?.titularDerechos ?? 'Desconocido';
  const fuente = [r.institucion?.nombre, r.coleccion?.nombre].filter(Boolean).join(' — ') || 'Colección del museo';

  // Licencias: se recalculan con el motor para que coincidan con la evaluación vigente.
  const licencias: string[] = [];
  if (!a.licencia || !a.derechos) {
    advertencias.push('El archivo no tiene licencia confirmada: no se puede subir a Commons.');
  } else if (!LICENCIAS[a.licencia.id].aptoPara.commons) {
    advertencias.push(`La licencia ${LICENCIAS[a.licencia.id].nombre} no es aceptada por Commons.`);
  } else {
    const evaluacion = evaluarDerechos({ ...a.derechos, licenciaPreferida: a.licencia.id }, { sensibilidad: r.sensibilidad });
    licencias.push(...evaluacion.plantillasCommons);
    advertencias.push(...evaluacion.alertas);
  }

  let plantilla: PaginaCommons['plantilla'];
  const parametros: Record<string, string> = {};
  const desc = `{{es|1=${descripcionPieza(r, a)}}}`;

  if (r.perfil === 'cultural') {
    plantilla = 'Artwork';
    const o = r.dc;
    Object.assign(parametros, {
      artist: o.creator.map((c) => c.nombre).join('; '),
      title: o.title ? `{{es|1=${o.title}}}` : '',
      'object type': o.type ?? '',
      description: o.description ? `{{es|1=${o.description}}}` : desc,
      date: o.fechaVerbatim ?? o.created ?? '',
      medium: [...o.medium.map((m) => m.nombre), ...o.tecnicas].join(', '),
      dimensions: o.extent.map((d) => `${d.tipo}: ${d.valor} ${d.unidad}`).join('; '),
      institution: r.institucion?.nombre ?? '',
      'accession number': r.numeroCatalogo ?? '',
      'place of creation': o.spatial?.nombre ?? '',
      inscriptions: o.inscripciones.map((i) => i.texto).join('; '),
      'object history': r.ingreso ? `Ingreso: ${r.ingreso.forma}${r.ingreso.fecha ? ` (${r.ingreso.fecha})` : ''}` : '',
      source: fuente,
      photographer: autor,
      wikidata: r.enlaces.wikidataQid ?? '',
    });
  } else {
    plantilla = 'Information';
    Object.assign(parametros, {
      description: desc,
      date: a.fechaCaptura ?? '',
      source: fuente,
      author: autor,
      permission: a.licencia?.atribucion ?? '',
      'other versions': '',
    });
  }
  for (const k of Object.keys(parametros)) if (!parametros[k]) delete parametros[k];

  const categorias = r.enlaces.commonsCategoria ? [r.enlaces.commonsCategoria] : [];
  if (!categorias.length) advertencias.push('Añada al menos una categoría de Commons al registro.');

  const lineas = ['== {{int:filedesc}} ==', `{{${plantilla}`];
  for (const [k, v] of Object.entries(parametros)) lineas.push(` |${k}=${v}`);
  lineas.push('}}');
  if (r.perfil !== 'cultural' && !r.sensibilidad.especieAmenazada) {
    const d = r.dwc;
    if (d.decimalLatitude !== undefined && d.decimalLongitude !== undefined) {
      lineas.push(`{{Object location|${d.decimalLatitude}|${d.decimalLongitude}}}`);
    }
  }
  lineas.push('', '== {{int:license-header}} ==', ...licencias.map((l) => `{{${l}}}`), '');
  lineas.push(...categorias.map((c) => `[[Category:${c}]]`));

  return { nombreArchivo, plantilla, parametros, licencias, categorias, wikitexto: lineas.join('\n'), advertencias };
}
