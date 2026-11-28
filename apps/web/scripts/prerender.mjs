// Prerender (SSG): genera dist/client/index.html con el HTML de la landing ya renderizado,
// los metadatos SEO, datos estructurados y el sitemap. La web se sirve como archivos
// estáticos desde la red de Vercel y no depende de que la API esté despierta.
import { mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const clientDir = path.join(root, 'dist/client');
const serverEntry = path.join(root, 'dist/server/entry-server.js');

const siteUrl = (process.env.VITE_SITE_URL ?? '').replace(/\/$/, '');

// Content-Security-Policy como <meta> (depende de la URL de la API de cada entorno).
// frame-ancestors no funciona en <meta>: va como cabecera en vercel.json.
const apiOrigin = process.env.VITE_API_URL ? new URL(process.env.VITE_API_URL).origin : null;
if (!apiOrigin) throw new Error('VITE_API_URL es obligatoria para generar la CSP');
// Supabase: Auth del panel e imágenes subidas desde el panel (Storage público, Etapa D4).
const supabaseOrigin = process.env.VITE_SUPABASE_URL ? new URL(process.env.VITE_SUPABASE_URL).origin : null;
const supabaseImg = supabaseOrigin ? ` ${supabaseOrigin}` : '';
const csp = [
  "default-src 'self'",
  "script-src 'self' https://challenges.cloudflare.com",
  "frame-src https://challenges.cloudflare.com",
  `connect-src 'self' ${apiOrigin}`,
  `img-src 'self' data: https://tile.openstreetmap.org${supabaseImg}`,
  // Sin 'unsafe-inline': Leaflet y React aplican estilos por CSSOM (element.style), que la CSP no
  // bloquea, y la app no genera atributos style="" en el HTML (verificado con las e2e).
  "style-src 'self'",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');
const { render, LOCALES, LOCALE_INFO } = await import(serverEntry);

const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// JSON dentro de <script>: se escapa "<" para que ningún texto pueda cerrar la etiqueta.
const safeJson = (obj) => JSON.stringify(obj).replace(/</g, '\\u003c');

const template = await readFile(path.join(clientDir, 'index.html'), 'utf8');
if (!template.includes('<!--app-html-->') || !template.includes('<!--app-head-->') || !template.includes('<html lang="es">')) {
  throw new Error('La plantilla index.html no tiene los marcadores de prerender');
}

// Una página por idioma (ADR-023): / (español), /en/, /pt/, /de/. Todas enlazadas entre sí con
// hreflang (y x-default = español) para que los buscadores muestren la versión de cada visitante.
const url = (l) => `${siteUrl}${LOCALE_INFO[l].path}`;
const alternates = siteUrl
  ? [
      ...LOCALES.map((l) => `<link rel="alternate" hreflang="${LOCALE_INFO[l].htmlLang}" href="${escapeHtml(url(l))}" />`),
      `<link rel="alternate" hreflang="x-default" href="${escapeHtml(url('es'))}" />`,
    ]
  : [];

let provisional = true;
for (const l of LOCALES) {
  const { html: appHtml, content, info } = render(l);
  provisional = content.provisional;
  const { seo, brand } = content;
  const title = `${seo.title} | ${brand.name}`;
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'ProfessionalService',
    name: brand.name,
    description: seo.description,
    inLanguage: info.htmlLang,
    areaServed: { '@type': 'Country', name: 'Uruguay' },
    ...(siteUrl ? { url: url(l) } : {}),
    ...(content.contact.email ? { email: content.contact.email } : {}),
    ...(content.contact.phone ? { telephone: content.contact.phone } : {}),
  };
  const head = [
    `<meta http-equiv="Content-Security-Policy" content="${escapeHtml(csp)}" />`,
    `<title>${escapeHtml(title)}</title>`,
    `<meta name="description" content="${escapeHtml(seo.description)}" />`,
    content.provisional ? '<meta name="robots" content="noindex, nofollow" />' : '',
    siteUrl ? `<link rel="canonical" href="${escapeHtml(url(l))}" />` : '',
    ...alternates,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:locale" content="${info.ogLocale}" />`,
    ...LOCALES.filter((o) => o !== l).map((o) => `<meta property="og:locale:alternate" content="${LOCALE_INFO[o].ogLocale}" />`),
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(seo.description)}" />`,
    siteUrl ? `<meta property="og:url" content="${escapeHtml(url(l))}" />` : '',
    `<script type="application/ld+json">${safeJson(structuredData)}</script>`,
  ]
    .filter(Boolean)
    .join('\n    ');
  const page = template
    .replace('<html lang="es">', `<html lang="${info.htmlLang}">`)
    .replace('<!--app-head-->', head)
    .replace('<!--app-html-->', appHtml);
  const dir = l === 'es' ? clientDir : path.join(clientDir, l);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, 'index.html'), page);
}

