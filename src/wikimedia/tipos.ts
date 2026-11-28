/**
 * Contratos y configuración de entornos para la publicación directa
 * en Wikimedia Commons y Wikidata (simulación, pruebas y producción).
 */

export type EntornoWikimedia = 'simulacion' | 'pruebas' | 'produccion';

/**
 * Tope estricto (< 50 subidas por lote) y pausa entre escrituras reales
 * para cumplir la política de bots y uso responsable de Wikimedia con cuentas humanas.
 */
export const LIMITE_SUBIDAS_POR_LOTE = 49;
export const PAUSA_PRODUCCION_MS = 3000;
export const PAUSA_PRUEBAS_MS = 1000;

export interface ConfigEntornoWikimedia {
  id: EntornoWikimedia;
  nombre: string;
  etiquetaCorta: string;
  descripcion: string;
  requiereAuth: boolean;
  esPublicoPermanente: boolean;
  commonsHost: string;
  commonsApiUrl: string;
  commonsWikiUrl: string;
  wikidataHost: string;
  wikidataApiUrl: string;
  wikidataWikiUrl: string;
  oauthAuthorizeUrl: string;
  revocarAccesoUrl: string;
}

export const ENTORNOS_WIKIMEDIA: Record<EntornoWikimedia, ConfigEntornoWikimedia> = {
  simulacion: {
    id: 'simulacion',
    nombre: 'Simulación en este equipo (sin subir nada)',
    etiquetaCorta: 'Simulación',
    descripcion: 'Prueba todo el proceso aquí mismo sin internet ni cuenta. No cambia nada en Wikimedia ni en tus piezas.',
    requiereAuth: false,
    esPublicoPermanente: false,
    commonsHost: 'simulacion.local',
    commonsApiUrl: '',
    commonsWikiUrl: 'https://commons.wikimedia.org/wiki/',
    wikidataHost: 'simulacion.local',
    wikidataApiUrl: '',
    wikidataWikiUrl: 'https://www.wikidata.org/wiki/',
    oauthAuthorizeUrl: '',
    revocarAccesoUrl: 'https://meta.wikimedia.org/wiki/Special:OAuthManageMyGrants',
  },
  pruebas: {
    id: 'pruebas',
    nombre: 'Sitio oficial de pruebas de Wikimedia',
    etiquetaCorta: 'Pruebas',
    descripcion: 'Sube al espacio de ensayo oficial de Wikimedia para verificar cómo quedará antes de publicar de verdad.',
    requiereAuth: true,
    esPublicoPermanente: false,
    commonsHost: 'test.wikipedia.org',
    commonsApiUrl: 'https://test.wikipedia.org/w/api.php',
    commonsWikiUrl: 'https://test.wikipedia.org/wiki/',
    wikidataHost: 'test.wikidata.org',
    wikidataApiUrl: 'https://test.wikidata.org/w/api.php',
    wikidataWikiUrl: 'https://test.wikidata.org/wiki/',
    oauthAuthorizeUrl: 'https://meta.wikimedia.org/w/rest.php/oauth2/authorize',
    revocarAccesoUrl: 'https://meta.wikimedia.org/wiki/Special:OAuthManageMyGrants',
  },
  produccion: {
    id: 'produccion',
    nombre: 'Publicación real (Wikimedia Commons y Wikidata)',
    etiquetaCorta: 'Público',
    descripcion: 'Publicación real y permanente en Wikimedia Commons y Wikidata con las licencias que confirmaste.',
    requiereAuth: true,
    esPublicoPermanente: true,
    commonsHost: 'commons.wikimedia.org',
    commonsApiUrl: 'https://commons.wikimedia.org/w/api.php',
    commonsWikiUrl: 'https://commons.wikimedia.org/wiki/',
    wikidataHost: 'www.wikidata.org',
    wikidataApiUrl: 'https://www.wikidata.org/w/api.php',
    wikidataWikiUrl: 'https://www.wikidata.org/wiki/',
    oauthAuthorizeUrl: 'https://meta.wikimedia.org/w/rest.php/oauth2/authorize',
    revocarAccesoUrl: 'https://meta.wikimedia.org/wiki/Special:OAuthManageMyGrants',
  },
};

