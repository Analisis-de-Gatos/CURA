/**
 * Paso 3 · Datos: ordenar la información en las casillas estándar de cada tipo de pieza.
 * Usa acordeones nativos (<details>) con indicador a la izquierda del rótulo y animación
 * suave a tamaño intrínseco.
 */
import type { ReactNode } from 'react';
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
import { useEdicionActual } from './edicion.tsx';
import { OPC_AMENAZA, OPC_BASIS, OPC_RANGO, OPC_REINO, OPC_SEXO, OPC_TIPO_MUESTRA } from './opciones.ts';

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
  switch (registro.perfil) {
    case 'biologico':
    case 'paleontologico':
      return <DatosEspecimen fosil={registro.perfil === 'paleontologico'} />;
    case 'geologico':
      return <DatosGeologicos />;
    case 'cultural':
      return <DatosCulturales />;
  }
}

function Lugar({ numero }: { numero: string }) {
  return (
    <Seccion numero={numero} titulo="Lugar" subtitulo="Localidad y coordenadas">
      <CampoPais rutaNombre={['dwc', 'country']} rutaCodigo={['dwc', 'countryCode']} />
      <Dos>
        <CampoTexto ruta={['dwc', 'stateProvince']} />
        <CampoTexto ruta={['dwc', 'county']} />
      </Dos>
      <CampoTexto ruta={['dwc', 'locality']} />
      <Dos>
        <CampoNumero ruta={['dwc', 'decimalLatitude']} />
        <CampoNumero ruta={['dwc', 'decimalLongitude']} />
      </Dos>
      <CampoNumero ruta={['dwc', 'coordinateUncertaintyInMeters']} />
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

function DatosEspecimen({ fosil }: { fosil: boolean }) {
  return (
    <div className="space-y-4">
      <Seccion numero="01" titulo="Identificación taxonómica" subtitulo="Darwin Core">
        <CampoTexto ruta={['dwc', 'scientificName']} obligatorio />
        <Dos>
          <CampoSeleccion ruta={['dwc', 'kingdom']} opciones={OPC_REINO} obligatorio={!fosil} />
          <CampoSeleccion ruta={['dwc', 'taxonRank']} opciones={OPC_RANGO} />
        </Dos>
        <Dos>
          <CampoTexto ruta={['dwc', 'class']} />
          <CampoTexto ruta={['dwc', 'order']} />
        </Dos>
        <Dos>
          <CampoTexto ruta={['dwc', 'family']} />
          <CampoTexto ruta={['dwc', 'genus']} />
        </Dos>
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
