/**
 * Control centralizado de la instalación PWA:
 * intercepta `beforeinstallprompt` desde el arranque para evitar avisos
 * automáticos del navegador y ofrecer la instalación solo bajo demanda.
 */
import { useSyncExternalStore } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt(): Promise<void>;
}

export interface EstadoInstalacionPwa {
  puedeInstalar: boolean;
  instalada: boolean;
  esIOS: boolean;
}

let eventoPendiente: BeforeInstallPromptEvent | null = null;
let instalada = detectarInstalada();
let listenersIniciados = false;
const suscriptores = new Set<() => void>();
let snapshotActual: EstadoInstalacionPwa = crearSnapshot();

function detectarInstalada(): boolean {
  if (typeof window === 'undefined') return false;
  const standaloneMedia =
    typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches;
  const standaloneIOS = (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return standaloneMedia || standaloneIOS;
}

function detectarIOS(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

function crearSnapshot(): EstadoInstalacionPwa {
  return {
    puedeInstalar: eventoPendiente !== null && !instalada,
    instalada,
    esIOS: detectarIOS(),
  };
}

function notificar() {
  snapshotActual = crearSnapshot();
  for (const fn of suscriptores) fn();
}

export function iniciarControlInstalacionPwa() {
  if (listenersIniciados || typeof window === 'undefined') return;
  listenersIniciados = true;

  window.addEventListener('beforeinstallprompt', (ev) => {
    ev.preventDefault();
    eventoPendiente = ev as BeforeInstallPromptEvent;
    notificar();
  });

  window.addEventListener('appinstalled', () => {
    eventoPendiente = null;
    instalada = true;
    notificar();
  });

  if (typeof window.matchMedia === 'function') {
    const consulta = window.matchMedia('(display-mode: standalone)');
    consulta.addEventListener?.('change', (ev) => {
      if (ev.matches) {
        eventoPendiente = null;
        instalada = true;
        notificar();
      }
    });
  }
}

export async function solicitarInstalacionPwa(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  if (!eventoPendiente) return 'unavailable';
  const ev = eventoPendiente;
  await ev.prompt();
  const { outcome } = await ev.userChoice;
  eventoPendiente = null;
  if (outcome === 'accepted') {
    instalada = true;
  }
  notificar();
  return outcome;
}

function suscribir(callback: () => void) {
  iniciarControlInstalacionPwa();
  suscriptores.add(callback);
  return () => {
    suscriptores.delete(callback);
  };
}

function obtenerSnapshot(): EstadoInstalacionPwa {
  return snapshotActual;
}

export function useInstalacionPwa(): EstadoInstalacionPwa {
  return useSyncExternalStore(suscribir, obtenerSnapshot, obtenerSnapshot);
}
