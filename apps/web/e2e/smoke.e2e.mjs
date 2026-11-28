// Prueba de punta a punta de la landing (Bloque C) con Playwright + Chromium.
// Requiere: API corriendo con la publicación de prueba (apps/api/test/fixtures/e2e-publication.sql)
// y la web compilada servida con `vite preview`. Ver docs/guia-tecnica.md, sección "Prueba e2e".
//
// Uso: WEB_URL=http://127.0.0.1:4173 SHOTS_DIR=/ruta node e2e/smoke.e2e.mjs
// Si Playwright está instalado globalmente: PLAYWRIGHT_MODULE=/ruta/a/node_modules/playwright
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const playwright = require(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const { devices } = playwright;
// Motor: chromium (por defecto), firefox o webkit (motor de Safari). En el CI se prueban los tres.
const BROWSER = process.env.BROWSER ?? 'chromium';
const engine = playwright[BROWSER];
if (!engine) throw new Error(`BROWSER inválido: ${BROWSER}`);

const WEB_URL = process.env.WEB_URL ?? 'http://127.0.0.1:4173';
const API_URL = process.env.API_URL ?? 'http://127.0.0.1:3000';
const SHOTS_DIR = process.env.SHOTS_DIR;

// Widget Turnstile simulado en el navegador: entrega el token de prueba de Cloudflare.
// La API verifica el token contra Cloudflare de verdad, así que debe RECHAZARLO.
const FAKE_TURNSTILE = `window.turnstile = {
  render: (el, o) => { el.textContent = 'turnstile-simulado'; setTimeout(() => o.callback('XXXX.DUMMY.TOKEN.XXXX'), 10); return 'w1'; },
  reset: () => {}, remove: () => {}
};`;

const results = [];
async function step(name, fn) {
  try {
    await fn();
    results.push(`✔ ${name}`);
  } catch (err) {
    results.push(`✖ ${name}: ${err.message}`);
    process.exitCode = 1;
  }
}

const browser = await engine.launch();
console.log(`Motor: ${BROWSER}`);
try {
  // ---------------- Escritorio ----------------
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: SHOTS_DIR ? 2 : 1 });
  const page = await ctx.newPage();
  const consoleErrors = [];
  page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));
  const requested = [];
  page.on('request', (r) => requested.push(r.url()));
  await page.route('https://challenges.cloudflare.com/**', (route) =>
    route.fulfill({ status: 200, contentType: 'text/javascript', body: FAKE_TURNSTILE }),
  );

  await step('la página carga con el HTML prerenderizado (H1 visible sin esperar JS)', async () => {
    const res = await page.goto(WEB_URL, { waitUntil: 'domcontentloaded' });
    assert.equal(res.status(), 200);
    const html = await res.text();
    assert.match(html, /<h1[^>]*>Gestión integral y conservación patrimonial/);
    await page.getByRole('heading', { level: 1 }).waitFor();
  });

  await step('el mapa NO se descarga en la carga inicial', async () => {
    await page.waitForLoadState('networkidle');
    assert.ok(!requested.some((u) => u.includes('MapView')), 'se pidió el chunk del mapa antes de tiempo');
    assert.ok(!requested.some((u) => u.includes('challenges.cloudflare.com')), 'Turnstile se cargó antes de tiempo');
  });

  await step('marca PRIVAT en el título y el encabezado', async () => {
    assert.match(await page.title(), /\| PRIVAT$/);
    await page.locator('header').getByRole('link', { name: /PRIVAT/ }).waitFor();
  });

  await step('portada y secciones nuevas (Análisis web del cliente, 11/11/2026)', async () => {
    await page.getByRole('heading', { level: 1, name: 'Gestión integral y conservación patrimonial de propiedades en Uruguay' }).waitFor();
    await page.locator('#inicio').getByRole('link', { name: 'Solicitar una propuesta' }).waitFor();
    // "Calcular mi abono" solo aparece con el cotizador visible (oculto por defecto).
    assert.equal(await page.locator('#inicio').getByRole('link', { name: 'Calcular mi abono' }).count(), 0);
    await page.getByText('Tu propiedad, nuestro compromiso.').first().waitFor();
    await page.getByRole('heading', { level: 2, name: 'Prestaciones que se suman a cualquier nivel' }).waitFor();
    await page.getByRole('heading', { level: 2, name: /Cada propiedad tiene su propio historial/ }).waitFor();
    await page.getByRole('heading', { level: 3, name: 'Registro documental' }).waitFor();
    const body = await page.locator('body').innerText();
    // Contradicciones C1/C3 resueltas: sin "tiempo real" ni "cuentas bancarias separadas".
    assert.ok(!/tiempo real/i.test(body), 'promete "tiempo real"');
    assert.ok(!/cuentas bancarias separadas/i.test(body), 'promete "cuentas bancarias separadas"');
  });

  await step('preguntas frecuentes: acordeón de dos niveles accesible y con el texto en el HTML', async () => {
    const faq = page.getByTestId('faq');
    const cat = faq.getByRole('button', { name: 'Costos y contratación' });
    assert.equal(await cat.getAttribute('aria-expanded'), 'false');
    // El texto está en el HTML aunque esté cerrado (buscadores), pero oculto.
    const panelId = await cat.getAttribute('aria-controls');
    assert.match(await page.locator(`#${panelId}`).innerHTML(), /plazo mínimo/);
    assert.equal(await page.locator(`#${panelId}`).isVisible(), false);
    await cat.focus();
    await page.keyboard.press('Enter');
    assert.equal(await cat.getAttribute('aria-expanded'), 'true');
    const q = faq.getByRole('button', { name: '¿Existe un plazo mínimo de contratación?' });
    await q.click();
    assert.equal(await q.getAttribute('aria-expanded'), 'true');
    await page.getByText('PRIVAT no establece un plazo mínimo de contratación.').waitFor();
    await q.click();
    assert.equal(await q.getAttribute('aria-expanded'), 'false');
    await cat.click();
    assert.equal(await cat.getAttribute('aria-expanded'), 'false');
    assert.equal(await faq.getByRole('button').count(), 7, 'cerradas, solo se ven las 7 categorías');
  });

  await step('sin aviso de vista previa (aprobado por el cliente, indexable) y "Acceso clientes" deshabilitado', async () => {
    assert.equal(await page.getByText('Contenido provisorio').count(), 0, 'no debe verse el aviso de vista previa');
    assert.equal(await page.locator('meta[name="robots"]').count(), 0, 'la landing aprobada no lleva noindex');
    // En el encabezado se muestra desde 2xl (1536 px): con 7 enlaces no entra a 1280 px.
    await page.setViewportSize({ width: 1600, height: 900 });
    const access = page.locator('header [aria-disabled="true"]').first();
    await access.waitFor();
    assert.match(await access.innerText(), /Acceso clientes\s*Pronto/);
    const box = await access.boundingBox();
    assert.ok(box.height < 56, `el botón ocupa más de una línea (${box.height}px)`);
    await page.setViewportSize({ width: 1366, height: 900 });
  });

  await step('idiomas SIN publicación: /en/, /pt/ y /de/ salen traducidos por completo (respaldo del seed)', async () => {
    // Caso real de producción (28/11/2026): sin ninguna publicación, solo se traducían los textos fijos.
    const expect = {
      '/en/': { h1: 'Comprehensive property management and asset care in Uruguay', nav: 'Services', level: 'Caretaker / Periodic checks', faq: 'Costs and contracts' },
      '/pt/': { h1: 'Gestão completa e conservação patrimonial de imóveis no Uruguai', nav: 'Serviços', level: 'Caseiro / Controle periódico', faq: 'Custos e contratação' },
      '/de/': { h1: 'Umfassende Verwaltung und Werterhaltung von Immobilien in Uruguay', nav: 'Leistungen', level: 'Hausbetreuung / Regelmäßige Kontrolle', faq: 'Kosten und Vertrag' },
    };
    const p2 = await browser.newPage({ viewport: { width: 1366, height: 900 } });
    for (const [path, e] of Object.entries(expect)) {
      await p2.goto(`${WEB_URL}${path}`, { waitUntil: 'networkidle' });
      assert.equal((await p2.locator('h1').innerText()).trim(), e.h1, path);
      await p2.locator('header nav').getByRole('link', { name: e.nav, exact: true }).waitFor();
      await p2.getByRole('heading', { level: 3, name: e.level }).waitFor();
      await p2.getByTestId('faq').getByRole('button', { name: e.faq }).waitFor();
      const body = await p2.locator('main').innerText();
      for (const es of ['Gestión integral y conservación patrimonial', 'Prestaciones que se suman a cualquier nivel', 'Transparencia operativa', 'Costos y contratación']) {
        assert.ok(!body.includes(es), `texto en español en ${path}: "${es}"`);
      }
    }
    await p2.close();
  });

  await step('sin scroll horizontal en anchos de escritorio (1024 a 1920 px)', async () => {
    for (const width of [1024, 1280, 1366, 1440, 1536, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(overflow <= 0, `scroll horizontal de ${overflow}px a ${width}px`);
      // El contenido del encabezado debe entrar en SU contenedor (no solo en la pantalla): un
      // desborde oculto depende de las fuentes del sistema y aparece en otros equipos.
      const header = await page.evaluate(() => {
        const row = document.querySelector('header > div');
        return { free: row.clientWidth - row.scrollWidth, right: Math.max(...[...row.children].map((c) => c.getBoundingClientRect().right)), limit: row.getBoundingClientRect().right };
      });
      assert.ok(header.free >= 0 && header.right <= header.limit + 0.5, `el encabezado no entra en su contenedor a ${width}px`);
    }
    await page.setViewportSize({ width: 1366, height: 900 });
  });

  if (SHOTS_DIR) await page.screenshot({ path: `${SHOTS_DIR}/landing-escritorio.png` });

  await step('mapa: se carga al llegar y muestra solo la zona de cobertura (cotizador oculto: sin distancia ni viático)', async () => {
    await page.locator('#cobertura').scrollIntoViewIfNeeded();
    const map = page.getByTestId('coverage-map');
    await map.locator('.leaflet-control-zoom').waitFor({ timeout: 15_000 });
    assert.ok(requested.some((u) => u.includes('MapView')), 'el chunk del mapa no se cargó');
    assert.equal(await map.getAttribute('data-interactive'), 'false');
    assert.equal(await map.getAttribute('role'), 'region');
    // Un clic no calcula nada: no hay pedido de distancia ni montos.
    const box = await map.boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForTimeout(1_000);
    assert.ok(!requested.some((u) => u.endsWith('/public/travel-estimate')), 'no debe pedir distancia ni viático');
    assert.equal(await page.getByTestId('travel-estimate').count(), 0);
    const text = await page.locator('#cobertura').innerText();
    assert.ok(!/US\$|USD|vi[aá]tico|Toca el mapa/i.test(text), `la cobertura no debe hablar de montos ni de tocar el mapa: ${text.slice(0, 120)}`);
  });

  if (SHOTS_DIR) {
    await page.locator('#cobertura').screenshot({ path: `${SHOTS_DIR}/mapa-cobertura.png` });
  }

  await step('el menú fijo queda por encima del mapa al hacer scroll', async () => {
    // Leaflet usa z-index 400-1000; el mapa tiene su propio contexto de apilamiento (isolate).
    const result = await page.evaluate(() => {
      const header = document.querySelector('header');
      const zoom = document.querySelector('[data-testid="coverage-map"] .leaflet-control-zoom');
      // Lleva el control de zoom (z-index 1000) justo debajo del menú.
      // behavior 'instant': la página usa scroll-behavior: smooth y si no se mediría antes de moverse.
      window.scrollTo({ top: window.scrollY + zoom.getBoundingClientRect().top - header.getBoundingClientRect().height / 2, behavior: 'instant' });
      const z = zoom.getBoundingClientRect();
      const top = document.elementFromPoint(z.left + z.width / 2, z.top + 2);
      return { covered: Boolean(top?.closest('header')), at: top?.className?.toString().slice(0, 60) };
    });
    assert.ok(result.covered, `el mapa tapa el menú (elemento visible: ${result.at})`);
  });

  await step('cotizador oculto (valor por defecto): sin sección, sin enlace, sin botón, sin montos y la API responde 404', async () => {
    assert.equal(await page.locator('#cotizador').count(), 0, 'no debe existir la sección');
    assert.equal(await page.getByRole('link', { name: 'Cotizador', exact: true }).count(), 0, 'no debe estar en el menú');
    assert.equal(await page.getByRole('link', { name: /Calcular mi abono/ }).count(), 0, 'no debe estar el botón de la portada');
    assert.equal(await page.locator('a[href="#cotizador"]').count(), 0, 'ningún enlace al cotizador');
    const body = await page.locator('body').innerText();
    assert.ok(!/US\$\s?\d|USD\s?\d|Ver estimación/.test(body), 'la landing no debe mostrar montos');
    // Ocultarlo en la web no basta: la API pública tampoco devuelve montos.
    const point = { lat: -34.8436, lng: -54.6331 };
    const post = (path, b) => fetch(`${API_URL}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
    assert.equal((await post('/public/simulations', { propertyTypeCode: 'CASA_PREMIUM', serviceLevel: 3, ...point })).status, 404);
    assert.equal((await post('/public/travel-estimate', point)).status, 404);
  });

  await step('formulario: Turnstile se carga al interactuar y la API rechaza un token no válido', async () => {
    await page.locator('#contacto').scrollIntoViewIfNeeded();
    await page.getByLabel('Nombre y apellido').fill('Prueba E2E');
    await page.getByTestId('turnstile').waitFor();
    await page.getByLabel('Email').fill('e2e@example.com');
    await page.getByLabel('País de residencia (opcional)').fill('Argentina');
    await page.getByLabel('Ubicación del inmueble (opcional)').fill('José Ignacio');
    await page.getByLabel(/Acepto que mis datos/).check();
    await page.waitForTimeout(100);
    const lead = page.waitForResponse((r) => r.url().endsWith('/public/leads'));
    await page.getByRole('button', { name: 'Enviar consulta' }).click();
    assert.equal((await lead).status(), 403);
    await page.getByText('No pudimos verificar que la consulta la envía una persona').waitFor();
  });

  await step('la CSP efectiva bloquea scripts inline y estilos inline inyectados', async () => {
    const r = await page.evaluate(() => {
      window.__cspScript = false;
      const sc = document.createElement('script');
      sc.textContent = 'window.__cspScript = true;';
      document.head.appendChild(sc);
      const probe = document.createElement('div');
      probe.setAttribute('style', 'width: 123px');
      document.body.appendChild(probe);
      const width = probe.style.width;
      probe.remove();
      return { script: window.__cspScript, styleAttr: width };
    });
    assert.equal(r.script, false, 'se ejecutó un script inline');
    assert.equal(r.styleAttr, '', 'se aplicó un atributo style inline');
    consoleErrors.splice(0); // las violaciones provocadas por esta prueba no cuentan
  });

  await step('sin errores de consola (salvo teselas de mapa bloqueadas por red)', async () => {
    const relevant = consoleErrors.filter((e) => !/tile\.openstreetmap|ERR_|Failed to load resource/.test(e));
    assert.deepEqual(relevant, []);
  });
  await ctx.close();

  // ---------------- Móvil ----------------
  // Firefox no admite isMobile: se emula solo el tamaño y el agente del teléfono.
  const { isMobile, hasTouch, ...phone } = devices['iPhone 13'];
  const mctx = await browser.newContext(BROWSER === 'firefox' ? phone : { ...phone, isMobile, hasTouch });
  const m = await mctx.newPage();
  await step('móvil: sin scroll horizontal y menú accesible', async () => {
    await m.goto(WEB_URL, { waitUntil: 'networkidle' });
    const overflow = await m.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(overflow <= 0, `scroll horizontal de ${overflow}px`);
    const btn = m.getByRole('button', { name: 'Menú' });
    assert.equal(await btn.getAttribute('aria-expanded'), 'false');
    await btn.click();
    assert.equal(await m.getByRole('button', { name: 'Cerrar' }).getAttribute('aria-expanded'), 'true');
    await m.locator('#menu-movil').getByRole('link', { name: 'Cobertura' }).waitFor();
    assert.equal(await m.locator('#menu-movil').getByRole('link', { name: 'Cotizador' }).count(), 0, 'el menú móvil no debe ofrecer el cotizador oculto');
  });
  if (SHOTS_DIR) {
    await m.getByRole('button', { name: 'Cerrar' }).click();
    await m.screenshot({ path: `${SHOTS_DIR}/landing-movil.png` });
  }
  await mctx.close();

  await step('API dormida (Render gratuito): el formulario avisa, espera y la despierta sin error', async () => {
    const wctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
    const w = await wctx.newPage();
    // Como Render mientras despierta: responde una página HTML sin cabeceras CORS durante unos segundos.
    let wakeAt = Infinity;
    await w.route(/127\.0\.0\.1:3000\//, (route) =>
      Date.now() < wakeAt ? route.fulfill({ status: 200, contentType: 'text/html', body: '<html>SERVICE WAKING UP</html>' }) : route.continue(),
    );
    await w.goto(WEB_URL, { waitUntil: 'networkidle' });
    wakeAt = Date.now() + 6_000;
    await w.locator('#contacto').scrollIntoViewIfNeeded();
    await w.getByLabel('Nombre y apellido').fill('Prueba');
    await w.getByTestId('api-waking').first().waitFor({ timeout: 5_000 });
    await w.waitForFunction(() => document.querySelectorAll('[data-testid="api-waking"]').length === 0, null, { timeout: 30_000 });
    assert.equal(await w.getByText('No pudimos conectar con el servidor').count(), 0);
    await wctx.close();
  });
} finally {
  await browser.close();
}

console.log(results.join('\n'));
