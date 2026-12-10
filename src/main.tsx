import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { runDaily } from './store/actions';
import { initStore } from './store/store';
import './styles/app.css';

const root = createRoot(document.getElementById('root')!);
root.render(<div className="loading">Opening your tracker…</div>);

initStore()
  .then(() => {
    runDaily();
    root.render(<StrictMode><App /></StrictMode>);
    registerOffline();
  })
  .catch((e) => {
    root.render(<div className="loading">Could not open storage on this device: {String(e)}</div>);
  });

/** Works offline after the first visit (production builds only). */
function registerOffline() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready).then((reg) => {
    const urls = performance.getEntriesByType('resource').map((e) => e.name).filter((u) => u.startsWith(location.origin));
    reg.active?.postMessage({ type: 'cache', urls: [...urls, location.href.split('#')[0]] });
  }).catch(() => { /* offline mode is a bonus; the app works without it */ });
}
