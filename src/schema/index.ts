/**
 * API pública del contrato de datos (src/schema).
 *
 *   import { validarBorrador, validarParaExportar, evaluarDerechos } from '@/schema';
 */
import { configurarZodEnEspanol } from './comun/errores.ts';

configurarZodEnEspanol();

export * from './comun/primitivos.ts';
export * from './comun/vocabularios.ts';
export * from './comun/errores.ts';
export * from './comun/normalizacion.ts';
export * from './comun/coordenadas.ts';

export * from './derechos/licencias.ts';
export * from './derechos/jurisdicciones.ts';
export * from './derechos/sensibilidad.ts';
export * from './derechos/motor.ts';

export * from './nucleo/archivo.ts';
export * from './nucleo/procedencia.ts';
export * from './nucleo/revision.ts';
export * from './nucleo/museo.ts';
export {
  VERSION_ESQUEMA, institucion, coleccion, enlaces, camposBase, REQUISITOS_BASE, RECOMENDADOS_BASE, requisitosIncumplidos,
  type Requisito,
} from './nucleo/registro.ts';

export * from './perfiles/registro-perfiles.ts';
export { dwcBiologico, type RegistroBiologico } from './perfiles/biologico.ts';
export { dwcPaleontologico, type RegistroPaleontologico } from './perfiles/paleontologico.ts';
export { dwcGeologico, muestraGeologica, type RegistroGeologico } from './perfiles/geologico.ts';
export { dcCultural, creador, type RegistroCultural } from './perfiles/cultural.ts';

export * from './enlazado/diccionario.ts';
export * from './mapeos/darwin-core.ts';
export * from './mapeos/dublin-core.ts';
export * from './mapeos/wikidata.ts';
export * from './mapeos/commons.ts';
