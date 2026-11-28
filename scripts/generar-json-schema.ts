/**
 * Genera JSON Schema (draft 2020-12) a partir de los esquemas Zod, para que
 * otros museos o herramientas que no usan TypeScript puedan validar los datos.
 * Nota: las reglas cruzadas (superRefine) no se pueden expresar en JSON Schema;
 * la validación completa es la de `validarParaExportar`.
 *
 *   pnpm schemas:json
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import {
  archivo, configuracionMuseo, diccionarioWikidata, entradaDerechos, registroBorrador, VERSION_ESQUEMA,
} from '../src/schema/index.ts';

const destino = join(import.meta.dirname, '..', 'docs', 'json-schema');
mkdirSync(destino, { recursive: true });

const esquemas: Record<string, z.ZodType> = {
  // Borrador y publicable dan el mismo JSON Schema (la diferencia son reglas cruzadas).
  registro: registroBorrador,
  archivo,
  'entrada-derechos': entradaDerechos,
  'configuracion-museo': configuracionMuseo,
  'diccionario-wikidata': diccionarioWikidata,
};

for (const [nombre, esquema] of Object.entries(esquemas)) {
  const json = z.toJSONSchema(esquema, { io: 'input', unrepresentable: 'any', target: 'draft-2020-12' });
  const conId = { $id: `clisi/${nombre}/${VERSION_ESQUEMA}`, ...json };
  writeFileSync(join(destino, `${nombre}.json`), JSON.stringify(conId, null, 2) + '\n');
  console.log(`✔ docs/json-schema/${nombre}.json`);
}
