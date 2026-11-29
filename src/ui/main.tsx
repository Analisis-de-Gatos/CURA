import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import './estilos.css';
import { iniciarControlInstalacionPwa } from './pwa-instalacion.ts';

iniciarControlInstalacionPwa();

const raiz = document.getElementById('raiz');
if (!raiz) throw new Error('No se encontró el elemento #raiz.');
createRoot(raiz).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
