/**
 * Contratos públicos del módulo aislado de lectura de fichas (`src/ocr/`).
 * Solo importa tipos desde `../schema/index.ts` para no modificar ni acoplar
 * el esquema, la base offline ni el exportador.
 */
import type {
  Perfil,
  ProcedenciaCampo,
  RegistroBiologico,
  RegistroCultural,
  RegistroGeologico,
  RegistroPaleontologico,
} from '../schema/index.ts';

/** Punto en coordenadas de píxel (o normalizadas si se indica explícitamente). */
export interface Punto2D {
  x: number;
  y: number;
}

/**
 * Cuatro esquinas de un cuadrilátero en orden horario:
 * [0] superior-izquierda, [1] superior-derecha,
 * [2] inferior-derecha, [3] inferior-izquierda.
 */
export type CuatroEsquinas = readonly [Punto2D, Punto2D, Punto2D, Punto2D];

/** Matriz proyectiva 3×3 serializada por filas (9 valores). */
export type Matriz3x3 = readonly [
  number, number, number,
  number, number, number,
  number, number, number,
];

export interface OpcionesPerspectiva {
  /** Lado mayor máximo en píxeles de la ficha rectificada (por defecto 1400 px). */
  maxLado?: number;
  /** Límite de entrada para reducir fotos enormes antes de operar en RAM (por defecto 2000 px). */
  maxLadoEntrada?: number;
  /** Convierte a escala de grises para mejorar contraste de tinta sobre papel (por defecto true). */
  escalaGrises?: boolean;
  /** Estira contraste por percentiles para compensar papel amarillento o sombras (por defecto true). */
  mejorarContraste?: boolean;
  /** Formato de salida del Blob rectificado (por defecto 'image/jpeg'). */
  mime?: 'image/jpeg' | 'image/png' | 'image/webp';
  /** Calidad 0..1 para JPEG/WebP (por defecto 0.9). */
  calidad?: number;
}

export interface ResultadoPerspectiva {
  blob: Blob;
  ancho: number;
  alto: number;
}

export interface PalabraOcr {
  texto: string;
  /** Confianza 0..100 reportada por el motor OCR. */
  confianza: number;
}

export interface SalidaMotorOcr {
  texto: string;
  /** Confianza media 0..100 reportada por el motor OCR. */
  confianza: number;
  palabras?: readonly PalabraOcr[];
}

export interface OpcionesMotorOcr {
  idioma?: string;
  enProgreso?: (porcentaje: number, estado: string) => void;
  signal?: AbortSignal;
}

/** Interfaz enchufable para motores OCR (Tesseract offline hoy, otros en el futuro). */
export interface MotorOcr {
  readonly nombre: string;
  leer(imagen: Blob, opciones?: OpcionesMotorOcr): Promise<SalidaMotorOcr>;
  liberar?(): Promise<void>;
}

/** Campo destino al que un prefijo personalizado del museo puede asignar texto. */
export type DestinoPrefijoOcr =
  | 'numeroCatalogo'
  | 'localidad'
  | 'colector'
  | 'determinador'
  | 'fecha'
  | 'especie'
  | 'familia'
  | 'nombreComun'
  | 'habitat'
  | 'observaciones'
  | 'titulo'
  | 'autor'
  | 'tecnica';

/** Mapeo personalizado de prefijo/etiqueta de ficha → campo destino. */
export interface ReglaPrefijoOcr {
  /** Texto del prefijo tal como aparece en la ficha (ej. "MCN-", "Cat. Int.", "Sitio"). */
  prefijo: string;
  /** Campo al que se asignará el valor extraído. */
  destino: DestinoPrefijoOcr;
  /** Si true (útil para prefijos de código de catálogo como "MCN-"), conserva el prefijo en el valor final. */
  conservarPrefijo?: boolean;
}

/** Equivalencia local de localidad o abreviatura → estado/provincia (y país opcional). */
export interface ReglaLocalidadOcr {
  /** Término o abreviatura tal como aparece en la ficha (ej. "Acapulco", "Pto. Ayacucho"). */
  termino: string;
  /** Estado o provincia destino (ej. "Guerrero", "Amazonas"). */
  estado: string;
  /** Código de país ISO-2 opcional (ej. "MX", "VE"). */
  codigoPais?: string;
  /** Nombre de país opcional (ej. "México", "Venezuela"). */
  pais?: string;
}

/** Convenciones locales del museo guardadas únicamente en este dispositivo. */
export interface ReglasLocalesOcr {
  /** Prefijos propios de catálogo o etiquetas de campo. */
  prefijos: ReglaPrefijoOcr[];
  /** Equivalencias de localidades/abreviaturas → estado/país. */
  localidades: ReglaLocalidadOcr[];
  /** Membretes institucionales propios del museo a ignorar en las primeras líneas. */
  membretesIgnorados: string[];
}

export interface OpcionesExtractor {
  /** UUID del archivo de la ficha en `registro.archivos[]`, para trazabilidad en `procedencia.porCampo`. */
  archivoFuenteId?: string;
  /** Confianza global 0..100 del motor OCR (modula la confianza final por campo). */
  confianzaOcr?: number;
  /** País por defecto si se detecta un estado venezolano (por defecto Venezuela / VE). */
  paisPorDefecto?: { nombre: string; codigo: string };
  /** Convenciones locales del museo (prefijos, localidades/abreviaturas y membretes). */
  reglasLocales?: ReglasLocalesOcr;
}

export type DwcSugerido = Partial<
  Omit<RegistroBiologico['dwc'], 'basisOfRecord'> &
    Omit<RegistroPaleontologico['dwc'], 'basisOfRecord'> &
    Omit<RegistroGeologico['dwc'], 'basisOfRecord'>
> & {
  basisOfRecord?: RegistroBiologico['dwc']['basisOfRecord'];
};

export interface CamposSugeridos {
  numeroCatalogo?: string;
  dwc?: DwcSugerido;
  dc?: Partial<RegistroCultural['dc']>;
  muestra?: Partial<RegistroGeologico['muestra']>;
}

export interface ResultadoLecturaFicha {
  perfil: Perfil;
  camposSugeridos: CamposSugeridos;
  /** Mapa listo para mezclar en `registro.procedencia.porCampo` (con `metodo: 'ocr'`). */
  procedenciaPorCampo: Record<string, ProcedenciaCampo>;
  textoCompleto: string;
  /** Líneas no clasificadas automáticamente, para asignar con un clic en la interfaz. */
  lineasSinAsignar: string[];
  imagenRectificada?: Blob;
  confianzaGlobal: number;
  advertencias: string[];
}