if (siteUrl) {
  // Sitemap con las versiones de cada idioma enlazadas (xhtml:link), como recomienda Google.
  const links = LOCALES.map((o) => `    <xhtml:link rel="alternate" hreflang="${LOCALE_INFO[o].htmlLang}" href="${escapeHtml(url(o))}" />`).join('\n');
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${LOCALES.map((l) => `  <url>\n    <loc>${escapeHtml(url(l))}</loc>\n${links}\n  </url>`).join('\n')}
</urlset>
`;
  await writeFile(path.join(clientDir, 'sitemap.xml'), sitemap);
  const robots = await readFile(path.join(clientDir, 'robots.txt'), 'utf8');
  await writeFile(path.join(clientDir, 'robots.txt'), `${robots.trim()}\nSitemap: ${siteUrl}/sitemap.xml\n`);
}

// ---------------- Panel /admin (no se prerenderiza: solo su CSP) ----------------
// Sin Turnstile; se conecta a la API y a Supabase Auth; img data: para el QR del 2FA y Supabase
// para las miniaturas de las imágenes subidas.
const adminCsp = [
  "default-src 'self'",
  "script-src 'self'",
  // nominatim: búsqueda de la dirección de la base en el mapa del panel (BaseLocationMap).
  `connect-src 'self' ${apiOrigin}${supabaseOrigin ? ` ${supabaseOrigin}` : ''} https://nominatim.openstreetmap.org`,
  // blob: solo en img-src del panel: miniaturas locales de las imágenes elegidas antes de subirlas
  // (BulkUpload). No habilita scripts ni conexiones.
  `img-src 'self' data: blob: https://tile.openstreetmap.org${supabaseImg}`,
  "style-src 'self'",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-src 'none'",
].join('; ');
const adminPath = path.join(clientDir, 'admin/index.html');
const adminHtml = await readFile(adminPath, 'utf8');
if (!adminHtml.includes('<!--app-head-->')) throw new Error('admin/index.html sin marcador <!--app-head-->');
await writeFile(adminPath, adminHtml.replace('<!--app-head-->', `<meta http-equiv="Content-Security-Policy" content="${escapeHtml(adminCsp)}" />`));

// ---------------- Vista previa del formulario (no se prerenderiza: solo su CSP) ----------------
// Maqueta sin backend: no se conecta a nada (connect-src 'self'); ni Turnstile ni mapas.
const previewCsp = [
  "default-src 'self'",
  "script-src 'self'",
  "connect-src 'self'",
  "img-src 'self' data:",
  "style-src 'self'",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-src 'none'",
].join('; ');
const previewPath = path.join(clientDir, 'formulario-vista-previa/index.html');
const previewHtml = await readFile(previewPath, 'utf8');
if (!previewHtml.includes('<!--app-head-->')) throw new Error('formulario-vista-previa/index.html sin marcador <!--app-head-->');
await writeFile(previewPath, previewHtml.replace('<!--app-head-->', `<meta http-equiv="Content-Security-Policy" content="${escapeHtml(previewCsp)}" />`));

// El bundle de servidor solo sirve para el build: no se publica.
await rm(path.join(root, 'dist/server'), { recursive: true, force: true });
console.log(`Prerender OK: ${LOCALES.map((l) => LOCALE_INFO[l].path).join(' ')}${siteUrl ? ' + sitemap.xml' : ' (sin VITE_SITE_URL: sin sitemap ni canonical)'}${provisional ? ' (noindex: contenido provisorio)' : ''}`);
