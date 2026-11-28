import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { App } from './App';
import { content, setSiteLocale } from './content';
import { LOCALES, LOCALE_INFO, ui, type Locale } from './i18n';

/**
 * Usado solo en el build para generar el HTML estático (prerender), una vez por idioma (ADR-023).
 * Devuelve el HTML y los textos de ese idioma para el <head> (título, descripción, og:locale).
 */
export function render(l: Locale) {
  setSiteLocale(l);
  const html = renderToString(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  return { html, content, ui, info: LOCALE_INFO[l] };
}

export { LOCALES, LOCALE_INFO };
