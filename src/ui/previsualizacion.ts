/**
 * Resolución unificada de previsualizaciones de archivos:
 * 1. Prioriza la imagen local guardada en IndexedDB (miniatura u original).
 * 2. Si el registro viene de una muestra sin binario local (GBIF, Wikimedia Commons),
 *    usa la URL remota de la imagen con respaldo automático si falla o no hay red.
 * 3. Para las fichas y piezas de prueba sin binario local, genera una lámina o tarjeta
 *    archival en SVG con los datos reales de la pieza para que siempre haya vista previa.
 */
import { useEffect, useMemo, useState } from 'react';
import { ETIQUETAS_PERFIL, ETIQUETAS_ROL_ARCHIVO, type Archivo, type Registro } from '../schema/index.ts';
import { obtenerMiniatura, obtenerOriginal } from '../db/database.ts';
import { urlImagenMuestraLocal } from './datos-demo.ts';
import { SIGLA_PERFIL, tituloRegistro } from './utilidades.ts';

function escaparXml(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function partirLineas(texto: string, maxCaracteres: number, maxLineas: number): string[] {
  const palabras = texto.trim().split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return [];
  const lineas: string[] = [];
  let actual = '';
  for (const palabra of palabras) {
    const candidata = actual ? `${actual} ${palabra}` : palabra;
    if (candidata.length <= maxCaracteres) {
      actual = candidata;
    } else {
      if (actual) lineas.push(actual);
      actual = palabra.length > maxCaracteres ? `${palabra.slice(0, maxCaracteres - 1)}…` : palabra;
      if (lineas.length === maxLineas - 1) break;
    }
  }
  if (actual && lineas.length < maxLineas) lineas.push(actual);
  if (lineas.length === maxLineas && palabras.join(' ').length > lineas.join(' ').length + 2) {
    const ultima = lineas[maxLineas - 1]!;
    lineas[maxLineas - 1] = ultima.endsWith('…') ? ultima : `${ultima.slice(0, Math.max(1, maxCaracteres - 1))}…`;
  }
  return lineas;
}

/** Extrae una URL de imagen local de muestra o remota si el archivo pertenece a una muestra externa (Commons o GBIF). */
export function urlExternaDeArchivo(archivo: Archivo, ancho = 800): string | undefined {
  const local = urlImagenMuestraLocal(archivo.id);
  if (local) return local;
  if (archivo.nombreCommons) {
    return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(archivo.nombreCommons)}?width=${ancho}`;
  }
  if (archivo.urlCommons) {
    const match = archivo.urlCommons.match(/\/File:(.+)$/i);
    if (match?.[1]) {
      return `https://commons.wikimedia.org/wiki/Special:FilePath/${match[1]}?width=${ancho}`;
    }
  }
  if (archivo.descripcion) {
    const matchUrl = archivo.descripcion.match(/https?:\/\/[^\s)]+/i);
    if (matchUrl?.[0]) {
      return matchUrl[0].replace(/[.,;]+$/, '');
    }
  }
  return undefined;
}

const COLOR_ACENTO_PERFIL: Record<Registro['perfil'], { fondo: string; acento: string; claro: string }> = {
  biologico: { fondo: '#142D35', acento: '#1F6E5C', claro: '#E6F3EE' },
  paleontologico: { fondo: '#242018', acento: '#C4831D', claro: '#FDF3DA' },
  geologico: { fondo: '#132734', acento: '#1A506D', claro: '#E8F1F6' },
  cultural: { fondo: '#2B1B18', acento: '#C4674F', claro: '#FCECE9' },
};

function extraerLineasFicha(registro?: Registro): { etiqueta: string; valor: string }[] {
  if (!registro) return [];
  const filas: { etiqueta: string; valor: string }[] = [];
  if (registro.perfil === 'biologico' || registro.perfil === 'paleontologico') {
    const nombre = registro.dwc.verbatimIdentification ?? registro.dwc.scientificName;
    if (nombre) filas.push({ etiqueta: 'Taxón', valor: nombre });
    const fecha = registro.dwc.verbatimEventDate ?? registro.dwc.eventDate;
    if (fecha) filas.push({ etiqueta: 'Fecha', valor: fecha });
    const lugar =
      registro.dwc.verbatimLocality ??
      [registro.dwc.locality, registro.dwc.stateProvince, registro.dwc.country].filter(Boolean).join(', ');
    if (lugar) filas.push({ etiqueta: 'Localidad', valor: lugar });
    if (registro.dwc.preparations) filas.push({ etiqueta: 'Preparación', valor: registro.dwc.preparations });
  } else if (registro.perfil === 'geologico') {
    if (registro.muestra.nombre) filas.push({ etiqueta: 'Muestra', valor: registro.muestra.nombre });
    if (registro.muestra.formulaQuimica) filas.push({ etiqueta: 'Fórmula', valor: registro.muestra.formulaQuimica });
    const lugar = registro.dwc.verbatimLocality ?? registro.dwc.stateProvince;
    if (lugar) filas.push({ etiqueta: 'Procedencia', valor: lugar });
  } else if (registro.perfil === 'cultural') {
    if (registro.dc.title ?? registro.dc.type) {
      filas.push({ etiqueta: 'Obra', valor: registro.dc.title ?? registro.dc.type ?? '' });
    }
    if (registro.dc.fechaVerbatim ?? registro.dc.created) {
      filas.push({ etiqueta: 'Época', valor: registro.dc.fechaVerbatim ?? registro.dc.created ?? '' });
    }
    if (registro.dc.description) filas.push({ etiqueta: 'Descripción', valor: registro.dc.description });
  }
  if (registro.procedencia?.referenciaFuente) {
    filas.push({ etiqueta: 'Referencia', valor: registro.procedencia.referenciaFuente });
  }
  return filas.slice(0, 4);
}

