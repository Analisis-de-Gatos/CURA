/**
 * Estado de edición de una pieza.
 * - Carga la pieza de la base local al abrir el paso.
 * - Cada cambio se valida como borrador y se GUARDA SOLO a los 700 ms.
 * - Si algo tiene formato incorrecto, no se guarda y se muestra el error junto al campo.
 * - Al salir del paso, se guarda lo pendiente.
 */
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ESQUEMAS_POR_PERFIL, validarBorrador, type ConfiguracionMuseo, type ErrorCampo, type Registro,
} from '../../schema/index.ts';
import { guardarRegistro, obtenerRegistro } from '../../db/database.ts';
import { SEMILLAS, conValor, leer, sinCamposInvalidos, type RutaCampo } from './rutas.ts';

export type EstadoGuardado = 'guardado' | 'pendiente' | 'guardando' | 'con-errores' | 'error';

export interface Edicion {
  registro: Registro;
  config: ConfiguracionMuseo;
  esquema: (typeof ESQUEMAS_POR_PERFIL)[keyof typeof ESQUEMAS_POR_PERFIL]['borrador'];
  errores: ErrorCampo[];
  estado: EstadoGuardado;
  valor: (ruta: RutaCampo) => unknown;
  cambiar: (ruta: RutaCampo, valor: unknown) => void;
  /** Cambia varias rutas a la vez (un solo guardado). */
  cambiarVarios: (cambios: readonly [RutaCampo, unknown][]) => void;
  /** Guarda ya lo pendiente y, opcionalmente, imágenes nuevas. Devuelve el registro guardado. */
  guardarAhora: (nuevasImagenes?: { archivoId: string; file: Blob }[], registroForzado?: Registro) => Promise<Registro | undefined>;
  errorDe: (ruta: RutaCampo) => string | undefined;
  /** Vuelve a leer la pieza de la base (tras cambios hechos fuera del editor). */
  recargar: () => Promise<void>;
  /** Muestra u oculta las etiquetas técnicas (dwc:, dc:, catalogNumber) junto a los campos. */
  mostrarCodigosTecnicos: boolean;
  setMostrarCodigosTecnicos: (valor: boolean) => void;
}

const CLAVE_CODIGOS_TECNICOS = 'museo:mostrarCodigosTecnicos';
const borradoresRecienCreados = new Set<string>();

/** Marca un borrador recién creado desde el botón «+ Registrar pieza» para limpiar borradores vacíos sin tocar. */
export function marcarBorradorRecienCreado(id: string): void {
  borradoresRecienCreados.add(id);
}

export function esBorradorRecienCreado(id: string): boolean {
  return borradoresRecienCreados.has(id);
}

export function desmarcarBorradorRecienCreado(id: string): void {
  borradoresRecienCreados.delete(id);
}

function leerPreferenciaCodigos(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(CLAVE_CODIGOS_TECNICOS) === '1';
  } catch {
    return false;
  }
}

const ContextoEdicion = createContext<Edicion | null>(null);

export function useEdicionActual(): Edicion {
  const e = useContext(ContextoEdicion);
  if (!e) throw new Error('useEdicionActual debe usarse dentro de <ProveedorEdicion>.');
  return e;
}

