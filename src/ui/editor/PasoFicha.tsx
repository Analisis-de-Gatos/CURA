/**
 * Paso 2 · Ficha: copiar lo que dice la ficha TAL CUAL, con la foto a la vista.
 * Aquí no se corrige nada: eso es el paso 3. Así se conserva el original.
 */
import { useEffect, useState } from 'react';
import { obtenerOriginal } from '../../db/database.ts';
import { Aviso, Tarjeta } from '../componentes/basicos.tsx';
import { CampoSeleccion, CampoSiNo, CampoTexto } from './campos.tsx';
import { useEdicionActual } from './edicion.tsx';
import { OPC_FORMA_INGRESO, OPC_FUENTE, OPC_METODO } from './opciones.ts';

export function PasoFicha() {
  const e = useEdicionActual();
  const r = e.registro;
  const fichas = r.archivos.filter((a) => a.rol === 'ficha' || a.rol === 'etiqueta' || a.rol === 'libro_catalogo');

  return (
    <div className="space-y-5">
      <p className="text-tinta/80">
        Copia la ficha <strong>tal cual</strong>, con sus abreviaturas y errores. No corrijas nada aquí: eso se hace en el paso siguiente, y así el original queda guardado.
      </p>

      {fichas.length === 0 ? (
        <Aviso tipo="alerta" titulo="No hay foto de la ficha">
          Si tienes la ficha en papel, fotografíala en el paso «Fotos». Ayuda a revisar la transcripción y es la prueba de dónde salen los datos.
        </Aviso>
      ) : (
        <div className="space-y-3">
          {fichas.map((a) => <ImagenGrande key={a.id} archivoId={a.id} titulo={a.nombreOriginal} />)}
        </div>
      )}

      <Tarjeta className="space-y-4">
        <CampoTexto ruta={['numeroCatalogo']} obligatorio />
        <CampoTexto ruta={['procedencia', 'transcripcion']} largo placeholder="Escribe aquí todo lo que dice la ficha…" />
      </Tarjeta>

      <Tarjeta className="space-y-4">
        <h2 className="text-lg font-bold">Tal como aparece en la ficha</h2>
        {(r.perfil === 'biologico' || r.perfil === 'paleontologico') && (
          <>
            <CampoTexto ruta={['dwc', 'verbatimIdentification']} etiqueta="Nombre (tal como aparece)" />
            <CampoTexto ruta={['dwc', 'verbatimEventDate']} />
            <CampoTexto ruta={['dwc', 'verbatimLocality']} />
            <CampoTexto ruta={['dwc', 'verbatimCoordinates']} />
            <CampoTexto ruta={['dwc', 'recordNumber']} />
          </>
        )}
        {r.perfil === 'geologico' && (
          <>
            <CampoTexto ruta={['dwc', 'verbatimEventDate']} />
            <CampoTexto ruta={['dwc', 'verbatimLocality']} />
          </>
        )}
        {r.perfil === 'cultural' && <CampoTexto ruta={['dc', 'fechaVerbatim']} />}
      </Tarjeta>

      <Tarjeta className="space-y-4">
        <h2 className="text-lg font-bold">De dónde salen los datos</h2>
        <CampoSeleccion ruta={['procedencia', 'fuente']} opciones={OPC_FUENTE} />
        <CampoSeleccion ruta={['procedencia', 'metodo']} opciones={OPC_METODO} />
        <CampoTexto ruta={['procedencia', 'referenciaFuente']} />
        <CampoTexto ruta={['procedencia', 'transcritoPor', 'nombre']} etiqueta="Transcrito por" />
      </Tarjeta>

      <Tarjeta className="space-y-4">
        <h2 className="text-lg font-bold">Cómo llegó la pieza al museo</h2>
        <CampoSeleccion ruta={['ingreso', 'forma']} opciones={OPC_FORMA_INGRESO} />
        <CampoTexto ruta={['ingreso', 'fechaVerbatim']} />
        <CampoTexto ruta={['ingreso', 'procedenteDe', 'nombre']} etiqueta="Procedente de (donante, vendedor, institución)" />
        {Boolean(r.ingreso?.procedenteDe) && <CampoSiNo ruta={['ingreso', 'publicarProcedente']} />}
      </Tarjeta>
    </div>
  );
}

function ImagenGrande({ archivoId, titulo }: { archivoId: string; titulo: string }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    let creada: string | undefined;
    let vigente = true;
    void obtenerOriginal(archivoId).then((b) => {
      if (b && vigente) {
        creada = URL.createObjectURL(b);
        setUrl(creada);
      }
    });
    return () => {
      vigente = false;
      if (creada) URL.revokeObjectURL(creada);
    };
  }, [archivoId]);
  if (!url) return null;
  return (
    <a href={url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-2xl bg-white ring-1 ring-tinta/10">
      <img src={url} alt={`Ficha: ${titulo}`} className="max-h-[60vh] w-full object-contain" />
      <span className="block p-2 text-center text-sm text-tinta/60">Toca la imagen para verla a pantalla completa</span>
    </a>
  );
}
