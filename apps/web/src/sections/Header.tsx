import { useState } from 'react';
import { content, NAV_ITEMS } from '../content';
import { Logo } from '../components/Logo';

/** Encabezado: fondo verde bosque, enlaces claros, hover dorado (identidad visual, sección 4). */
export function Header() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <header className="sticky top-0 z-40 bg-primary text-text-on-dark">
      {/* Contenedor propio, más ancho que el de las secciones (max-w-6xl = 1152 px): con 7 enlaces,
          "Acceso clientes" y el botón de contacto el contenido no entra en 1152 px (CI, 11/11/2026). */}
      <div className="mx-auto flex h-16 w-full max-w-[96rem] items-center justify-between gap-4 px-4 sm:px-6">
        <a href="#inicio" className="shrink-0" aria-label={`${content.brand.name}, ir al inicio`}>
          <Logo variant="blanco" alt="" className="h-11 w-auto" />
        </a>

        <nav aria-label="Principal" className="hidden xl:block">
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
          {open ? 'Cerrar' : 'Menú'}
        </button>
      </div>

      {open && (
        <nav id="menu-movil" aria-label="Principal (móvil)" className="border-t border-text-on-dark/20 px-4 pb-4 xl:hidden">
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
      title="El portal de propietarios estará disponible próximamente"
    >
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="5" y="11" width="14" height="10" rx="2" />
        <path d="M8 11V7a4 4 0 0 1 8 0v4" />
      </svg>
      Acceso clientes
      <span className="rounded-sm bg-text-on-dark/15 px-1.5 py-0.5 text-xs font-semibold">Pronto</span>
    </span>
  );
}
