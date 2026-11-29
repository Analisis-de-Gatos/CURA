/**
 * Paso 3 · Datos: ordenar la información en las casillas estándar de cada tipo de pieza.
 * Usa acordeones nativos (<details>) con indicador a la izquierda del rótulo y animación
 * suave a tamaño intrínseco.
 */
import { useState, type ReactNode } from 'react';
import { ETIQUETAS_ROL_ARCHIVO, TAXON_RANKS, type Archivo } from '../../schema/index.ts';
import {
  CampoFecha,
  CampoNumero,
  CampoPais,
  CampoSeleccion,
  CampoSiNo,
  CampoTexto,
  ListaConceptos,
  ListaDimensiones,
  ListaInscripciones,
  ListaPersonas,
  ListaTextos,
} from './campos.tsx';
import { CampoCoordenadas } from './CampoCoordenadas.tsx';
import { useEdicionActual } from './edicion.tsx';
import { OPC_AMENAZA, OPC_BASIS, OPC_RANGO, OPC_REINO, OPC_SEXO, OPC_TIPO_MUESTRA } from './opciones.ts';
import { PanelFichaPrevia, VisorFichaModal } from './PasoFicha.tsx';

function Seccion({
  numero,
  titulo,
  subtitulo,
  children,
  abierta = true,
}: {
  numero: string;
  titulo: string;
  subtitulo?: string;
  children: ReactNode;
  abierta?: boolean;
}) {
  return (
    <details open={abierta} className="acordeon-gabinete ficha-gabinete group overflow-hidden rounded-lg">
      <summary className="flex min-h-14 cursor-pointer items-center gap-3 px-5 py-3.5 transition-colors hover:bg-archivo/50">
        <span
          aria-hidden
          className="inline-grid size-5 shrink-0 place-items-center font-mono text-xs text-herbario transition-transform duration-200 group-open:rotate-90"
        >
          ›
        </span>
        <span className="font-mono text-[11px] font-semibold tracking-[0.1em] text-herbario">{numero}</span>
        <span className="font-serif text-lg font-medium text-tinta">{titulo}</span>
        {subtitulo && <span className="hidden font-mono text-[11px] text-tinta-suave sm:inline">· {subtitulo}</span>}
      </summary>
      <div className="space-y-4 border-t border-borde px-5 py-5">{children}</div>
    </details>
  );
}

const Dos = ({ children }: { children: ReactNode }) => <div className="grid gap-4 sm:grid-cols-2">{children}</div>;

export function PasoDatos() {
  const { registro } = useEdicionActual();
  const fichas = registro.archivos.filter((a) => a.rol === 'ficha' || a.rol === 'etiqueta' || a.rol === 'libro_catalogo');
  const [fichaActivaIdx, setFichaActivaIdx] = useState(0);
  const [visorArchivo, setVisorArchivo] = useState<Archivo | null>(null);

  const fichaSeleccionada = fichas[fichaActivaIdx] ?? fichas[0];
  const tieneFichas = fichas.length > 0;

  let contenido: ReactNode;
  switch (registro.perfil) {
    case 'biologico':
    case 'paleontologico':
      contenido = <DatosEspecimen fosil={registro.perfil === 'paleontologico'} />;
      break;
    case 'geologico':
      contenido = <DatosGeologicos />;
      break;
    case 'cultural':
      contenido = <DatosCulturales />;
      break;
  }

  if (!tieneFichas) return contenido;

  return (
    <>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.15fr)]">
        {/* Columna izquierda (fija en escritorio con scroll independiente): foto de la ficha con zoom in-place */}
        <aside className="space-y-3 lg:sticky lg:top-24 lg:max-h-[calc(100dvh-6.75rem)] lg:overflow-y-auto lg:overscroll-contain lg:pr-1">
          {fichas.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              {fichas.map((f, idx) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFichaActivaIdx(idx)}
                  className={`min-h-9 cursor-pointer rounded-md border px-3 font-mono text-xs font-medium transition-colors ${
                    idx === fichaActivaIdx
                      ? 'border-tinta bg-tinta text-papel'
                      : 'border-borde bg-marfil text-tinta-suave hover:border-borde-fuerte hover:text-tinta'
                  }`}
                >
                  {ETIQUETAS_ROL_ARCHIVO[f.rol]} {idx + 1}
                </button>
              ))}
            </div>
          )}

          {fichaSeleccionada && (
            <PanelFichaPrevia archivo={fichaSeleccionada} registro={registro} onAmpliar={() => setVisorArchivo(fichaSeleccionada)} />
          )}
        </aside>

        {/* Columna derecha: campos estándar por perfil */}
        <div className="min-w-0">{contenido}</div>
      </div>

      <VisorFichaModal archivo={visorArchivo} registro={registro} onCerrar={() => setVisorArchivo(null)} />
    </>
  );
}

