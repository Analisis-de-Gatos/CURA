/** Comprime los archivos del paquete en un ZIP (funciona en el navegador y en Node). */
import JSZip from 'jszip';

export async function comprimirZip(archivos: Record<string, string | Uint8Array>, carpeta = 'exportacion'): Promise<Uint8Array> {
  const zip = new JSZip();
  for (const [ruta, contenido] of Object.entries(archivos)) zip.file(`${carpeta}/${ruta}`, contenido);
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}
