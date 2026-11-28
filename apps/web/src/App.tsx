import { useState } from 'react';
import type { LatLng } from './api';
import { Header } from './sections/Header';
import { Hero } from './sections/Hero';
import { Bitacora, Complementary, Faq, Footer, ProvisionalBanner, Services, Testimonials, Transparency } from './sections/InfoSections';
import { Coverage } from './sections/Coverage';
import { Quoter, type QuoteSelection } from './sections/Quoter';
import { Contact } from './sections/Contact';
import { WhatsAppButton } from './components/WhatsAppButton';
import { content } from './content';
import { ui } from './i18n';

/** Landing de una página (Plan Etapa 1, sección 4.1). Estado compartido: mapa → cotizador → contacto. */
export function App() {
  const [point, setPoint] = useState<LatLng | null>(null);
  const [selection, setSelection] = useState<QuoteSelection>({
    propertyTypeCode: null,
    serviceLevel: null,
    simulation: null,
  });

  return (
    <>
      <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-surface focus:p-3">
        {ui.skipLink}
      </a>
      <ProvisionalBanner />
      <Header />
      <main id="contenido">
        <Hero />
        <Services />
        <Complementary />
        <Bitacora />
        <Transparency />
        <Coverage
          interactive={content.showQuoter}
          point={point}
          onPointChange={(p) => {
            setPoint(p);
            setSelection((s) => ({ ...s, simulation: null }));
          }}
        />
        {/* Oculto por defecto (Panel → Ajustes → "Mostrar cotizador"). */}
        {content.showQuoter && <Quoter point={point} selection={selection} onSelectionChange={setSelection} />}
        <Testimonials />
        <Faq />
        <Contact selection={selection} />
      </main>
      <Footer />
      <WhatsAppButton />
    </>
  );
}
