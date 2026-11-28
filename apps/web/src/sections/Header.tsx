import { useState } from 'react';
import { content, NAV_ITEMS } from '../content';
import { Logo } from '../components/Logo';
import { LOCALES, LOCALE_INFO, locale, ui } from '../i18n';

/** Encabezado: fondo verde bosque, enlaces claros, hover dorado (identidad visual, sección 4). */
export function Header() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <header className="sticky top-0 z-40 bg-primary text-text-on-dark">
      {/* Contenedor propio, más ancho que el de las secciones (max-w-6xl = 1152 px): con 7 enlaces,
          "Acceso clientes" y el botón de contacto el contenido no entra en 1152 px (CI, 11/11/2026). */}
      <div className="mx-auto flex h-16 w-full max-w-[96rem] items-center justify-between gap-4 px-4 sm:px-6">
        <a href="#inicio" className="shrink-0" aria-label={ui.header.homeAria(content.brand.name)}>
          <Logo variant="blanco" alt="" className="h-11 w-auto" />
        </a>

        <nav aria-label={ui.header.mainNavAria} className="hidden xl:block">
          <ul className="flex items-center gap-5 text-sm whitespace-nowrap">
            {NAV_ITEMS.map((item) => (
              <li key={item.href}>
                <a href={item.href} className="underline-offset-4 hover:text-accent hover:underline">
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="hidden items-center gap-3 xl:flex">
          {/* Con 7 enlaces en el menú no entra a 1280 px: "Acceso clientes" (deshabilitado, "Pronto")
              se muestra en el encabezado desde 2xl; en pantallas menores sigue en el menú móvil. */}
          <span className="hidden 2xl:contents">
            <ClientAccess />
          </span>
          <LanguageMenu />
          <a href="#contacto" className="btn bg-background whitespace-nowrap text-primary hover:bg-surface">
            {content.hero.cta}
          </a>
        </div>

        <button
          type="button"
          className="btn-on-dark xl:hidden"
          aria-expanded={open}
          aria-controls="menu-movil"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? ui.header.close : ui.header.menu}
        </button>
      </div>

      {open && (
        <nav id="menu-movil" aria-label={ui.header.mobileNavAria} className="border-t border-text-on-dark/20 px-4 pb-4 xl:hidden">
          <ul className="flex flex-col py-2">
            {NAV_ITEMS.map((item) => (
              <li key={item.href}>
                <a href={item.href} onClick={close} className="block py-3 text-base hover:text-accent">
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-3">
            <a href="#contacto" onClick={close} className="btn bg-background text-primary hover:bg-surface">
              {content.hero.cta}
            </a>
            <ClientAccess />
          </div>
          <LanguageLinks className="mt-4 flex flex-wrap gap-2" />
        </nav>
      )}
    </header>
  );
}

/** "Acceso Clientes": deshabilitado con leyenda hasta que exista el portal (P-12). */
function ClientAccess() {
  if (content.clientAccess === 'oculto') return null;
  return (
    <span
      className="btn-on-dark cursor-default whitespace-nowrap"
      aria-disabled="true"
      title={ui.header.clientAccessTitle}
    >
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="5" y="11" width="14" height="10" rx="2" />
        <path d="M8 11V7a4 4 0 0 1 8 0v4" />
      </svg>
      {ui.header.clientAccess}
      <span className="rounded-sm bg-text-on-dark/15 px-1.5 py-0.5 text-xs font-semibold">{ui.header.clientAccessSoon}</span>
    </span>
  );
}

/**
 * Enlaces a las versiones en otros idiomas (una dirección por idioma, ADR-023). Cada enlace lleva
 * lang y hrefLang; el idioma actual se marca con aria-current. Funcionan sin JavaScript.
 */
function LanguageLinks({ className }: { className?: string }) {
  return (
    <ul className={className} aria-label={ui.header.languageNavAria}>
      {LOCALES.map((l) => (
        <li key={l}>
          <a
            href={LOCALE_INFO[l].path}
            lang={LOCALE_INFO[l].htmlLang}
            hrefLang={LOCALE_INFO[l].htmlLang}
            aria-current={l === locale ? 'true' : undefined}
            className="block rounded-md border border-text-on-dark/30 px-3 py-2 text-sm hover:border-accent hover:text-accent aria-[current=true]:border-accent aria-[current=true]:font-bold"
          >
            {LOCALE_INFO[l].name}
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Selector compacto del encabezado: <details> nativo (teclado, lector de pantalla y sin JavaScript). */
function LanguageMenu() {
  return (
    <details className="relative">
      <summary
        className="flex min-h-11 cursor-pointer list-none items-center gap-1 rounded-md px-2 text-sm font-semibold uppercase hover:text-accent [&::-webkit-details-marker]:hidden"
      >
        {/* Nombre accesible = "Idioma: es": incluye el texto visible (WCAG 2.5.3, control por voz). */}
        <span className="sr-only">{ui.header.languageNavAria}: </span>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
        </svg>
        {locale}
      </summary>
      <div className="absolute right-0 z-50 mt-2 rounded-md bg-primary p-2 shadow-lg">
        <LanguageLinks className="flex flex-col gap-1 whitespace-nowrap" />
      </div>
    </details>
  );
}

