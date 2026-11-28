/**
 * Configuración del museo: los datos que se escriben UNA sola vez al instalar la
 * app y que luego se aplican solos a cada registro y a cada foto.
 *
 * Sin esto, el personal tendría que repetir en cada pieza las siglas del museo,
 * elegir el país en cada foto o escribir el crédito a mano. Con esto, un museo
 * mexicano configura "México" una vez y todas sus fotos se evalúan con la ley mexicana.
 */
import { z } from 'zod';
import { marcaTiempo, qid, texto, urlWeb, uuid } from '../comun/primitivos.ts';
import { perfil, type Perfil } from '../comun/vocabularios.ts';
import { CODIGOS_JURISDICCION, JURISDICCIONES } from '../derechos/jurisdicciones.ts';
import { LICENCIAS, LICENCIAS_DATOS_GBIF, licenciaId, type LicenciaId } from '../derechos/licencias.ts';
import type { EntradaDerechos } from '../derechos/motor.ts';
import type { OpcionesDC } from '../mapeos/dublin-core.ts';
import type { OpcionesDwc } from '../mapeos/darwin-core.ts';
import { VERSION_ESQUEMA } from './registro.ts';

const codigoSiglas = z
  .string()
  .trim()
  .min(2, { error: 'Las siglas deben tener al menos 2 caracteres.' })
  .max(20, { error: 'Las siglas no pueden tener más de 20 caracteres.' })
  .regex(/^[A-Za-z0-9._-]+$/, { error: 'Use solo letras, números, punto, guion o guion bajo (sin espacios).' });

export const coleccionMuseo = z
  .object({
    nombre: texto().meta({ title: 'Nombre de la colección', description: 'P. ej. "Colección de Mamíferos".' }),
    codigo: codigoSiglas.meta({ title: 'Siglas de la colección', description: 'dwc:collectionCode, p. ej. "MAM".' }),
    wikidataQid: qid.optional().meta({ title: 'Colección en Wikidata' }),
    perfilPredeterminado: perfil.optional().meta({
      title: 'Tipo de pieza habitual',
      description: 'Al crear una pieza en esta colección, se elige este tipo por defecto.',
    }),
  })
  .meta({ title: 'Colección' });
export type ColeccionMuseo = z.infer<typeof coleccionMuseo>;

export const contactoMuseo = z
  .object({
    nombre: texto().meta({ title: 'Nombre' }),
    cargo: z.string().trim().optional().meta({ title: 'Cargo', description: 'P. ej. "Curadora de mamíferos".' }),
    correo: z.email({ error: 'Correo electrónico inválido.' }).optional().meta({ title: 'Correo' }),
  })
  .meta({ title: 'Persona de contacto' });

