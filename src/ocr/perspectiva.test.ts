import { describe, expect, it } from 'vitest';
import {
  aplicarHomografia,
  calcularDimensionesSalida,
  calcularHomografia,
  ordenarEsquinas,
  rectificarPixeles,
} from './perspectiva.ts';
import type { CuatroEsquinas } from './tipos.ts';

describe('perspectiva (homografía 3×3 y remuestreo)', () => {
  it('ordena 4 esquinas desordenadas en orden horario empezando por arriba-izquierda', () => {
    const desordenadas: CuatroEsquinas = [
      { x: 200, y: 150 }, // inf-der
      { x: 10, y: 20 },   // sup-izq
      { x: 15, y: 140 },  // inf-izq
      { x: 190, y: 10 },  // sup-der
    ];
    const [tl, tr, br, bl] = ordenarEsquinas(desordenadas);
    expect(tl).toEqual({ x: 10, y: 20 });
    expect(tr).toEqual({ x: 190, y: 10 });
    expect(br).toEqual({ x: 200, y: 150 });
    expect(bl).toEqual({ x: 15, y: 140 });
  });

  it('calcula dimensiones de salida acotadas a maxLado y rechaza áreas minúsculas', () => {
    const grande: CuatroEsquinas = [
      { x: 0, y: 0 },
      { x: 3000, y: 0 },
      { x: 3000, y: 1500 },
      { x: 0, y: 1500 },
    ];
    expect(calcularDimensionesSalida(grande, 1400)).toEqual({ ancho: 1400, alto: 700 });

    const minuscula: CuatroEsquinas = [
      { x: 10, y: 10 },
      { x: 11, y: 10 },
      { x: 11, y: 11 },
      { x: 10, y: 11 },
    ];
    expect(() => calcularDimensionesSalida(minuscula)).toThrow();
  });

  it('proyecta exactamente las 4 esquinas de un trapecio en perspectiva a un rectángulo', () => {
    const trapecio: CuatroEsquinas = [
      { x: 40, y: 20 },
      { x: 160, y: 30 },
      { x: 190, y: 140 },
      { x: 10, y: 130 },
    ];
    const rectangulo: CuatroEsquinas = [
      { x: 0, y: 0 },
      { x: 200, y: 0 },
      { x: 200, y: 100 },
      { x: 0, y: 100 },
    ];

    const h = calcularHomografia(trapecio, rectangulo);
    expect(h).not.toBeNull();

    for (let i = 0; i < 4; i++) {
      const p = trapecio[i]!;
      const esperado = rectangulo[i]!;
      const real = aplicarHomografia(h!, p.x, p.y);
      expect(real).not.toBeNull();
      expect(real!.x).toBeCloseTo(esperado.x, 4);
      expect(real!.y).toBeCloseTo(esperado.y, 4);
    }
  });

  it('devuelve null si las esquinas son colineales (matriz singular)', () => {
    const colineal: CuatroEsquinas = [
      { x: 0, y: 0 },
      { x: 10, y: 10 },
      { x: 20, y: 20 },
      { x: 30, y: 30 },
    ];
    const destino: CuatroEsquinas = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
      { x: 0, y: 100 },
    ];
    expect(calcularHomografia(colineal, destino)).toBeNull();
  });

  it('rectifica un buffer RGBA en escala de grises y mantiene canales válidos', () => {
    const width = 20;
    const height = 20;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4;
        data[idx] = x * 12;
        data[idx + 1] = y * 12;
        data[idx + 2] = 100;
        data[idx + 3] = 255;
      }
    }

    const esquinas: CuatroEsquinas = [
      { x: 2, y: 2 },
      { x: 17, y: 3 },
      { x: 18, y: 17 },
      { x: 1, y: 16 },
    ];
    const salida = rectificarPixeles(
      { data, width, height },
      esquinas,
      16,
      16,
      { escalaGrises: true, mejorarContraste: true },
    );

    expect(salida.length).toBe(16 * 16 * 4);
    for (let i = 0; i < salida.length; i += 4) {
      expect(salida[i]).toBe(salida[i + 1]);
      expect(salida[i + 1]).toBe(salida[i + 2]);
      expect(salida[i + 3]).toBe(255);
    }
  });
});