function Lugar({ numero }: { numero: string }) {
  return (
    <Seccion numero={numero} titulo="Lugar" subtitulo="Localidad, coordenadas y altitud">
      <CampoPais rutaNombre={['dwc', 'country']} rutaCodigo={['dwc', 'countryCode']} />
      <Dos>
        <CampoTexto ruta={['dwc', 'stateProvince']} />
        <CampoTexto ruta={['dwc', 'county']} />
      </Dos>
      <CampoTexto ruta={['dwc', 'locality']} />
      <CampoCoordenadas />
      <CampoNumero ruta={['dwc', 'coordinateUncertaintyInMeters']} />
      <Dos>
        <CampoNumero ruta={['dwc', 'minimumElevationInMeters']} />
        <CampoNumero ruta={['dwc', 'maximumElevationInMeters']} />
      </Dos>
    </Seccion>
  );
}

function Sensibilidad({ numero, mostrarEspecie }: { numero: string; mostrarEspecie: boolean }) {
  const { registro } = useEdicionActual();
  return (
    <Seccion numero={numero} titulo="Datos sensibles" subtitulo="Especies amenazadas y resguardo" abierta={false}>
      {mostrarEspecie && (
        <>
          <CampoSiNo ruta={['sensibilidad', 'especieAmenazada']} />
          {registro.sensibilidad.especieAmenazada && (
            <CampoSeleccion ruta={['sensibilidad', 'categoriaAmenaza']} opciones={OPC_AMENAZA} />
          )}
        </>
      )}
      <CampoSiNo ruta={['sensibilidad', 'restosHumanos']} />
      <CampoSiNo ruta={['sensibilidad', 'patrimonioIndigenaOComunitario']} />
      {registro.sensibilidad.patrimonioIndigenaOComunitario && (
        <CampoSiNo ruta={['sensibilidad', 'consentimientoComunitario']} />
      )}
    </Seccion>
  );
}

const CAMPOS_TAXON_JERARQUIA = ['class', 'order', 'family', 'genus'] as const;

/** Campos Darwin Core asociados a un rango taxonómico (para ocultar y limpiar los que quedan por debajo). */
const RANGOS_LIMPIABLES: readonly (readonly [string, (typeof TAXON_RANKS)[number]])[] = [
  ['class', 'class'],
  ['order', 'order'],
  ['family', 'family'],
  ['genus', 'genus'],
  ['specificEpithet', 'species'],
  ['infraspecificEpithet', 'subspecies'],
];

function indiceRango(valor: unknown): number {
  return typeof valor === 'string' ? (TAXON_RANKS as readonly string[]).indexOf(valor) : -1;
}

function DatosEspecimen({ fosil }: { fosil: boolean }) {
  const e = useEdicionActual();
  const idxRango = indiceRango(e.valor(['dwc', 'taxonRank']));
  const camposTaxonVisibles =
    idxRango < 0
      ? CAMPOS_TAXON_JERARQUIA
      : CAMPOS_TAXON_JERARQUIA.filter((campo) => indiceRango(campo) <= idxRango);

  const cambiarRango = (nuevo: string | undefined) => {
    const nuevoIdx = indiceRango(nuevo);
    const cambios: [(readonly string[]), unknown][] = [[['dwc', 'taxonRank'], nuevo]];
    if (nuevoIdx >= 0) {
      for (const [campo, rangoMinimo] of RANGOS_LIMPIABLES) {
        if (indiceRango(rangoMinimo) > nuevoIdx && e.valor(['dwc', campo]) !== undefined) {
          cambios.push([['dwc', campo], undefined]);
        }
      }
    }
    e.cambiarVarios(cambios);
  };

  return (
    <div className="space-y-4">
      <Seccion numero="01" titulo="Identificación taxonómica" subtitulo="Darwin Core">
        <CampoTexto ruta={['dwc', 'scientificName']} obligatorio />
        <Dos>
          <CampoSeleccion ruta={['dwc', 'kingdom']} opciones={OPC_REINO} obligatorio={!fosil} />
          <CampoSeleccion ruta={['dwc', 'taxonRank']} opciones={OPC_RANGO} alCambiar={cambiarRango} />
        </Dos>
        {camposTaxonVisibles.length > 0 && (
          <Dos>
            {camposTaxonVisibles.map((campo) => (
              <CampoTexto key={campo} ruta={['dwc', campo]} />
            ))}
          </Dos>
        )}
        <CampoTexto ruta={['dwc', 'vernacularName']} />
        <ListaPersonas ruta={['dwc', 'identifiedBy']} />
        <Dos>
          <CampoFecha ruta={['dwc', 'dateIdentified']} />
          <CampoTexto ruta={['dwc', 'typeStatus']} />
        </Dos>
      </Seccion>

      <Seccion numero="02" titulo="Colecta" subtitulo="Quién, cuándo y hábitat">
        <ListaPersonas ruta={['dwc', 'recordedBy']} textoAgregar="Añadir recolector" />
        <CampoFecha ruta={['dwc', 'eventDate']} rutaVerbatim={['dwc', 'verbatimEventDate']} />
        <CampoTexto ruta={['dwc', 'habitat']} />
      </Seccion>

      <Lugar numero="03" />

      {fosil && (
        <Seccion numero="04" titulo="Contexto geológico" subtitulo="Estratigrafía">
          <CampoTexto ruta={['dwc', 'formation']} />
          <Dos>
            <CampoTexto ruta={['dwc', 'earliestPeriodOrLowestSystem']} />
            <CampoTexto ruta={['dwc', 'earliestEpochOrLowestSeries']} />
          </Dos>
        </Seccion>
      )}

      <Seccion numero={fosil ? '05' : '04'} titulo="Estado y preparación de la pieza" abierta={false}>
        {!fosil && <CampoSeleccion ruta={['dwc', 'basisOfRecord']} opciones={OPC_BASIS} />}
        <CampoTexto ruta={['dwc', 'preparations']} />
        {!fosil && (
          <Dos>
            <CampoSeleccion ruta={['dwc', 'sex']} opciones={OPC_SEXO} />
            <CampoTexto ruta={['dwc', 'lifeStage']} />
          </Dos>
        )}
        <CampoTexto ruta={['dwc', 'occurrenceRemarks']} largo />
      </Seccion>

      <Sensibilidad numero={fosil ? '06' : '05'} mostrarEspecie={!fosil} />
    </div>
  );
}