export function ProveedorEdicion({ id, config, children }: { id: string; config: ConfiguracionMuseo; children: (e: Edicion) => ReactNode }) {
  const [registro, setRegistro] = useState<Registro>();
  const [errores, setErrores] = useState<ErrorCampo[]>([]);
  const [estado, setEstado] = useState<EstadoGuardado>('guardado');
  const [mostrarCodigosTecnicos, setMostrarCodigosTecnicosEstado] = useState<boolean>(leerPreferenciaCodigos);
  const setMostrarCodigosTecnicos = useCallback((valor: boolean) => {
    setMostrarCodigosTecnicosEstado(valor);
    try {
      if (typeof localStorage !== 'undefined') {
        if (valor) localStorage.setItem(CLAVE_CODIGOS_TECNICOS, '1');
        else localStorage.removeItem(CLAVE_CODIGOS_TECNICOS);
      }
    } catch {
      // Ignorar si el almacenamiento local no está disponible.
    }
  }, []);
  const pendiente = useRef<Registro | undefined>(undefined);
  /** Última versión del registro, actualizada al instante (varios cambios seguidos no se pisan). */
  const ultimo = useRef<Registro | undefined>(undefined);
  const temporizador = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    let vigente = true;
    void obtenerRegistro(id).then((r) => {
      if (!vigente) return;
      ultimo.current = r;
      setRegistro(r);
    });
    return () => {
      vigente = false;
    };
  }, [id]);

  const persistir = useCallback(async (r: Registro, imagenes?: { archivoId: string; file: Blob }[]) => {
    const v = validarBorrador(r);
    const guardable = v.ok
      ? r
      : sinCamposInvalidos(r, (x) => {
          const vx = validarBorrador(x);
          return { ok: vx.ok, rutasConError: vx.ok ? [] : vx.errores.map((e) => e.ruta) };
        });
    setErrores(v.ok ? [] : v.errores);
    if (!guardable) {
      setEstado('error');
      return undefined;
    }
    setEstado('guardando');
    try {
      await guardarRegistro(guardable, imagenes);
      const guardado = await obtenerRegistro(r.id);
      if (pendiente.current === r || !pendiente.current) {
        if (v.ok) pendiente.current = undefined;
        setEstado(v.ok ? 'guardado' : 'con-errores');
      }
      return v.ok ? guardado : r;
    } catch {
      setEstado('error');
      return undefined;
    }
  }, []);

  const programar = useCallback(
    (r: Registro) => {
      desmarcarBorradorRecienCreado(r.id);
      pendiente.current = r;
      setEstado('pendiente');
      const v = validarBorrador(r);
      setErrores(v.ok ? [] : v.errores);
      clearTimeout(temporizador.current);
      temporizador.current = setTimeout(() => void persistir(r), 300);
    },
    [persistir],
  );

  useEffect(() => {
    const guardarSiPendiente = () => {
      if (!pendiente.current) return;
      clearTimeout(temporizador.current);
      void persistir(pendiente.current);
    };
    const alCambiarVisibilidad = () => {
      if (document.visibilityState === 'hidden') guardarSiPendiente();
    };
    window.addEventListener('pagehide', guardarSiPendiente);
    window.addEventListener('beforeunload', guardarSiPendiente);
    document.addEventListener('visibilitychange', alCambiarVisibilidad);
    return () => {
      window.removeEventListener('pagehide', guardarSiPendiente);
      window.removeEventListener('beforeunload', guardarSiPendiente);
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
      clearTimeout(temporizador.current);
      if (pendiente.current) void persistir(pendiente.current);
    };
  }, [persistir]);

  if (!registro) {
    return <p className="py-6 text-center font-mono text-xs uppercase tracking-[0.12em] text-tinta-suave">Cargando ficha…</p>;
  }

  const aplicar = (cambios: readonly [RutaCampo, unknown][]) => {
    let r = ultimo.current ?? registro;
    for (const [ruta, v] of cambios) r = conValor(r, ruta, v, SEMILLAS);
    ultimo.current = r;
    setRegistro(r);
    programar(r);
  };

  const edicion: Edicion = {
    registro,
    config,
    esquema: ESQUEMAS_POR_PERFIL[registro.perfil].borrador,
    errores,
    estado,
    valor: (ruta) => leer(registro, ruta),
    cambiar: (ruta, v) => aplicar([[ruta, v]]),
    cambiarVarios: aplicar,
    guardarAhora: async (imagenes, forzado) => {
      clearTimeout(temporizador.current);
      const r = forzado ?? pendiente.current ?? ultimo.current ?? registro;
      if (imagenes?.length || forzado || pendiente.current) {
        desmarcarBorradorRecienCreado(r.id);
      }
      const guardado = await persistir(r, imagenes);
      if (guardado) {
        ultimo.current = guardado;
        setRegistro(guardado);
      }
      return guardado;
    },
    errorDe: (ruta) => errores.find((e) => e.ruta === ruta.join('.'))?.mensaje,
    recargar: async () => {
      const r = await obtenerRegistro(id);
      if (r) {
        ultimo.current = r;
        setRegistro(r);
      }
    },
    mostrarCodigosTecnicos,
    setMostrarCodigosTecnicos,
  };

  return <ContextoEdicion.Provider value={edicion}>{children(edicion)}</ContextoEdicion.Provider>;
}

const INFO_ESTADO: Record<EstadoGuardado, { texto: string; clase: string; punto: string }> = {
  guardado: {
    texto: 'Guardado en este dispositivo',
    clase: 'border-herbario-borde bg-herbario-claro/65 text-herbario',
    punto: 'bg-herbario',
  },
  pendiente: {
    texto: 'Cambios pendientes…',
    clase: 'border-ambar-borde bg-ambar-claro/80 text-ambar-tinta',
    punto: 'bg-ambar',
  },
  guardando: {
    texto: 'Guardando en este dispositivo…',
    clase: 'border-ambar-borde bg-ambar-claro/80 text-ambar-tinta',
    punto: 'bg-ambar',
  },
  'con-errores': {
    texto: 'Guardado parcial · corrige los campos marcados',
    clase: 'border-terracota-borde bg-terracota-claro text-terracota',
    punto: 'bg-terracota',
  },
  error: {
    texto: 'No se pudo guardar en el dispositivo',
    clase: 'border-terracota-borde bg-terracota-claro text-terracota',
    punto: 'bg-terracota',
  },
};

export function IndicadorGuardado({ estado, derecha }: { estado: EstadoGuardado; derecha?: ReactNode }) {
  const info = INFO_ESTADO[estado];
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p
        role="status"
        aria-live="polite"
        className={`inline-flex items-center gap-2 rounded border px-2.5 py-1 font-mono text-[11px] font-medium transition-colors duration-200 ${info.clase}`}
      >
        <span aria-hidden className={`size-1.5 rounded-full ${info.punto}`} />
        {info.texto}
      </p>
      {derecha}
    </div>
  );
}
