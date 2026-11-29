/**
 * Corrección de perspectiva (homografía proyectiva 3×3) y mejora de contraste
 * en TypeScript puro, sin OpenCV ni librerías externas (~2 KB).
 *
 * Pensado para teléfonos de gama baja:
 *  - Acota el tamaño de trabajo en RAM antes de procesar.
 *  - Usa remuestreo bilineal inverso (sin huecos en la imagen resultante).
 *  - Libera explícitamente los `<canvas>` e `ImageBitmap` al terminar.
 */
import type {
  CuatroEsquinas,
  Matriz3x3,
  OpcionesPerspectiva,
  Punto2D,
  ResultadoPerspectiva,
} from './tipos.ts';

const MAX_LADO_DEFECTO = 1400;
const MAX_LADO_ENTRADA_DEFECTO = 2000;

function distancia(a: Punto2D, b: Punto2D): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/**
 * Ordena 4 puntos en orden horario: [sup-izq, sup-der, inf-der, inf-izq].
 * Evita inversiones si el usuario arrastró las esquinas en distinto orden.
 */
export function ordenarEsquinas(puntos: CuatroEsquinas): CuatroEsquinas {
  const lista = [...puntos];
  const cx = lista.reduce((acc, p) => acc + p.x, 0) / 4;
  const cy = lista.reduce((acc, p) => acc + p.y, 0) / 4;

  // Orden angular horario en coordenadas de pantalla (eje Y hacia abajo)
  lista.sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));

  // Rotar para que el índice 0 sea el punto más cercano a arriba-izquierda (menor x + y)
  let idxInicio = 0;
  let menorSuma = Number.POSITIVE_INFINITY;
  for (let i = 0; i < 4; i++) {
    const p = lista[i]!;
    const suma = p.x + p.y;
    if (suma < menorSuma) {
      menorSuma = suma;
      idxInicio = i;
    }
  }

  return [
    lista[idxInicio % 4]!,
    lista[(idxInicio + 1) % 4]!,
    lista[(idxInicio + 2) % 4]!,
    lista[(idxInicio + 3) % 4]!,
  ];
}

/**
 * Calcula las dimensiones naturales (ancho × alto) de la ficha rectificada
 * a partir de las 4 esquinas, escalando proporcionalmente si supera `maxLado`.
 */
export function calcularDimensionesSalida(
  esquinas: CuatroEsquinas,
  maxLado = MAX_LADO_DEFECTO,
): { ancho: number; alto: number } {
  const [tl, tr, br, bl] = ordenarEsquinas(esquinas);
  const anchoBruto = Math.max(distancia(tl, tr), distancia(bl, br));
  const altoBruto = Math.max(distancia(tl, bl), distancia(tr, br));

  if (anchoBruto < 4 || altoBruto < 4) {
    throw new Error('El área seleccionada es demasiado pequeña para leer la ficha.');
  }

  const mayor = Math.max(anchoBruto, altoBruto);
  const escala = mayor > maxLado ? maxLado / mayor : 1;

  return {
    ancho: Math.max(16, Math.round(anchoBruto * escala)),
    alto: Math.max(16, Math.round(altoBruto * escala)),
  };
}

/**
 * Resuelve un sistema lineal A·x = b (n×n) por eliminación gaussiana con pivoteo parcial.
 * Devuelve `null` si la matriz es singular (p. ej. 3 esquinas colineales).
 */
function resolverSistemaLineal(a: number[][], b: number[]): number[] | null {
  const n = b.length;
  const m: number[][] = a.map((fila, i) => [...fila, b[i]!]);

  for (let col = 0; col < n; col++) {
    let filaPivote = col;
    let maxAbs = Math.abs(m[col]![col]!);
    for (let f = col + 1; f < n; f++) {
      const val = Math.abs(m[f]![col]!);
      if (val > maxAbs) {
        maxAbs = val;
        filaPivote = f;
      }
    }
    if (maxAbs < 1e-10) return null;

    if (filaPivote !== col) {
      const tmp = m[col]!;
      m[col] = m[filaPivote]!;
      m[filaPivote] = tmp;
    }

    const pivote = m[col]![col]!;
    for (let j = col; j <= n; j++) {
      m[col]![j] = m[col]![j]! / pivote;
    }

    for (let f = 0; f < n; f++) {
      if (f === col) continue;
      const factor = m[f]![col]!;
      if (factor === 0) continue;
      for (let j = col; j <= n; j++) {
        m[f]![j] = m[f]![j]! - factor * m[col]![j]!;
      }
    }
  }

  return m.map((fila) => fila[n]!);
}

/**
 * Calcula la matriz de homografía 3×3 que proyecta cada punto de `origen`
 * en su correspondiente punto de `destino`.
 */