function DatosGeologicos() {
  return (
    <div className="space-y-4">
      <Seccion numero="01" titulo="Identificación mineralógica">
        <Dos>
          <CampoSeleccion ruta={['muestra', 'tipo']} opciones={OPC_TIPO_MUESTRA} obligatorio />
          <CampoTexto ruta={['muestra', 'nombre']} obligatorio />
        </Dos>
        <Dos>
          <CampoTexto ruta={['muestra', 'variedad']} />
          <CampoTexto ruta={['muestra', 'formulaQuimica']} />
        </Dos>
        <CampoTexto ruta={['muestra', 'mindatId']} />
        <CampoTexto ruta={['muestra', 'descripcion']} largo />
        <ListaDimensiones ruta={['muestra', 'dimensiones']} />
      </Seccion>
      <Seccion numero="02" titulo="Hallazgo">
        <ListaPersonas ruta={['dwc', 'recordedBy']} textoAgregar="Añadir recolector" />
        <CampoFecha ruta={['dwc', 'eventDate']} rutaVerbatim={['dwc', 'verbatimEventDate']} />
      </Seccion>
      <Lugar numero="03" />
      <Sensibilidad numero="04" mostrarEspecie={false} />
    </div>
  );
}

function DatosCulturales() {
  return (
    <div className="space-y-4">
      <Seccion numero="01" titulo="Identificación de la obra" subtitulo="Dublin Core · Artwork">
        <CampoTexto ruta={['dc', 'type']} obligatorio />
        <CampoTexto ruta={['dc', 'title']} />
        <CampoTexto ruta={['dc', 'description']} largo obligatorio />
      </Seccion>
      <Seccion numero="02" titulo="Autoría, época y lugar">
        <ListaPersonas ruta={['dc', 'creator']} textoAgregar="Añadir autor o fabricante" conAnios />
        <CampoFecha ruta={['dc', 'created']} rutaVerbatim={['dc', 'fechaVerbatim']} />
        <CampoTexto ruta={['dc', 'spatial', 'nombre']} etiqueta="Lugar de creación" />
      </Seccion>
      <Seccion numero="03" titulo="Materiales, técnica y medidas">
        <ListaConceptos ruta={['dc', 'medium']} textoAgregar="Añadir material" />
        <ListaTextos ruta={['dc', 'tecnicas']} textoAgregar="Añadir técnica" />
        <ListaDimensiones ruta={['dc', 'extent']} />
        <ListaInscripciones ruta={['dc', 'inscripciones']} />
        <CampoTexto ruta={['dc', 'estadoConservacion']} />
        <ListaTextos ruta={['dc', 'subject']} textoAgregar="Añadir palabra clave" />
      </Seccion>
      <Sensibilidad numero="04" mostrarEspecie={false} />
    </div>
  );
}