/** Genera una vista previa SVG archival para archivos de prueba sin binario local. */
export function generarPreviaArchivalSvg(archivo: Archivo, registro?: Registro): string {
  const esDocumento = archivo.rol === 'ficha' || archivo.rol === 'etiqueta' || archivo.rol === 'libro_catalogo';
  const perfil = registro?.perfil ?? 'biologico';
  const paleta = COLOR_ACENTO_PERFIL[perfil];
  const catalogo = registro?.numeroCatalogo ?? 'SIN-CAT';
  const titulo = registro ? tituloRegistro(registro) : archivo.nombreOriginal;
  const institucion = registro?.institucion?.nombre ?? 'Gabinete de pruebas';
  const rolTexto = ETIQUETAS_ROL_ARCHIVO[archivo.rol];

  if (esDocumento) {
    const filas = extraerLineasFicha(registro);
    const transcripcion = registro?.procedencia?.transcripcion;
    const filasSvg = filas
      .map((f, idx) => {
        const y = 178 + idx * 54;
        const valorCorto = f.valor.length > 48 ? `${f.valor.slice(0, 47)}…` : f.valor;
        return `
          <text x="54" y="${y}" font-family="ui-monospace, Menlo, monospace" font-size="13" font-weight="600" fill="#5D6F75" letter-spacing="0.08em">${escaparXml(f.etiqueta.toUpperCase())}</text>
          <text x="54" y="${y + 22}" font-family="system-ui, -apple-system, sans-serif" font-size="19" font-weight="500" fill="#142D35">${escaparXml(valorCorto)}</text>
          <line x1="54" y1="${y + 34}" x2="586" y2="${y + 34}" stroke="#D6CEB8" stroke-width="1" stroke-dasharray="3 3" />
        `;
      })
      .join('');

    const notaTranscripcion = transcripcion
      ? `<text x="54" y="408" font-family="system-ui, -apple-system, sans-serif" font-size="14" font-style="italic" fill="#2C434B">${escaparXml(partirLineas(transcripcion, 64, 1)[0] ?? '')}</text>`
      : '';

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" width="640" height="480">
      <rect width="640" height="480" fill="#E8E1CF"/>
      <rect x="24" y="20" width="592" height="440" rx="10" fill="#FAF7EE" stroke="#C7BEA4" stroke-width="2"/>
      <line x1="24" y1="92" x2="616" y2="92" stroke="${paleta.acento}" stroke-width="2.5"/>
      <line x1="24" y1="98" x2="616" y2="98" stroke="#D6CEB8" stroke-width="1"/>
      <text x="54" y="54" font-family="ui-monospace, Menlo, monospace" font-size="13" font-weight="600" fill="#5D6F75" letter-spacing="0.1em">${escaparXml(institucion.toUpperCase().slice(0, 44))}</text>
      <text x="54" y="79" font-family="system-ui, -apple-system, sans-serif" font-size="22" font-weight="700" fill="#142D35">${escaparXml(catalogo)}</text>
      <rect x="444" y="42" width="142" height="28" rx="14" fill="${paleta.claro}" stroke="${paleta.acento}" stroke-width="1"/>
      <text x="515" y="61" text-anchor="middle" font-family="ui-monospace, Menlo, monospace" font-size="11.5" font-weight="600" fill="${paleta.acento}">${escaparXml(rolTexto.toUpperCase().slice(0, 16))}</text>
      <text x="54" y="132" font-family="system-ui, -apple-system, sans-serif" font-size="20" font-weight="700" fill="#142D35">${escaparXml(titulo.slice(0, 42))}</text>
      ${filasSvg}
      ${notaTranscripcion}
      <text x="54" y="440" font-family="ui-monospace, Menlo, monospace" font-size="11.5" fill="#6A7A80">FICHA DE PRUEBA · ${escaparXml(archivo.nombreOriginal.slice(0, 34))}</text>
    </svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  const lineasTitulo = partirLineas(titulo, 26, 2);
  const subtitulo = registro
    ? `${ETIQUETAS_PERFIL[registro.perfil]}${registro.coleccion?.nombre ? ` · ${registro.coleccion.nombre}` : ''}`
    : rolTexto;
  const subtituloCorto = subtitulo.length > 48 ? `${subtitulo.slice(0, 47)}…` : subtitulo;

  const tituloSvg = lineasTitulo
    .map(
      (linea, idx) =>
        `<text x="48" y="${258 + idx * 38}" font-family="system-ui, -apple-system, sans-serif" font-size="30" font-weight="700" fill="#F7F4EC">${escaparXml(linea)}</text>`,
    )
    .join('');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" width="640" height="480">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${paleta.fondo}"/>
        <stop offset="100%" stop-color="#0E1E24"/>
      </linearGradient>
      <pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse">
        <path d="M 32 0 L 0 0 0 32" fill="none" stroke="rgba(247,244,236,0.06)" stroke-width="1"/>
      </pattern>
    </defs>
    <rect width="640" height="480" fill="url(#bg)"/>
    <rect width="640" height="480" fill="url(#grid)"/>
    <circle cx="545" cy="95" r="140" fill="${paleta.acento}" opacity="0.22"/>
    <rect x="24" y="24" width="592" height="432" rx="14" fill="none" stroke="rgba(247,244,236,0.18)" stroke-width="1.5"/>
    <rect x="48" y="54" width="64" height="30" rx="7" fill="${paleta.acento}"/>
    <text x="80" y="74" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="13" font-weight="700" fill="#FFFFFF" letter-spacing="0.08em">${escaparXml(SIGLA_PERFIL[perfil])}</text>
    <rect x="444" y="54" width="148" height="28" rx="14" fill="rgba(247,244,236,0.12)" stroke="rgba(247,244,236,0.22)"/>
    <text x="518" y="72" text-anchor="middle" font-family="ui-monospace, Menlo, monospace" font-size="11" font-weight="600" fill="#F7F4EC">VISTA DE PRUEBA</text>
    <text x="48" y="210" font-family="ui-monospace, Menlo, monospace" font-size="15" font-weight="600" fill="#C8D6DA" letter-spacing="0.08em">${escaparXml(catalogo)}</text>
    ${tituloSvg}
    <text x="48" y="${lineasTitulo.length > 1 ? 334 : 300}" font-family="system-ui, -apple-system, sans-serif" font-size="16" fill="#C8D6DA">${escaparXml(subtituloCorto)}</text>
    <line x1="48" y1="398" x2="592" y2="398" stroke="rgba(247,244,236,0.16)" stroke-width="1"/>
    <text x="48" y="426" font-family="ui-monospace, Menlo, monospace" font-size="12" fill="rgba(247,244,236,0.72)">${escaparXml(rolTexto.toUpperCase())} · ${escaparXml(archivo.nombreOriginal.slice(0, 36))}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export interface EstadoPreviaArchivo {
  url: string | undefined;
  cargando: boolean;
  esSimulada: boolean;
  marcarError: () => void;
}

/**
 * Hook reactivo para cargar la previsualización de un archivo:
 * IndexedDB -> URL externa (Commons/GBIF) -> Lámina archival SVG de respaldo.
 */
export function usePreviaArchivo(
  archivo?: Archivo,
  registro?: Registro,
  opciones?: { altaResolucion?: boolean },
): EstadoPreviaArchivo {
  const altaResolucion = opciones?.altaResolucion ?? false;
  const [urlLocal, setUrlLocal] = useState<string>();
  const [localResuelta, setLocalResuelta] = useState(!archivo);
  const [falloExterna, setFalloExterna] = useState(false);

  useEffect(() => {
    setFalloExterna(false);
    if (!archivo) {
      setUrlLocal(undefined);
      setLocalResuelta(true);
      return;
    }
    let vigente = true;
    let creada: string | undefined;
    setLocalResuelta(false);
    const cargar = altaResolucion ? obtenerOriginal : obtenerMiniatura;
    void cargar(archivo.id)
      .then((blob) => {
        if (!vigente) return;
        if (blob) {
          creada = URL.createObjectURL(blob);
          setUrlLocal(creada);
        } else {
          setUrlLocal(undefined);
        }
        setLocalResuelta(true);
      })
      .catch(() => {
        if (!vigente) return;
        setUrlLocal(undefined);
        setLocalResuelta(true);
      });
    return () => {
      vigente = false;
      if (creada) URL.revokeObjectURL(creada);
    };
  }, [archivo?.id, altaResolucion]);

  const urlExterna = useMemo(
    () => (archivo ? urlExternaDeArchivo(archivo, altaResolucion ? 1200 : 640) : undefined),
    [archivo, altaResolucion],
  );

  const urlSvg = useMemo(
    () => (archivo ? generarPreviaArchivalSvg(archivo, registro) : undefined),
    [archivo, registro],
  );

  if (!archivo) {
    return { url: undefined, cargando: false, esSimulada: false, marcarError: () => {} };
  }

  if (urlLocal) {
    return { url: urlLocal, cargando: false, esSimulada: false, marcarError: () => {} };
  }

  if (!localResuelta) {
    return { url: undefined, cargando: true, esSimulada: false, marcarError: () => {} };
  }

  if (urlExterna && !falloExterna) {
    return {
      url: urlExterna,
      cargando: false,
      esSimulada: false,
      marcarError: () => setFalloExterna(true),
    };
  }

  return {
    url: urlSvg,
    cargando: false,
    esSimulada: true,
    marcarError: () => {},
  };
}