export function calcularHomografia(
  origen: CuatroEsquinas,
  destino: CuatroEsquinas,
): Matriz3x3 | null {
  const a: number[][] = [];
  const b: number[] = [];

  for (let i = 0; i < 4; i++) {
    const p = origen[i]!;
    const q = destino[i]!;
    a.push([p.x, p.y, 1, 0, 0, 0, -q.x * p.x, -q.x * p.y]);
    b.push(q.x);
    a.push([0, 0, 0, p.x, p.y, 1, -q.y * p.x, -q.y * p.y]);
    b.push(q.y);
  }

  const h = resolverSistemaLineal(a, b);
  if (!h) return null;

  return [h[0]!, h[1]!, h[2]!, h[3]!, h[4]!, h[5]!, h[6]!, h[7]!, 1];
}

/** Aplica la homografía 3×3 al punto (x, y). */
export function aplicarHomografia(h: Matriz3x3, x: number, y: number): Punto2D | null {
  const w = h[6] * x + h[7] * y + h[8];
  if (Math.abs(w) < 1e-10) return null;
  return {
    x: (h[0] * x + h[1] * y + h[2]) / w,
    y: (h[3] * x + h[4] * y + h[5]) / w,
  };
}

/** Estira el contraste usando percentiles 2%–98% para compensar papel viejo o sombras. */
function estirarContraste(rgba: Uint8ClampedArray): void {
  const hist = new Uint32Array(256);
  const totalPixeles = rgba.length / 4;

  for (let i = 0; i < rgba.length; i += 4) {
    const lum = Math.round(0.299 * rgba[i]! + 0.587 * rgba[i + 1]! + 0.114 * rgba[i + 2]!);
    hist[lum] = (hist[lum] ?? 0) + 1;
  }

  const corteBajo = totalPixeles * 0.02;
  const corteAlto = totalPixeles * 0.98;
  let acum = 0;
  let minVal = 0;
  let maxVal = 255;

  for (let v = 0; v < 256; v++) {
    acum += hist[v]!;
    if (acum >= corteBajo) {
      minVal = v;
      break;
    }
  }

  acum = 0;
  for (let v = 0; v < 256; v++) {
    acum += hist[v]!;
    if (acum >= corteAlto) {
      maxVal = v;
      break;
    }
  }

  const rango = maxVal - minVal;
  if (rango < 12) return;

  const escala = 255 / rango;
  for (let i = 0; i < rgba.length; i += 4) {
    rgba[i] = Math.min(255, Math.max(0, Math.round((rgba[i]! - minVal) * escala)));
    rgba[i + 1] = Math.min(255, Math.max(0, Math.round((rgba[i + 1]! - minVal) * escala)));
    rgba[i + 2] = Math.min(255, Math.max(0, Math.round((rgba[i + 2]! - minVal) * escala)));
  }
}

