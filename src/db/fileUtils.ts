// src/db/fileUtils.ts

/**
 * Calcula el hash SHA-256 en formato hexadecimal (64 caracteres) usando Web Crypto API.
 * Compatible con el validador `sha256` de src/schema/comun/primitivos.ts.
 */
export async function calcularSha256(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Genera una miniatura ligera en WebP para la interfaz,
 * manteniendo intacto el Blob original para su exportación a Wikimedia Commons.
 */
export async function generarMiniatura(
  blob: Blob,
  maxAncho = 400,
  calidad = 0.75
): Promise<Blob> {
  if (!blob.type.startsWith('image/')) {
    return blob;
  }

  const bitmap = await createImageBitmap(blob);
  const escala = bitmap.width > maxAncho ? maxAncho / bitmap.width : 1;
  const ancho = Math.round(bitmap.width * escala);
  const alto = Math.round(bitmap.height * escala);

  const canvas = document.createElement('canvas');
  canvas.width = ancho;
  canvas.height = alto;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error('No se pudo inicializar el contexto 2D para generar la miniatura.');
  }

  ctx.drawImage(bitmap, 0, 0, ancho, alto);
  bitmap.close();

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (resultado) => {
        if (resultado) {
          resolve(resultado);
        } else {
          reject(new Error('Error al codificar la miniatura en canvas.'));
        }
      },
      'image/webp',
      calidad
    );
  });
}

/**
 * Procesa un archivo recién capturado o subido y devuelve los datos listos
 * para guardar en IndexedDB y construir el objeto `Archivo` del esquema.
 */
export async function procesarArchivoCapturado(file: File | Blob) {
  const [sha256, miniatura] = await Promise.all([
    calcularSha256(file),
    generarMiniatura(file),
  ]);

  return {
    sha256,
    original: file,
    miniatura,
    tamanoBytes: file.size,
    mime: file.type || 'application/octet-stream',
  };
}