export const configuracionMuseo = z
  .object({
    id: uuid,
    esquema: z.string().default(VERSION_ESQUEMA),

    institucion: z
      .object({
        nombre: texto().meta({ title: 'Nombre del museo o institución' }),
        codigo: codigoSiglas.meta({
          title: 'Siglas del museo',
          description: 'dwc:institutionCode. Si el museo ya publica en GBIF, use las mismas siglas.',
        }),
        wikidataQid: qid.optional().meta({ title: 'Museo en Wikidata' }),
        sitioWeb: urlWeb.optional().meta({ title: 'Sitio web' }),
        ciudad: z.string().trim().optional().meta({ title: 'Ciudad' }),
      })
      .meta({ title: 'Institución' }),

    jurisdiccion: z.enum(CODIGOS_JURISDICCION, { error: 'Elija un país de la lista.' }).meta({
      title: 'País del museo',
      description: 'Define qué ley de derechos de autor se aplica a fotos y documentos.',
    }),

    colecciones: z.array(coleccionMuseo).default([]).meta({ title: 'Colecciones' }),

    licencias: z
      .object({
        fotos: licenciaId.default('cc-by-4.0').meta({
          title: 'Licencia preferida para las fotos',
          description: 'Se propone por defecto; el asistente de derechos la cambia si no es posible.',
        }),
        datosGbif: licenciaId.default('cc0-1.0').meta({
          title: 'Licencia del conjunto de datos en GBIF',
          description: 'GBIF solo acepta CC0, CC BY o CC BY-NC.',
        }),
        titularDerechos: z.string().trim().optional().meta({
          title: 'Titular de los derechos de las fotos',
          description: 'Si se deja vacío, se usa el nombre del museo.',
        }),
        plantillaCredito: z.string().trim().default('Foto: {autor} / {museo}').meta({
          title: 'Formato del crédito',
          description: 'Use {autor} y {museo} como marcadores. P. ej. "Foto: {autor} / {museo}".',
        }),
      })
      .prefault({})
      .meta({ title: 'Licencias' }),

    cesionPersonal: z
      .object({
        documentada: z.boolean().default(false).meta({
          title: 'El personal cede al museo los derechos de sus fotos',
          description:
            'Marque solo si existe un documento firmado (contrato, acta o reglamento). ' +
            'Así no hay que pedir autorización foto por foto al personal.',
        }),
        referencia: z.string().trim().optional().meta({
          title: 'Documento de la cesión',
          description: 'P. ej. "Reglamento interno, art. 12" o "Acta 2026-03".',
        }),
      })
      .prefault({})
      .meta({ title: 'Cesión de derechos del personal' }),

    publicacion: z
      .object({
        urlBase: urlWeb.optional().meta({
          title: 'Dirección pública de las fichas',
          description: 'Si el museo publica sus piezas en una web propia, para enlazarlas.',
        }),
        categoriaCommons: z.string().trim().optional().meta({
          title: 'Categoría del museo en Commons',
          description: 'Sin el prefijo "Category:".',
        }),
        idioma: z.string().trim().default('es').meta({ title: 'Idioma de las descripciones' }),
      })
      .prefault({})
      .meta({ title: 'Publicación' }),

    contactos: z.array(contactoMuseo).default([]).meta({
      title: 'Personas de contacto',
      description: 'Las necesita GBIF para publicar el conjunto de datos.',
    }),

    creado: marcaTiempo,
    modificado: marcaTiempo,
  })
  .superRefine((c, ctx) => {
    const vistos = new Set<string>();
    c.colecciones.forEach((col, i) => {
      const clave = col.codigo.toUpperCase();
      if (vistos.has(clave)) {
        ctx.addIssue({
          code: 'custom',
          message: `Ya hay otra colección con las siglas "${col.codigo}".`,
          path: ['colecciones', i, 'codigo'],
          input: col.codigo,
        });
      }
      vistos.add(clave);
    });
    if (!LICENCIAS_DATOS_GBIF.includes(c.licencias.datosGbif)) {
      ctx.addIssue({
        code: 'custom',
        message: 'GBIF solo acepta CC0, CC BY 4.0 o CC BY-NC 4.0 para el conjunto de datos.',
        path: ['licencias', 'datosGbif'],
        input: c.licencias.datosGbif,
      });
    }
    if (c.licencias.fotos === 'restringido' || c.licencias.fotos === 'dominio-publico') {
      ctx.addIssue({
        code: 'custom',
        message: 'Elija una licencia Creative Commons; "dominio público" y "restringido" los decide el asistente foto por foto.',
        path: ['licencias', 'fotos'],
        input: c.licencias.fotos,
      });
    }
    if (c.cesionPersonal.documentada && !c.cesionPersonal.referencia) {
      ctx.addIssue({
        code: 'custom',
        message: 'Indique qué documento respalda la cesión de derechos del personal.',
        path: ['cesionPersonal', 'referencia'],
        input: c.cesionPersonal,
      });
    }
  })
  .meta({ title: 'Configuración del museo' });

export type ConfiguracionMuseo = z.infer<typeof configuracionMuseo>;
export type ConfiguracionMuseoEntrada = z.input<typeof configuracionMuseo>;

// ---------------------------------------------------------------------------
// Aplicar la configuración
// ---------------------------------------------------------------------------

export function buscarColeccion(config: ConfiguracionMuseo, codigo: string): ColeccionMuseo | undefined {
  return config.colecciones.find((c) => c.codigo.toUpperCase() === codigo.toUpperCase());
}

export interface OpcionesNuevoRegistro {
  /** Siglas de la colección; si se indica, el tipo de pieza puede salir de ella. */
  coleccion?: string;
  perfil?: Perfil;
  id?: string;
  ahora?: string;
}

/**
 * Crea un registro en borrador ya rellenado con los datos del museo.
 * El resultado se puede pasar directamente a `validarBorrador`.
 */