export interface BufferImagen {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/**
 * Rectifica un buffer RGBA puro mediante remuestreo bilineal inverso.
 * No depende del DOM, por lo que puede probarse directamente en Node/Vitest.
 */
export function rectificarPixeles(
  origen: BufferImagen,
  esquinas: CuatroEsquinas,
  destinoAncho: number,
  destinoAlto: number,
  opciones: Pick<OpcionesPerspectiva, 'escalaGrises' | 'mejorarContraste'> = {},
): Uint8ClampedArray {
  const ordenadas = ordenarEsquinas(esquinas);
  const rectDestino: CuatroEsquinas = [
    { x: 0, y: 0 },
    { x: destinoAncho - 1, y: 0 },
    { x: destinoAncho - 1, y: destinoAlto - 1 },
    { x: 0, y: destinoAlto - 1 },
  ];

  // Homografía inversa: destino → origen (evita píxeles vacíos)
  const hInv = calcularHomografia(rectDestino, ordenadas);
  if (!hInv) {
    throw new Error('Las cuatro esquinas seleccionadas no forman un cuadrilátero válido.');
  }

  const salida = new Uint8ClampedArray(destinoAncho * destinoAlto * 4);
  const srcData = origen.data;
  const srcW = origen.width;
  const srcH = origen.height;
  const escalaGrises = opciones.escalaGrises ?? true;

  for (let y = 0; y < destinoAlto; y++) {
    for (let x = 0; x < destinoAncho; x++) {
      const p = aplicarHomografia(hInv, x, y);
      const outIdx = (y * destinoAncho + x) * 4;
      if (!p || p.x < 0 || p.y < 0 || p.x >= srcW - 1 || p.y >= srcH - 1) {
        salida[outIdx] = 255;
        salida[outIdx + 1] = 255;
        salida[outIdx + 2] = 255;
        salida[outIdx + 3] = 255;
        continue;
      }

      const x0 = Math.floor(p.x);
      const y0 = Math.floor(p.y);
      const fx = p.x - x0;
      const fy = p.y - y0;

      const i00 = (y0 * srcW + x0) * 4;
      const i10 = i00 + 4;
      const i01 = i00 + srcW * 4;
      const i11 = i01 + 4;

      const w00 = (1 - fx) * (1 - fy);
      const w10 = fx * (1 - fy);
      const w01 = (1 - fx) * fy;
      const w11 = fx * fy;

      const r = srcData[i00]! * w00 + srcData[i10]! * w10 + srcData[i01]! * w01 + srcData[i11]! * w11;
      const g = srcData[i00 + 1]! * w00 + srcData[i10 + 1]! * w10 + srcData[i01 + 1]! * w01 + srcData[i11 + 1]! * w11;
      const b = srcData[i00 + 2]! * w00 + srcData[i10 + 2]! * w10 + srcData[i01 + 2]! * w01 + srcData[i11 + 2]! * w11;

      if (escalaGrises) {
        const lum = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
        salida[outIdx] = lum;
        salida[outIdx + 1] = lum;
        salida[outIdx + 2] = lum;
      } else {
        salida[outIdx] = Math.round(r);
        salida[outIdx + 1] = Math.round(g);
        salida[outIdx + 2] = Math.round(b);
      }
      salida[outIdx + 3] = 255;
    }
  }

  if (opciones.mejorarContraste ?? true) {
    estirarContraste(salida);
  }

  return salida;
}

/**
 * Recorta y corrige la perspectiva de una foto de ficha en el navegador.
 * Las `esquinas` deben venir en coordenadas de la imagen original (`naturalWidth` × `naturalHeight`).
 */
export async function rectificarPerspectiva(
  imagen: Blob,
  esquinas: CuatroEsquinas,
  opciones: OpcionesPerspectiva = {},
): Promise<ResultadoPerspectiva> {
  const maxEntrada = opciones.maxLadoEntrada ?? MAX_LADO_ENTRADA_DEFECTO;
  const maxLado = opciones.maxLado ?? MAX_LADO_DEFECTO;
  const mime = opciones.mime ?? 'image/jpeg';
  const calidad = opciones.calidad ?? 0.9;

  const bitmap = await createImageBitmap(imagen);
  const canvasEntrada = document.createElement('canvas');
  const canvasSalida = document.createElement('canvas');

  try {
    const mayorEntrada = Math.max(bitmap.width, bitmap.height);
    const escalaEntrada = mayorEntrada > maxEntrada ? maxEntrada / mayorEntrada : 1;
    const wIn = Math.max(1, Math.round(bitmap.width * escalaEntrada));
    const hIn = Math.max(1, Math.round(bitmap.height * escalaEntrada));

    canvasEntrada.width = wIn;
    canvasEntrada.height = hIn;
    const ctxIn = canvasEntrada.getContext('2d', { willReadFrequently: true });
    if (!ctxIn) throw new Error('No se pudo inicializar el lienzo para procesar la imagen.');
    ctxIn.drawImage(bitmap, 0, 0, wIn, hIn);

    const esquinasEscaladas: CuatroEsquinas = [
      { x: esquinas[0].x * escalaEntrada, y: esquinas[0].y * escalaEntrada },
      { x: esquinas[1].x * escalaEntrada, y: esquinas[1].y * escalaEntrada },
      { x: esquinas[2].x * escalaEntrada, y: esquinas[2].y * escalaEntrada },
      { x: esquinas[3].x * escalaEntrada, y: esquinas[3].y * escalaEntrada },
    ];

    const { ancho, alto } = calcularDimensionesSalida(esquinasEscaladas, maxLado);
    const datosEntrada = ctxIn.getImageData(0, 0, wIn, hIn);
    const pixelesSalida = rectificarPixeles(
      { data: datosEntrada.data, width: wIn, height: hIn },
      esquinasEscaladas,
      ancho,
      alto,
      {
        escalaGrises: opciones.escalaGrises ?? true,
        mejorarContraste: opciones.mejorarContraste ?? true,
      },
    );

    canvasSalida.width = ancho;
    canvasSalida.height = alto;
    const ctxOut = canvasSalida.getContext('2d');
    if (!ctxOut) throw new Error('No se pudo generar la imagen rectificada.');
    const imageDataSalida = ctxOut.createImageData(ancho, alto);
    imageDataSalida.data.set(pixelesSalida);
    ctxOut.putImageData(imageDataSalida, 0, 0);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvasSalida.toBlob(
        (res) => (res ? resolve(res) : reject(new Error('No se pudo codificar la imagen rectificada.'))),
        mime,
        calidad,
      );
    });

    return { blob, ancho, alto };
  } finally {
    bitmap.close();
    canvasEntrada.width = 0;
    canvasEntrada.height = 0;
    canvasSalida.width = 0;
    canvasSalida.height = 0;
  }
}
