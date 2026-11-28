// Landing en 4 idiomas (ADR-023), de punta a punta: corre DESPUÉS de que admin.e2e publica (con las
// traducciones del seed y la portada traducida en el panel) y de recompilar la web con lo publicado,
// como en producción. Comprueba en cada idioma: lang, textos traducidos (fijos y del panel), SEO
// (canonical, hreflang, sitemap), selector de idioma, cotizador oculto, encabezado sin desborde y
// accesibilidad (axe) en escritorio y móvil.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const AXE_PATH = require.resolve('axe-core/axe.min.js');
const WEB_URL = process.env.WEB_URL ?? 'http://127.0.0.1:4173';
const SITE_URL = (process.env.SITE_URL ?? WEB_URL).replace(/\/$/, '');
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** Textos esperados por idioma: del seed (prisma/i18n), del panel (admin.e2e) y fijos (i18n.ts). */
const EXPECT = {
  es: { path: '/', lang: 'es', seo: 'Gestión y administración de propiedades en Uruguay', nav: 'Servicios', faqCat: 'Costos y contratación', name: 'Nombre y apellido', skip: 'Saltar al contenido' },
  en: { path: '/en/', lang: 'en', seo: 'Property management and administration in Uruguay', h1: 'Comprehensive property management in Uruguay', nav: 'Services', faqCat: 'Costs and contracts', name: 'Full name', skip: 'Skip to content' },
  pt: { path: '/pt/', lang: 'pt-BR', seo: 'Gestão e administração de imóveis no Uruguai', h1: 'Gestão completa e conservação patrimonial de imóveis no Uruguai', nav: 'Serviços', faqCat: 'Custos e contratação', name: 'Nome e sobrenome', skip: 'Pular para o conteúdo' },
  de: { path: '/de/', lang: 'de', seo: 'Immobilienverwaltung und -betreuung in Uruguay', h1: 'Umfassende Verwaltung und Werterhaltung von Immobilien in Uruguay', nav: 'Leistungen', faqCat: 'Kosten und Vertrag', name: 'Vor- und Nachname', skip: 'Zum Inhalt springen' },
};

