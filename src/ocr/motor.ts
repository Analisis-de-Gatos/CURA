/**
 * Motor OCR liviano basado en Tesseract.js con carga 100 % diferida (lazy-load).
 *
 * Reglas de eficiencia para teléfonos de bajos recursos y laptops modestas:
 * - `tesseract.js` NO se importa en el arranque; solo con `import('tesseract.js')`
 *   cuando la persona pulsa «Leer texto de la ficha (OCR)».
 * - Usa el modelo liviano `tessdata_fast` (~1.5 MB en español), nunca `tessdata_best`.
 * - Destruye siempre el worker WASM (`worker.terminate()`) en `finally` o al cancelar
 *   para liberar inmediatamente ~80-150 MB de RAM.
 */
import type { MotorOcr, OpcionesMotorOcr, SalidaMotorOcr } from './tipos.ts';

/**
 * Resuelve la carpeta local `./tesseract` donde vive `spa.traineddata.gz` (~1.1 MB, `tessdata_fast`),
 * funcionando tanto en localhost como en la subruta de GitHub Pages sin depender de CDN externo.
 */
function rutaTessdataLocal(): string {
  if (typeof window !== 'undefined' && window.location?.href) {
    return new URL('./tesseract', window.location.href).href.replace(/\/$/, '');
  }
  return 'https://tessdata.projectnaptha.com/4.0.0_fast';
}

const ESTADOS_ES: Record<string, string> = {
  'loading tesseract core': 'Cargando motor de lectura…',
  'initializing tesseract': 'Iniciando lector…',
  'loading language traineddata': 'Preparando diccionario español (se guarda para uso offline)…',
  'initializing api': 'Preparando análisis de texto…',
  'recognizing text': 'Leyendo texto de la ficha…',
};

function traducirEstado(status: string | undefined): string {
  if (!status) return 'Procesando ficha…';
  return ESTADOS_ES[status.toLowerCase()] ?? 'Procesando ficha…';
}

function verificarCancelacion(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new DOMException('Lectura cancelada por la persona.', 'AbortError');
  }
}

export function esErrorCancelacion(err: unknown): boolean {
  return err instanceof DOMException && err.name === 'AbortError';
}

export function humanizarErrorOcr(err: unknown): string {
  if (esErrorCancelacion(err)) return 'Lectura cancelada.';
  const msg = err instanceof Error ? err.message : String(err ?? '');
  if (/WebAssembly|wasm/i.test(msg)) {
    return 'Este navegador no soporta el lector automático (WebAssembly). Puedes transcribir la ficha manualmente sin problema.';
  }
  if (/memory|oom|allocation|out of memory/i.test(msg)) {
    return 'El dispositivo no tuvo suficiente memoria libre para el lector automático. Puedes transcribir la ficha manualmente.';
  }
  if (/fetch|network|failed to load|offline|traineddata/i.test(msg)) {
    return 'No se pudo descargar el diccionario de español (requiere conexión solo la primera vez; luego funciona sin internet). Puedes transcribir manualmente.';
  }
  return 'No se pudo completar la lectura automática de esta imagen. Puedes transcribir la ficha manualmente sin perder tus datos.';
}

export function crearMotorTesseract(): MotorOcr {
  return {
    nombre: 'tesseract-fast-lazy',
    async leer(imagen: Blob, opciones: OpcionesMotorOcr = {}): Promise<SalidaMotorOcr> {
      if (typeof WebAssembly !== 'object') {
        throw new Error('WebAssembly no está disponible en este navegador.');
      }

      const idioma = opciones.idioma ?? 'spa';
      const signal = opciones.signal;
      verificarCancelacion(signal);

      opciones.enProgreso?.(5, 'Cargando módulo OCR…');
      const { createWorker } = await import('tesseract.js');
      verificarCancelacion(signal);

      let worker: Awaited<ReturnType<typeof createWorker>> | undefined;
      const alCancelar = () => {
        if (worker) void worker.terminate().catch(() => undefined);
      };
      signal?.addEventListener('abort', alCancelar, { once: true });

      try {
        worker = await createWorker(idioma, 1, {
          langPath: idioma === 'spa' ? rutaTessdataLocal() : undefined,
          gzip: true,
          errorHandler: (err: unknown) => {
            // Evita que un error interno del worker quede colgado en silencio.
            if (worker) void worker.terminate().catch(() => undefined);
            throw err instanceof Error ? err : new Error(String(err));
          },
          logger: (m: { status?: string; progress?: number }) => {
            if (signal?.aborted) return;
            const pct = typeof m.progress === 'number' ? Math.max(8, Math.min(99, Math.round(m.progress * 100))) : 15;
            opciones.enProgreso?.(pct, traducirEstado(m.status));
          },
        });

        verificarCancelacion(signal);
        const { data } = await worker.recognize(imagen);
        verificarCancelacion(signal);

        opciones.enProgreso?.(100, 'Lectura completada');
        return {
          texto: (data.text ?? '').trim(),
          confianza: typeof data.confidence === 'number' ? Math.round(data.confidence) : 0,
        };
      } finally {
        signal?.removeEventListener('abort', alCancelar);
        if (worker) {
          await worker.terminate().catch(() => undefined);
        }
      }
    },
  };
}

export async function leerImagenConTesseract(
  imagen: Blob,
  opciones: OpcionesMotorOcr = {},
): Promise<SalidaMotorOcr> {
  return crearMotorTesseract().leer(imagen, opciones);
}
