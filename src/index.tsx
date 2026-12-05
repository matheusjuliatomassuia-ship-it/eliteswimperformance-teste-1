import '../index.css';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { setupPwa } from './pwa';

setupPwa(); // instalar na tela inicial (ver src/pwa.ts)

// Campos de número: rolar a página com o mouse em cima de um campo selecionado
// mudava o valor sem querer (ex.: 800 m virava 799). Ao rolar, o campo perde o foco.
document.addEventListener(
  'wheel',
  (event) => {
    const el = document.activeElement;
    if (el instanceof HTMLInputElement && el.type === 'number' && event.target === el) el.blur();
  },
  { passive: true },
);

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);