const results = [];
async function step(name, fn) {
  try {
    await fn();
    results.push(`✔ ${name}`);
  } catch (e) {
    process.exitCode = 1;
    results.push(`✖ ${name}: ${e.message.split('\n').slice(0, 6).join(' ')}`);
  }
}
async function axe(page) {
  await page.addScriptTag({ path: AXE_PATH });
  return page.evaluate(async (tags) => {
    // eslint-disable-next-line no-undef
    const out = await axe.run(document, { runOnly: { type: 'tag', values: tags } });
    return out.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 2).join(' | ')}`);
  }, TAGS);
}

const browser = await chromium.launch();
try {
  for (const [l, e] of Object.entries(EXPECT)) {
    await step(`[${l}] ${e.path}: lang, textos traducidos, SEO (canonical, hreflang), cotizador oculto`, async () => {
      const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
      const page = await ctx.newPage();
      const errors = [];
      page.on('console', (m) => m.type() === 'error' && !/tile\.openstreetmap|ERR_/.test(m.text()) && errors.push(m.text()));
      const res = await page.goto(`${WEB_URL}${e.path}`, { waitUntil: 'networkidle' });
      assert.equal(res.status(), 200);
      assert.equal(await page.getAttribute('html', 'lang'), e.lang);
      assert.ok((await page.title()).startsWith(e.seo), `título: ${await page.title()}`);
      if (e.h1) assert.equal((await page.locator('h1').innerText()).trim(), e.h1);
      await page.getByRole('navigation', { name: /Principal|Main|Hauptnavigation/ }).getByRole('link', { name: e.nav, exact: true }).waitFor();
      await page.getByTestId('faq').getByRole('button', { name: e.faqCat }).waitFor();
      await page.getByLabel(e.name).waitFor();
      assert.equal(await page.locator('a.sr-only').first().innerText(), e.skip);
      // SEO: canonical propio y las 4 versiones + x-default.
      assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), `${SITE_URL}${e.path}`);
      const alt = await page.locator('link[rel="alternate"][hreflang]').evaluateAll((ls) => ls.map((x) => `${x.getAttribute('hreflang')}=${x.getAttribute('href')}`));
      assert.deepEqual(alt.sort(), [`de=${SITE_URL}/de/`, `en=${SITE_URL}/en/`, `es=${SITE_URL}/`, `pt-BR=${SITE_URL}/pt/`, `x-default=${SITE_URL}/`].sort());
      // Cotizador oculto en todos los idiomas.
      assert.equal(await page.locator('#cotizador, a[href="#cotizador"]').count(), 0);
      // Sin restos en español en las otras versiones (textos fijos de la interfaz).
      if (l !== 'es') {
        const body = await page.locator('body').innerText();
        // Frases que solo existen en español ("Enviar consulta" se escribe igual en portugués).
        for (const es of ['Saltar al contenido', 'Nombre y apellido', 'Mensaje (opcional)', 'Tipo de propiedad']) {
          assert.ok(!body.includes(es), `texto en español en ${e.path}: "${es}"`);
        }
      }
      assert.deepEqual(errors, [], 'sin errores de consola (hidratación)');
      await ctx.close();
    });

    await step(`[${l}] accesibilidad (axe) en escritorio y móvil, y encabezado sin desborde de 1024 a 1920 px`, async () => {
      const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, bypassCSP: true });
      const page = await ctx.newPage();
      await page.goto(`${WEB_URL}${e.path}`, { waitUntil: 'networkidle' });
      assert.deepEqual(await axe(page), [], 'escritorio');
      for (const width of [1024, 1280, 1366, 1440, 1536, 1920]) {
        await page.setViewportSize({ width, height: 900 });
        const r = await page.evaluate(() => {
          const row = document.querySelector('header > div');
          return { page: document.documentElement.scrollWidth - document.documentElement.clientWidth, header: row.scrollWidth - row.clientWidth };
        });
        assert.ok(r.page <= 0 && r.header <= 0, `desborde a ${width}px: página ${r.page}, encabezado ${r.header}`);
      }
      await page.setViewportSize({ width: 390, height: 844 });
      await page.getByRole('button', { name: /^(Menú|Menu|Menü)$/ }).click();
      await page.locator('#menu-movil a[lang]').first().waitFor();
      assert.deepEqual(await axe(page), [], 'móvil con menú abierto');
      await ctx.close();
    });
  }

  await step('selector de idioma: del español al alemán y de vuelta; enlaces con lang y hreflang', async () => {
    const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
    await page.goto(`${WEB_URL}/`, { waitUntil: 'networkidle' });
    const summary = page.locator('header details summary');
    assert.match(await summary.innerText(), /es/i);
    await summary.click();
    const de = page.locator('header details a[lang="de"]');
    assert.equal(await de.getAttribute('hreflang'), 'de');
    await de.click();
    await page.waitForURL('**/de/');
    assert.equal(await page.getAttribute('html', 'lang'), 'de');
    await page.locator('header details summary').click();
    assert.equal(await page.locator('header details a[aria-current="true"]').innerText(), 'Deutsch');
    await page.locator('header details a[lang="es"]').click();
    await page.waitForURL(`${WEB_URL}/`);
    assert.equal(await page.getAttribute('html', 'lang'), 'es');
    await page.close();
  });

  await step('sitemap con las 4 versiones enlazadas', async () => {
    const res = await fetch(`${WEB_URL}/sitemap.xml`);
    if (res.status === 404) return; // sin VITE_SITE_URL no hay sitemap (entornos locales)
    const xml = await res.text();
    for (const e of Object.values(EXPECT)) assert.ok(xml.includes(`<loc>${SITE_URL}${e.path}</loc>`), e.path);
    assert.equal((xml.match(/xhtml:link/g) ?? []).length, 16);
  });
} finally {
  await browser.close();
}
console.log(results.join('\n'));
