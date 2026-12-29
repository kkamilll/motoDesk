import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { ApiError } from './api/client';
import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource-variable/jetbrains-mono';
import './index.css';
import './dark.css';
import { appUrl } from './paths';
import { initTheme } from './theme';

initTheme();

// Błędy akcji są już pokazywane jako toast w WorkshopContext - nie zaśmiecaj konsoli
// "Uncaught (in promise)" dla wywołań typu `void updateOrder(...)` bez własnego catch.
window.addEventListener('unhandledrejection', (event) => {
  if (event.reason instanceof ApiError && event.reason.handled) {
    event.preventDefault();
  }
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

// PWA: rejestracja service workera tylko w wersji produkcyjnej (w trybie dev przeszkadzałby w HMR)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(appUrl('/sw.js')).catch(() => undefined);
  });
}