export const COMPROMISOS_SEGURIDAD = [
  {
    titulo: 'Sin contraseñas',
    detalle: 'Inicias sesión directamente en la página oficial de Wikimedia. Esta herramienta nunca ve tu contraseña.',
  },
  {
    titulo: 'Solo los permisos necesarios',
    detalle: 'Únicamente pedimos permiso para subir fotos a Commons y registrar fichas en Wikidata. Nunca para borrar.',
  },
  {
    titulo: 'Sesión temporal',
    detalle: 'Tu sesión se cierra automáticamente cuando cierras esta pestaña y nunca se guarda en copias de respaldo.',
  },
  {
    titulo: 'Revocable cuando quieras',
    detalle: 'Puedes cerrar sesión aquí o retirar el permiso en cualquier momento desde tu cuenta de Wikimedia.',
  },
] as const;

/** Sesión OAuth 2.0 efímera (vive exclusivamente en sessionStorage). */
export interface SesionWikimedia {
  usuario: string;
  accessToken: string;
  expiraEn?: string;
  entorno: Exclude<EntornoWikimedia, 'simulacion'>;
  proxyUrl: string;
  conectadoEn: string;
}

export type EstadoArchivoPublicacion =
  | 'pendiente'
  | 'subiendo'
  | 'subido'
  | 'duplicado_reutilizado'
  | 'excluido'
  | 'error';

export interface ArchivoPublicacion {
  archivoId: string;
  rol: string;
  nombreOriginal: string;
  nombreCommonsSugerido: string;
  licenciaNombre?: string;
  estado: EstadoArchivoPublicacion;
  motivoExclusion?: string;
  nombreCommonsFinal?: string;
  urlCommons?: string;
  error?: string;
}

export type EstadoPasoWikidata =
  | 'pendiente'
  | 'omitido'
  | 'subiendo'
  | 'creado'
  | 'actualizado'
  | 'requiere_captcha'
  | 'error';

export interface EstadoWikidataPublicacion {
  estado: EstadoPasoWikidata;
  qid?: string;
  url?: string;
  /** Enlace prellenado a Special:NewItem cuando test.wikidata.org exige captcha humano. */
  urlManual?: string;
  advertencias: string[];
  error?: string;
}

export type EstadoTrabajoPublicacion = 'en_cola' | 'publicando' | 'completado' | 'error';

/** Trabajo persistido en IndexedDB (Outbox reanudable sin credenciales). */
export interface TrabajoPublicacion {
  id: string;
  registroId: string;
  numeroCatalogo?: string;
  titulo: string;
  entorno: EntornoWikimedia;
  incluirWikidata: boolean;
  estado: EstadoTrabajoPublicacion;
  archivos: ArchivoPublicacion[];
  wikidata: EstadoWikidataPublicacion;
  ultimoError?: string;
  creadoEn: string;
  actualizadoEn: string;
  completadoEn?: string;
}

export interface ResultadoSubidaCommons {
  estado: 'subido' | 'duplicado_reutilizado';
  nombreCommons: string;
  urlCommons: string;
}

export interface ResultadoPublicacionWikidata {
  estado: 'creado' | 'actualizado';
  qid: string;
  url: string;
}

export interface EntradaSubidaCommons {
  nombreArchivo: string;
  wikitexto: string;
  resumen: string;
  blob: Blob;
  mime: string;
  entorno: EntornoWikimedia;
}

export interface EntradaPublicacionWikidata {
  qidExistente?: string;
  numeroCatalogo?: string;
  coleccionQid?: string;
  etiquetas: Record<string, string>;
  descripciones: Record<string, string>;
  declaraciones: import('../schema/index.ts').Declaracion[];
  resumen: string;
  entorno: EntornoWikimedia;
}

/** Estrategia común para el simulador local y el cliente real de Wikimedia. */
export interface ClientePublicacionWikimedia {
  readonly usuario: string;
  subirArchivoCommons(entrada: EntradaSubidaCommons): Promise<ResultadoSubidaCommons>;
  publicarElementoWikidata(entrada: EntradaPublicacionWikidata): Promise<ResultadoPublicacionWikidata>;
}
