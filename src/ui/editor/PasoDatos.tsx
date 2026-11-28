/**
 * Paso 3 · Datos: ordenar la información en las casillas estándar de cada tipo de pieza.
 * Las fechas y el país se sugieren a partir de lo copiado en el paso 2.
 */
import type { ReactNode } from 'react';
import { Tarjeta } from '../componentes/basicos.tsx';
import {
  CampoFecha, CampoNumero, CampoPais, CampoSeleccion, CampoSiNo, CampoTexto, ListaConceptos, ListaDimensiones,
  ListaInscripciones, ListaPersonas, ListaTextos,
} from './campos.tsx';
import { useEdicionActual } from './edicion.tsx';
import { OPC_AMENAZA, OPC_BASIS, OPC_RANGO, OPC_REINO, OPC_SEXO, OPC_TIPO_MUESTRA } from './opciones.ts';

function Seccion({ titulo, children, abierta = true }: { titulo: string; children: ReactNode; abierta?: boolean }) {
  return (
    <Tarjeta className="p-0">
      <details open={abierta} className="group">
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between px-5 text-lg font-bold">
          {titulo}
          <span aria-hidden className="transition group-open:rotate-180">▾</span>
        </summary>
        <div className="space-y-4 px-5 pb-5">{children}</div>
      </details>
    </Tarjeta>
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

function Lugar() {
  return (
    <Seccion titulo="Lugar">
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

function Sensibilidad({ mostrarEspecie }: { mostrarEspecie: boolean }) {
  const { registro } = useEdicionActual();
  return (
    <Seccion titulo="Cuidado con datos delicados" abierta={false}>
      {mostrarEspecie && (
        <>
          <CampoSiNo ruta={['sensibilidad', 'especieAmenazada']} />
          {registro.sensibilidad.especieAmenazada && <CampoSeleccion ruta={['sensibilidad', 'categoriaAmenaza']} opciones={OPC_AMENAZA} />}
        </>
      )}
      <CampoSiNo ruta={['sensibilidad', 'restosHumanos']} />
      <CampoSiNo ruta={['sensibilidad', 'patrimonioIndigenaOComunitario']} />
      {registro.sensibilidad.patrimonioIndigenaOComunitario && <CampoSiNo ruta={['sensibilidad', 'consentimientoComunitario']} />}
    </Seccion>
  );
}

function DatosEspecimen({ fosil }: { fosil: boolean }) {
  return (
    <div className="space-y-4">
      <Seccion titulo="Qué es">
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
        <CampoFecha ruta={['dwc', 'dateIdentified']} />
        <CampoTexto ruta={['dwc', 'typeStatus']} />
      </Seccion>

      <Seccion titulo="Colecta">
        <ListaPersonas ruta={['dwc', 'recordedBy']} textoAgregar="Añadir recolector" />
        <CampoFecha ruta={['dwc', 'eventDate']} rutaVerbatim={['dwc', 'verbatimEventDate']} />
        <CampoTexto ruta={['dwc', 'habitat']} />
      </Seccion>

      <Lugar />

      {fosil && (
        <Seccion titulo="Contexto geológico">
          <CampoTexto ruta={['dwc', 'formation']} />
          <Dos>
            <CampoTexto ruta={['dwc', 'earliestPeriodOrLowestSystem']} />
            <CampoTexto ruta={['dwc', 'earliestEpochOrLowestSeries']} />
          </Dos>
        </Seccion>
      )}

      <Seccion titulo="La pieza" abierta={false}>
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

      <Sensibilidad mostrarEspecie={!fosil} />
    </div>
  );
}

function DatosGeologicos() {
  return (
    <div className="space-y-4">
      <Seccion titulo="Qué es">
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
      <Seccion titulo="Hallazgo">
        <ListaPersonas ruta={['dwc', 'recordedBy']} textoAgregar="Añadir recolector" />
        <CampoFecha ruta={['dwc', 'eventDate']} rutaVerbatim={['dwc', 'verbatimEventDate']} />
      </Seccion>
      <Lugar />
      <Sensibilidad mostrarEspecie={false} />
    </div>
  );
}

function DatosCulturales() {
  return (
    <div className="space-y-4">
      <Seccion titulo="Qué es">
        <CampoTexto ruta={['dc', 'type']} obligatorio />
        <CampoTexto ruta={['dc', 'title']} />
        <CampoTexto ruta={['dc', 'description']} largo obligatorio />
      </Seccion>
      <Seccion titulo="Quién, cuándo y dónde se hizo">
        <ListaPersonas ruta={['dc', 'creator']} textoAgregar="Añadir autor o fabricante" conAnios />
        <CampoFecha ruta={['dc', 'created']} rutaVerbatim={['dc', 'fechaVerbatim']} />
        <CampoTexto ruta={['dc', 'spatial', 'nombre']} etiqueta="Lugar de creación" />
      </Seccion>
      <Seccion titulo="Cómo es">
        <ListaConceptos ruta={['dc', 'medium']} textoAgregar="Añadir material" />
        <ListaTextos ruta={['dc', 'tecnicas']} textoAgregar="Añadir técnica" />
        <ListaDimensiones ruta={['dc', 'extent']} />
        <ListaInscripciones ruta={['dc', 'inscripciones']} />
        <CampoTexto ruta={['dc', 'estadoConservacion']} />
        <ListaTextos ruta={['dc', 'subject']} textoAgregar="Añadir palabra clave" />
      </Seccion>
      <Sensibilidad mostrarEspecie={false} />
    </div>
  );
}
