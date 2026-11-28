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
    // Con errores: se guarda todo lo demás, sin los campos inválidos (que siguen
    // visibles y marcados en pantalla para corregirlos).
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
      setEstado(v.ok ? 'guardado' : 'con-errores');
      if (v.ok) pendiente.current = undefined;
      // Si quedaron campos con error, se conserva la versión de pantalla (con lo que falta corregir).
      return v.ok ? guardado : r;
    } catch {
      setEstado('error');
      return undefined;
    }
  }, []);

  const programar = useCallback(
    (r: Registro) => {
      pendiente.current = r;
      setEstado('pendiente');
      // Validación inmediata para mostrar errores mientras se escribe.
      const v = validarBorrador(r);
      setErrores(v.ok ? [] : v.errores);
      clearTimeout(temporizador.current);
      temporizador.current = setTimeout(() => void persistir(r), 700);
    },
    [persistir],
  );

  // Al salir del paso: guardar lo pendiente.
  useEffect(
    () => () => {
      clearTimeout(temporizador.current);
      if (pendiente.current) void persistir(pendiente.current);
    },
    [persistir],
  );

  if (!registro) return <p className="text-center text-tinta/60">Cargando…</p>;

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
      const r = forzado ?? pendiente.current ?? registro;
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
  };

  return <ContextoEdicion.Provider value={edicion}>{children(edicion)}</ContextoEdicion.Provider>;
}

const TEXTO_ESTADO: Record<EstadoGuardado, string> = {
  guardado: '✓ Guardado en este dispositivo',
  pendiente: 'Guardando…',
  guardando: 'Guardando…',
  'con-errores': '⚠️ Guardado, excepto los campos marcados en rojo',
  error: '❌ No se pudo guardar',
};

export function IndicadorGuardado({ estado }: { estado: EstadoGuardado }) {
  return (
    <p
      role="status"
      aria-live="polite"
      className={`text-sm font-semibold ${estado === 'con-errores' || estado === 'error' ? 'text-coral' : 'text-tinta/60'}`}
    >
      {TEXTO_ESTADO[estado]}
    </p>
  );
}
