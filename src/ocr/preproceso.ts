/**
 * Preprocesamiento liviano de imágenes en `<canvas>` antes del OCR.
 *
 * Pensado para teléfonos de bajos recursos (1-2 GB RAM) y laptops modestas:
 * - Reduce fotos grandes (12 MP ≈ 48 MB en RAM) a un máximo de 1300 px de lado.
 * - Permite rotar en pasos de 90° si la ficha fue fotografiada de lado.
 * - Convierte a escala de grises y estira contraste suavemente (percentiles 2 %-98 %)
 *   para compensar papel amarillento o tinta tenue.
 * - Libera explícitamente el canvas y el bitmap al terminar.
 */

export type RotacionGrados = 0 | 90 | 180 | 270;

export interface OpcionesPreprocesoOcr {
  /** Lado mayor máximo en píxeles (por defecto 1800 px). */
  maxLado?: number;
  /** Lado mayor mínimo objetivo para fotos pequeñas (por defecto 1600 px, máx. 2.5×). */
  minLado?: number;
  /** Rotación horaria en grados (0, 90, 180 o 270). */
  rotacion?: RotacionGrados;
  /** Convierte a escala de grises (por defecto true). */
  escalaGrises?: boolean;
  /** Aplica estiramiento suave de contraste por percentiles (por defecto true). */
  mejorarContraste?: boolean;
}

export interface ResultadoPreprocesoOcr {
  blob: Blob;
  ancho: number;
  alto: number;
}

async function cargarImagenElemento(blob: Blob): Promise<{ fuente: CanvasImageSource; ancho: number; alto: number; liberar: () => void }> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(blob);
    return {
      fuente: bitmap,
      ancho: bitmap.width,
      alto: bitmap.height,
      liberar: () => bitmap.close(),
    };
  }

  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('No se pudo decodificar la imagen para OCR.'));
      el.src = url;
    });
    return {
      fuente: img,
      ancho: img.naturalWidth || img.width,
      alto: img.naturalHeight || img.height,
      liberar: () => URL.revokeObjectURL(url),
    };
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}

/** Aplica escala de grises y estiramiento suave de contraste por percentiles 2 %-98 %. */
function mejorarContrasteGrises(data: Uint8ClampedArray, escalaGrises: boolean, mejorarContraste: boolean): void {
  const totalPixeles = data.length / 4;
  if (totalPixeles === 0) return;

  const hist = new Uint32Array(256);
  for (let i = 0; i < data.length; i += 4) {
    const lum = Math.round(0.299 * data[i]! + 0.587 * data[i + 1]! + 0.114 * data[i + 2]!);
    if (escalaGrises) {
      data[i] = lum;
      data[i + 1] = lum;
      data[i + 2] = lum;
    }
    hist[lum]! += 1;
  }

  if (!mejorarContraste) return;

  const metaBajo = Math.floor(totalPixeles * 0.01);
  const metaAlto = Math.floor(totalPixeles * 0.99);
  let acum = 0;
  let minVal = 0;
  let maxVal = 255;

  for (let v = 0; v < 256; v++) {
    acum += hist[v]!;
    if (acum >= metaBajo) {
      minVal = v;
      break;
    }
  }
  acum = 0;
  for (let v = 0; v < 256; v++) {
    acum += hist[v]!;
    if (acum >= metaAlto) {
      maxVal = v;
      break;
    }
  }

  const rango = maxVal - minVal;
  if (rango < 16) return;

  const escala = 255 / rango;
  for (let i = 0; i < data.length; i += 4) {
    if (escalaGrises) {
      const v = Math.max(0, Math.min(255, Math.round((data[i]! - minVal) * escala)));
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
    } else {
      data[i] = Math.max(0, Math.min(255, Math.round((data[i]! - minVal) * escala)));
      data[i + 1] = Math.max(0, Math.min(255, Math.round((data[i + 1]! - minVal) * escala)));
      data[i + 2] = Math.max(0, Math.min(255, Math.round((data[i + 2]! - minVal) * escala)));
    }
  }
}

export async function preprocesarImagenOcr(
  blob: Blob,
  opciones: OpcionesPreprocesoOcr = {},
): Promise<ResultadoPreprocesoOcr> {
  if (typeof document === 'undefined') {
    throw new Error('El preprocesamiento de imagen requiere un navegador con soporte de Canvas.');
  }

  const maxLado = opciones.maxLado ?? 1800;
  const minLado = opciones.minLado ?? 1600;
  const rotacion = opciones.rotacion ?? 0;
  const escalaGrises = opciones.escalaGrises ?? true;
  const mejorarContraste = opciones.mejorarContraste ?? true;

  const cargada = await cargarImagenElemento(blob);
  const canvas = document.createElement('canvas');

  try {
    const ladoMayor = Math.max(cargada.ancho, cargada.alto, 1);
    let factor = 1;
    if (ladoMayor > maxLado) {
      factor = maxLado / ladoMayor;
    } else if (ladoMayor < minLado) {
      factor = Math.min(2.5, minLado / ladoMayor);
    }
    const wEscalado = Math.max(1, Math.round(cargada.ancho * factor));
    const hEscalado = Math.max(1, Math.round(cargada.alto * factor));

    const girada90 = rotacion === 90 || rotacion === 270;
    const anchoSalida = girada90 ? hEscalado : wEscalado;
    const altoSalida = girada90 ? wEscalado : hEscalado;

    canvas.width = anchoSalida;
    canvas.height = altoSalida;

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('No se pudo inicializar el lienzo 2D para preparar la imagen.');

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, anchoSalida, altoSalida);

    ctx.save();
    ctx.translate(anchoSalida / 2, altoSalida / 2);
    if (rotacion !== 0) ctx.rotate((rotacion * Math.PI) / 180);
    ctx.drawImage(cargada.fuente, -wEscalado / 2, -hEscalado / 2, wEscalado, hEscalado);
    ctx.restore();

    if (escalaGrises || mejorarContraste) {
      const imgData = ctx.getImageData(0, 0, anchoSalida, altoSalida);
      mejorarContrasteGrises(imgData.data, escalaGrises, mejorarContraste);
      ctx.putImageData(imgData, 0, 0);
    }

    const salida = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('No se pudo exportar la imagen preprocesada.'))),
        'image/png',
      );
    });

    return { blob: salida, ancho: anchoSalida, alto: altoSalida };
  } finally {
    cargada.liberar();
    canvas.width = 0;
    canvas.height = 0;
  }
}
