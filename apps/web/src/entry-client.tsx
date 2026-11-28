import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { App } from './App';
import { setSiteLocale } from './content';
import { localeFromPath } from './i18n';
import './styles.css';

// Idioma según la dirección (/en/, /pt/, /de/; el resto, español). Se fija ANTES de renderizar para
// que la hidratación coincida con el HTML prerenderizado de esa página.
setSiteLocale(localeFromPath(window.location.pathname));

const root = document.getElementById('root')!;
const app = (
  <StrictMode>
    <App />
  </StrictMode>
);

// En producción el HTML viene prerenderizado: se hidrata. En desarrollo se monta.
if (root.hasChildNodes()) hydrateRoot(root, app);
else createRoot(root).render(app);
