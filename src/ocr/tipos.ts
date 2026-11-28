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

export interface OpcionesExtractor {
  /** UUID del archivo de la ficha en `registro.archivos[]`, para trazabilidad en `procedencia.porCampo`. */
  archivoFuenteId?: string;
  /** Confianza global 0..100 del motor OCR (modula la confianza final por campo). */
  confianzaOcr?: number;
  /** País por defecto si se detecta un estado venezolano (por defecto Venezuela / VE). */
  paisPorDefecto?: { nombre: string; codigo: string };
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
