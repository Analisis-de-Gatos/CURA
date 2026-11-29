/**
 * Pantalla «Museo»: copias de seguridad portátiles, muestras reales de demostración
 * y configuración institucional local.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { ETIQUETAS_PERFIL, type ConfiguracionMuseo } from '../../schema/index.ts';
import { exportarRespaldoCompleto } from '../../db/backup.ts';
import { eliminarRegistro, guardarConfiguracionMuseo, listarRegistros } from '../../db/database.ts';
import { descargarBlob } from '../../export/zipBuilder.ts';
import { Aviso, Boton, Encabezado, Tarjeta } from '../componentes/basicos.tsx';
import { ModalNuevaColeccion } from '../componentes/ModalNuevaColeccion.tsx';
import { CargarMuestras } from '../componentes/Muestras.tsx';
import { RestaurarRespaldo } from '../componentes/RestaurarRespaldo.tsx';
import { solicitarInstalacionPwa, useInstalacionPwa } from '../pwa-instalacion.ts';
import { fechaRelativa } from '../utilidades.ts';
import { PrimerUso } from './PrimerUso.tsx';

const CLAVE_ULTIMO_RESPALDO = 'ultimoRespaldo';

export function Museo({ config }: { config: ConfiguracionMuseo }) {
  return (
    <div className="space-y-8">
      <Encabezado titulo="Museo y respaldos">
        Configuración local del gabinete ({config.institucion.codigo}), colecciones, copias de seguridad portátiles y muestras de demostración.
      </Encabezado>

      <Respaldo config={config} />

      <ColeccionesMuseo config={config} />

      <section className="space-y-3">
        <div>
          <h2 className="font-serif text-2xl font-medium text-tinta">Piezas de demostración</h2>
          <p className="mt-1 text-sm text-tinta-suave">
            Muestras reales de biodiversidad y pintura venezolana para enseñar o evaluar el flujo completo.
          </p>
        </div>
        <CargarMuestras />
      </section>

      <section className="space-y-3">
        <h2 className="font-serif text-2xl font-medium text-tinta">Datos del museo</h2>
        <PrimerUso configuracionActual={config} />
      </section>

      <InstalarApp />
    </div>
  );
}

function ColeccionesMuseo({ config }: { config: ConfiguracionMuseo }) {
  const registros = useLiveQuery(() => listarRegistros(), [], []);
  const [confirmandoCodigo, setConfirmandoCodigo] = useState<string | null>(null);
  const [modalNuevaAbierto, setModalNuevaAbierto] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: 'exito' | 'error'; texto: string }>();

  const registrosPorCodigo = new Map<string, string[]>();
  for (const r of registros) {
    const cod = r.coleccion?.codigo?.trim().toUpperCase();
    if (cod) {
      const lista = registrosPorCodigo.get(cod);
      if (lista) lista.push(r.id);
      else registrosPorCodigo.set(cod, [r.id]);
    }
  }

  async function quitarColeccion(codigo: string, nombre: string, borrarPiezas: boolean) {
    setEliminando(true);
    setMensaje(undefined);
    try {
      const idsABorrar = borrarPiezas
        ? (registrosPorCodigo.get(codigo.trim().toUpperCase()) ?? [])
        : [];
      for (const id of idsABorrar) {
        await eliminarRegistro(id);
      }
      const restantes = config.colecciones.filter(
        (c) => c.codigo.toUpperCase() !== codigo.toUpperCase(),
      );
      await guardarConfiguracionMuseo({
        ...config,
        colecciones: restantes,
        modificado: new Date().toISOString(),
      });
      setConfirmandoCodigo(null);
      setMensaje({
        tipo: 'exito',
        texto:
          borrarPiezas && idsABorrar.length > 0
            ? `Colección «${nombre}» (${codigo}) quitada y ${idsABorrar.length} ${idsABorrar.length === 1 ? 'pieza eliminada' : 'piezas eliminadas'}.`
            : `Colección «${nombre}» (${codigo}) quitada del museo. Las piezas ya registradas se conservan intactas.`,
      });
    } catch (e) {
      setMensaje({
        tipo: 'error',
        texto: e instanceof Error ? e.message : 'No se pudo quitar la colección.',
      });
    } finally {
      setEliminando(false);
    }
  }

  return (
    <Tarjeta className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borde pb-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-serif text-xl font-medium text-tinta">Colecciones del museo</h2>
          <span className="rounded-full border border-borde bg-papel px-2.5 py-0.5 font-mono text-[11px] font-semibold text-tinta-suave">
            {config.colecciones.length} {config.colecciones.length === 1 ? 'colección' : 'colecciones'}
          </span>
        </div>
        <Boton
          variante="secundario"
          className="min-h-10 px-3.5 text-xs"
          onClick={() => {
            setMensaje(undefined);
            setModalNuevaAbierto(true);
          }}
        >
          + Nueva colección
        </Boton>
      </div>

      <p className="text-sm leading-relaxed text-tinta-suave">
        Añade nuevas colecciones o quita las que ya no uses. Al quitar una con piezas registradas, podrás elegir entre <strong className="text-tinta">conservarlas</strong> o <strong className="text-tinta">borrarlas</strong> junto con la colección.
      </p>

      {config.colecciones.length === 0 ? (
        <p className="rounded-lg border border-dashed border-borde bg-papel/60 px-4 py-3 text-sm text-tinta-suave">
          No hay colecciones configuradas en este museo todavía. Pulsa «+ Nueva colección» para crear la primera.
        </p>
      ) : (
        <ul className="space-y-2.5">
          {config.colecciones.map((c) => {
            const totalPiezas = registrosPorCodigo.get(c.codigo.trim().toUpperCase())?.length ?? 0;
            const confirmando = confirmandoCodigo === c.codigo;
            const perfil = c.perfilPredeterminado ?? 'biologico';
            return (
              <li
                key={c.codigo}
                className="flex flex-col gap-3 rounded-lg border border-borde bg-papel/65 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-tinta">{c.nombre}</span>
                    <span className="rounded bg-archivo px-1.5 py-0.5 font-mono text-[11px] font-semibold text-tinta-suave">
                      {c.codigo}
                    </span>
                  </div>
                  <p className="text-xs text-tinta-suave">
                    {ETIQUETAS_PERFIL[perfil]} · {totalPiezas} {totalPiezas === 1 ? 'pieza' : 'piezas'}
                  </p>
                </div>

                {confirmando ? (
                  <div className="flex flex-col items-start gap-2 sm:items-end">
                    <span className="text-xs font-medium text-terracota">
                      {totalPiezas > 0
                        ? `Tiene ${totalPiezas} ${totalPiezas === 1 ? 'pieza registrada' : 'piezas registradas'}. ¿Qué deseas hacer?`
                        : '¿Quitar colección?'}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      {totalPiezas > 0 ? (
                        <>
                          <Boton
                            variante="secundario"
                            className="min-h-9 px-3 text-xs"
                            disabled={eliminando}
                            onClick={() => void quitarColeccion(c.codigo, c.nombre, false)}
                          >
                            {eliminando ? 'Quitando…' : 'Solo quitar colección'}
                          </Boton>
                          <Boton
                            variante="peligro"
                            className="min-h-9 px-3 text-xs"
                            disabled={eliminando}
                            onClick={() => void quitarColeccion(c.codigo, c.nombre, true)}
                          >
                            {eliminando
                              ? 'Eliminando…'
                              : `Quitar y borrar ${totalPiezas === 1 ? 'pieza' : `${totalPiezas} piezas`}`}
                          </Boton>
                        </>
                      ) : (
                        <Boton
                          variante="peligro"
                          className="min-h-9 px-3 text-xs"
                          disabled={eliminando}
                          onClick={() => void quitarColeccion(c.codigo, c.nombre, false)}
                        >
                          {eliminando ? 'Quitando…' : 'Sí, quitar'}
                        </Boton>
                      )}
                      <Boton
                        variante="enlace"
                        className="min-h-9 px-2 text-xs"
                        disabled={eliminando}
                        onClick={() => setConfirmandoCodigo(null)}
                      >
                        Cancelar
                      </Boton>
                    </div>
                  </div>
                ) : (
                  <Boton
                    variante="peligro"
                    className="min-h-9 shrink-0 px-3 text-xs sm:w-auto"
                    onClick={() => {
                      setMensaje(undefined);
                      setConfirmandoCodigo(c.codigo);
                    }}
                  >
                    Quitar colección
                  </Boton>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}

      <ModalNuevaColeccion
        abierto={modalNuevaAbierto}
        config={config}
        onCerrar={() => setModalNuevaAbierto(false)}
        onCreada={(nueva) => {
          setModalNuevaAbierto(false);
          setMensaje({
            tipo: 'exito',
            texto: `Colección «${nueva.nombre}» (${nueva.codigo}) añadida al museo.`,
          });
        }}
      />
    </Tarjeta>
  );
}

function Respaldo({ config }: { config: ConfiguracionMuseo }) {
  const [ultimo, setUltimo] = useState(() => localStorage.getItem(CLAVE_ULTIMO_RESPALDO));
  const [trabajando, setTrabajando] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: 'exito' | 'error' | 'alerta'; texto: string }>();

  async function descargar() {
    setTrabajando(true);
    setMensaje(undefined);
    try {
      const blob = await exportarRespaldoCompleto();
      const ahora = new Date().toISOString();
      descargarBlob(blob, `respaldo_${config.institucion.codigo}_${ahora.slice(0, 10)}.zip`);
      localStorage.setItem(CLAVE_ULTIMO_RESPALDO, ahora);
      setUltimo(ahora);
      setMensaje({
        tipo: 'exito',
        texto: 'Respaldo descargado. Guárdalo fuera de este dispositivo (memoria USB, correo o disco externo).',
      });
    } catch (e) {
      setMensaje({ tipo: 'error', texto: e instanceof Error ? e.message : 'No se pudo crear el respaldo.' });
    } finally {
      setTrabajando(false);
    }
  }

  return (
    <Tarjeta className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borde pb-2.5">
        <h2 className="font-serif text-xl font-medium text-tinta">Copia de seguridad portátil</h2>
        <span
          className={`rounded-full border px-2.5 py-1 font-mono text-[11px] font-semibold ${
            ultimo
              ? 'border-herbario-borde bg-herbario-claro text-herbario'
              : 'border-ambar-borde bg-ambar-claro text-ambar-tinta'
          }`}
        >
          {ultimo ? `Último respaldo: ${fechaRelativa(ultimo)}` : 'Sin respaldo todavía'}
        </span>
      </div>

      <p className="text-sm leading-relaxed text-tinta-suave">
        Todos los registros y fotos viven <strong className="text-tinta">únicamente en este navegador</strong>. Si se borran los datos del navegador o cambias de equipo, se pierden. Descarga un respaldo <code className="font-mono text-xs text-tinta">.zip</code> al cerrar cada jornada.
      </p>

      <Boton className="w-full sm:w-auto" disabled={trabajando} onClick={() => void descargar()}>
        {trabajando ? 'Generando respaldo…' : 'Descargar respaldo completo (.zip)'}
      </Boton>

      <details className="acordeon-gabinete group rounded-xl border border-borde bg-papel/75">
        <summary className="flex min-h-11 cursor-pointer items-center gap-2 px-3.5 py-2 text-sm font-semibold text-tinta">
          <span aria-hidden className="font-mono text-xs text-herbario transition-transform duration-200 group-open:rotate-90">
            ›
          </span>
          <span>Restaurar un respaldo desde archivo .zip</span>
        </summary>
        <div className="border-t border-borde p-4">
          <RestaurarRespaldo />
        </div>
      </details>

      {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}
    </Tarjeta>
  );
}

function InstalarApp() {
  const { puedeInstalar, instalada, esIOS } = useInstalacionPwa();
  const [instalando, setInstalando] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: 'exito' | 'info'; texto: string }>();

  async function instalar() {
    setInstalando(true);
    setMensaje(undefined);
    try {
      const resultado = await solicitarInstalacionPwa();
      if (resultado === 'accepted') {
        setMensaje({
          tipo: 'exito',
          texto: 'CURA se instaló en este dispositivo. Ahora puedes abrirla desde tu pantalla de inicio incluso sin conexión.',
        });
      } else if (resultado === 'dismissed') {
        setMensaje({
          tipo: 'info',
          texto: 'Instalación cancelada. Puedes volver a intentarlo desde aquí o desde el menú del navegador cuando quieras.',
        });
      }
    } finally {
      setInstalando(false);
    }
  }

  return (
    <Tarjeta className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borde pb-2.5">
        <h2 className="font-serif text-xl font-medium text-tinta">Instalar app</h2>
        <span
          className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
            instalada
              ? 'border-herbario-borde bg-herbario-claro text-herbario'
              : 'border-borde bg-papel text-tinta-suave'
          }`}
        >
          {instalada ? 'Instalada' : 'Aplicación web (PWA)'}
        </span>
      </div>

      <p className="text-sm leading-relaxed text-tinta-suave">
        Puedes añadir <strong className="text-tinta">CURA</strong> a la pantalla de inicio de tu teléfono o computadora para abrirla en pantalla completa y usarla sin conexión a internet.
      </p>

      {instalada ? (
        <p className="rounded-lg border border-herbario-borde bg-herbario-claro/60 px-3.5 py-2.5 text-sm text-herbario">
          Esta aplicación ya está instalada y funcionando en modo independiente en este dispositivo.
        </p>
      ) : puedeInstalar ? (
        <Boton className="w-full sm:w-auto" disabled={instalando} onClick={() => void instalar()}>
          {instalando ? 'Abriendo instalador…' : 'Instalar app'}
        </Boton>
      ) : esIOS ? (
        <p className="rounded-lg border border-borde bg-papel/75 px-3.5 py-2.5 text-sm leading-relaxed text-tinta-suave">
          En iPhone o iPad, abre el menú <strong className="text-tinta">Compartir</strong> de Safari y selecciona <strong className="text-tinta">Añadir a pantalla de inicio</strong>.
        </p>
      ) : (
        <p className="rounded-lg border border-borde bg-papel/75 px-3.5 py-2.5 text-sm leading-relaxed text-tinta-suave">
          Si deseas instalarla ahora, usa la opción <strong className="text-tinta">Instalar aplicación</strong> o <strong className="text-tinta">Añadir a pantalla de inicio</strong> en el menú de tu navegador.
        </p>
      )}

      {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}
    </Tarjeta>
  );
}
