/** Ayuda breve dentro de la app. La guía completa para museos se integrará aquí más adelante. */
import { Encabezado, Tarjeta } from '../componentes/basicos.tsx';

const PASOS = [
  ['1. Seleccionar', 'Elige unas pocas piezas con fichas legibles y cuyas fotos el museo pueda publicar.'],
  ['2. Registrar', 'Fotografía la pieza y su ficha, y copia lo que dice la ficha tal cual.'],
  ['3. Normalizar', 'Ordena los datos en las casillas. El texto original se conserva.'],
  ['4. Revisar', 'Responde el asistente de derechos de cada foto. Otra persona revisa y aprueba.'],
  ['5. Exportar', 'Descarga el .zip y sigue el archivo LEEME.txt: primero Commons, después Wikidata.'],
] as const;

export function Ayuda() {
  return (
    <div className="space-y-5">
      <Encabezado titulo="Cómo funciona">Del cajón del museo a internet, en cinco pasos.</Encabezado>
      <ol className="space-y-3">
        {PASOS.map(([titulo, texto]) => (
          <li key={titulo}>
            <Tarjeta>
              <h2 className="font-bold">{titulo}</h2>
              <p className="text-tinta/80">{texto}</p>
            </Tarjeta>
          </li>
        ))}
      </ol>
      <Tarjeta className="space-y-2">
        <h2 className="font-bold">¿Funciona sin internet?</h2>
        <p className="text-tinta/80">
          Sí. Todo lo que registras se guarda en este dispositivo. Solo necesitas conexión para subir los archivos a Commons, Wikidata o GBIF.
        </p>
        <p className="text-tinta/80">
          Los datos viven solo en este navegador: si borras los datos del navegador o cambias de dispositivo, se pierden. Haz respaldos con frecuencia.
        </p>
      </Tarjeta>
    </div>
  );
}