export function nuevoRegistro(config: ConfiguracionMuseo, opciones: OpcionesNuevoRegistro = {}) {
  const col = opciones.coleccion ? buscarColeccion(config, opciones.coleccion) : undefined;
  if (opciones.coleccion && !col) {
    throw new Error(`La colección "${opciones.coleccion}" no está en la configuración del museo.`);
  }
  const tipo = opciones.perfil ?? col?.perfilPredeterminado;
  if (!tipo) throw new Error('Indique el tipo de pieza (o elija una colección que tenga uno por defecto).');
  const ahora = opciones.ahora ?? new Date().toISOString();
  const { nombre, codigo, wikidataQid } = config.institucion;
  return {
    id: opciones.id ?? crypto.randomUUID(),
    perfil: tipo,
    institucion: { nombre, codigo, ...(wikidataQid ? { wikidataQid } : {}) },
    ...(col
      ? { coleccion: { nombre: col.nombre, codigo: col.codigo, ...(col.wikidataQid ? { wikidataQid: col.wikidataQid } : {}) } }
      : {}),
    ...(config.publicacion.categoriaCommons ? { enlaces: { commonsCategoria: config.publicacion.categoriaCommons } } : {}),
    creado: ahora,
    modificado: ahora,
  };
}

/** Datos que el asistente de derechos ya conoce gracias a la configuración. */
export function entradaDerechosPredeterminada(
  config: ConfiguracionMuseo,
  datos: Omit<EntradaDerechos, 'jurisdiccion'>,
): EntradaDerechos {
  const entrada: EntradaDerechos = {
    licenciaPreferida: config.licencias.fotos,
    ...datos,
    jurisdiccion: config.jurisdiccion,
  };
  if (datos.autoriaToma === 'personal_museo' && datos.cesionToma === undefined) {
    entrada.cesionToma = config.cesionPersonal.documentada;
  }
  return entrada;
}

/** Crédito de una foto según el formato del museo: "Foto: Ana Pérez / Museo X". */
export function creditoFoto(config: ConfiguracionMuseo, autor?: string): string {
  const museo = config.institucion.nombre;
  if (!autor) return museo;
  return config.licencias.plantillaCredito.replaceAll('{autor}', autor).replaceAll('{museo}', museo);
}

export function titularDerechos(config: ConfiguracionMuseo): string {
  return config.licencias.titularDerechos || config.institucion.nombre;
}

/** Opciones para los mapeos de exportación derivadas de la configuración. */
export function opcionesExportacion(config: ConfiguracionMuseo): OpcionesDwc & OpcionesDC {
  return {
    licenciaDatos: config.licencias.datosGbif,
    licenciaMetadatos: 'cc0-1.0',
    idioma: config.publicacion.idioma,
    ...(config.publicacion.urlBase ? { urlBase: config.publicacion.urlBase } : {}),
  };
}

interface RegistroMinimo {
  institucion?: { codigo?: string | undefined } | undefined;
  coleccion?: { codigo?: string | undefined } | undefined;
  archivos: { nombreOriginal: string; derechos?: { jurisdiccion?: string | undefined } | undefined }[];
}

/**
 * Avisos cuando un registro no coincide con la configuración del museo
 * (p. ej. al importar datos de otra fuente). No bloquea: solo informa.
 */
export function revisarCoherenciaConMuseo(registro: RegistroMinimo, config: ConfiguracionMuseo): string[] {
  const avisos: string[] = [];
  const codigo = registro.institucion?.codigo;
  if (codigo && codigo.toUpperCase() !== config.institucion.codigo.toUpperCase()) {
    avisos.push(`La pieza dice pertenecer a "${codigo}", pero el museo configurado es "${config.institucion.codigo}".`);
  }
  const col = registro.coleccion?.codigo;
  if (col && !buscarColeccion(config, col)) {
    avisos.push(`La colección "${col}" no está en la configuración del museo.`);
  }
  for (const a of registro.archivos) {
    const j = a.derechos?.jurisdiccion;
    if (j && j !== config.jurisdiccion) {
      const pais = JURISDICCIONES[j as keyof typeof JURISDICCIONES]?.nombre ?? j;
      avisos.push(
        `La imagen "${a.nombreOriginal}" se evaluó con la ley de ${pais}, pero el museo está en ${JURISDICCIONES[config.jurisdiccion].nombre}.`,
      );
    }
  }
  return avisos;
}

/** Licencias que el museo puede elegir como preferidas para fotos (para la pantalla de configuración). */
export const LICENCIAS_FOTOS_CONFIGURABLES: readonly LicenciaId[] = (Object.keys(LICENCIAS) as LicenciaId[]).filter(
  (id) => id !== 'restringido' && id !== 'dominio-publico',
);
