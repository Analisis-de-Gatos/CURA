/**
 * API pública única del módulo aislado de lectura de fichas (`src/ocr/`).
 *
 * Para retirar el módulo completo basta con eliminar `src/ocr/` (y `public/tesseract/`
 * cuando se conecte el motor offline) sin modificar `src/schema/`, `src/db/` ni `src/export/`.
 */
export * from './tipos.ts';
export {
  ordenarEsquinas,
  calcularDimensionesSalida,
  calcularHomografia,
  aplicarHomografia,
  rectificarPixeles,
  rectificarPerspectiva,
  type BufferImagen,
} from './perspectiva.ts';
export {
  extraerCamposDeTexto,
  parsearFechaTexto,
  parsearCoordenadas,
  parsearDimensiones,
} from './extractor.ts';
export {
  preprocesarImagenOcr,
  type OpcionesPreprocesoOcr,
  type ResultadoPreprocesoOcr,
  type RotacionGrados,
} from './preproceso.ts';
export {
  crearMotorTesseract,
  leerImagenConTesseract,
  esErrorCancelacion,
  humanizarErrorOcr,
} from './motor.ts';
export {
  construirSugerenciasOcr,
  construirCambiosOcr,
  formatearValorOcr,
  type SugerenciaCampoOcr,
  type OpcionesAplicarOcr,
} from './sugerencias.ts';
export {
  CLAVE_REGLAS_LOCALES_OCR,
  DESTINOS_PREFIJO_OCR,
  ETIQUETAS_DESTINO_PREFIJO,
  reglasLocalesVacias,
  sanitizarReglasLocales,
  cargarReglasLocalesOcr,
  guardarReglasLocalesOcr,
  contarReglasLocalesOcr,
} from './reglasLocales.ts';
