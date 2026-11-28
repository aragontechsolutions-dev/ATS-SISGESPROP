import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  TEST_ADMIN_ID,
  TEST_DATABASE_URL,
  createApp,
  createKeys,
  insertAdmin,
  resetData,
  seedContentSections,
  signToken,
  testConfig,
} from './helpers.ts';
import { readFileSync } from 'node:fs';
import { isContentSection, mergeTranslation, validateSection } from '../src/admin/content/content-schema.ts';

/** Etapa L2 (ADR-023): contenido por idioma con el español como original y respaldo. */

describe('mergeTranslation: lo compartido viene del español', () => {
  const es = {
    title: 'Título', subtitle: 'Sub', complement: 'C', cta: 'Pedir', secondaryCta: 'Calcular', slogan: 'Lema',
    badges: ['A'], image: 'casa-frente-mar',
  };
  it('textos de la traducción; imagen del español', () => {
    const tr = { ...es, title: 'Title', image: 'casa-bosque' };
    const out = mergeTranslation('hero', es, tr);
    assert.equal(out.title, 'Title');
    assert.equal(out.image, 'casa-frente-mar');
  });
  it('listas: imagen de cada ítem del español en la misma posición; teléfono y WhatsApp del español', () => {
    const esC = { eyebrow: 'E', title: 'T', intro: 'I', note: null, items: [{ title: 'Uno', text: 'x', image: 'living-hogar' }] };
    const out = mergeTranslation('complementary', esC, { ...esC, items: [{ title: 'One', text: 'y', image: 'ninguna' }] });
    assert.deepEqual(out.items, [{ title: 'One', text: 'y', image: 'living-hogar' }]);
    const esContact = { eyebrow: 'E', title: 'T', text: 'x', phone: '+598 1', whatsapp: '+598 2', email: 'a@b.uy', address: 'Calle' };
    const outC = mergeTranslation('contact', esContact, { ...esContact, phone: '999', whatsapp: '999', email: 'x@y.com', address: 'Street' });
    assert.deepEqual([outC.phone, outC.whatsapp, outC.email, outC.address], ['+598 1', '+598 2', 'a@b.uy', 'Street']);
  });
  it('menú: destinos del español, textos traducidos', () => {
    const esNav = { items: [{ label: 'Servicios', href: '#servicios' }] };
    const out = mergeTranslation('nav', esNav, { items: [{ label: 'Services', href: '#contacto' }] });
    assert.deepEqual(out.items, [{ label: 'Services', href: '#servicios' }]);
  });
});

const skip = !TEST_DATABASE_URL ? 'TEST_DATABASE_URL no definida' : false;
let ipCounter = 0;
const nextIp = () => `198.51.100.${(ipCounter++ % 250) + 1}`;

describe('API de contenidos por idioma', { skip }, () => {
  let ctx: Awaited<ReturnType<typeof createApp>>;
  let token = '';
  const call = (method: string, path: string, body?: unknown, auth: string | null = token) => {
    const headers: Record<string, string> = { 'x-forwarded-for': nextIp() };
    if (auth) headers.authorization = `Bearer ${auth}`;
    if (body !== undefined) headers['content-type'] = 'application/json';
    return fetch(`${ctx.baseUrl}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  };
  const json = async (r: Response) => (await r.json()) as Record<string, any>;
  const seed = seedContentSections() as Record<string, Record<string, unknown>>;
  async function fillSpanish() {
    for (const [section, value] of Object.entries(seed)) {
      assert.equal((await call('PUT', `/admin/content/sections/${section}`, { value })).status, 200, section);
    }
  }

  before(async () => {
    const keys = await createKeys();
    ctx = await createApp(keys.verifier, testConfig({ trustProxyHops: 1 }));
    token = await signToken(keys.privateKey, { sub: TEST_ADMIN_ID });
  });
  after(async () => {
    try {
      await resetData(ctx.prisma);
    } finally {
      await ctx.app.close();
    }
  });
  beforeEach(async () => {
    await resetData(ctx.prisma);
    await insertAdmin(ctx.prisma, TEST_ADMIN_ID);
  });

  it('guarda una traducción con lo compartido tomado del español (la imagen no se cambia por idioma)', async () => {
    await fillSpanish();
    const hero = { ...seed.hero, title: 'Comprehensive property management in Uruguay', image: 'casa-bosque' };
    const res = await call('PUT', '/admin/content/sections/hero?locale=en', { value: hero });
    assert.equal(res.status, 200, await res.clone().text());
    const body = await json(res);
    assert.equal(body.locale, 'en');
    assert.equal(body.value.title, 'Comprehensive property management in Uruguay');
    assert.equal(body.value.image, seed.hero!.image);
    // El español no cambia.
    const es = await json(await call('GET', '/admin/content'));
    assert.equal(es.sections.hero.title, seed.hero!.title);
    assert.ok(await ctx.prisma.auditLog.findFirst({ where: { entity: 'content_block', entityId: 'hero:en' } }));
  });

  it('rechaza traducir secciones comunes (ajustes, marca), idiomas fuera de la lista y contenido inválido', async () => {
    await fillSpanish();
    assert.equal((await call('PUT', '/admin/content/sections/settings?locale=en', { value: seed.settings })).status, 400);
    assert.equal((await call('PUT', '/admin/content/sections/brand?locale=de', { value: seed.brand })).status, 400);
    for (const bad of ['fr', 'EN', 'es-UY', '../es', 'en&x=1']) {
      assert.equal((await call('PUT', `/admin/content/sections/hero?locale=${encodeURIComponent(bad)}`, { value: seed.hero })).status, 400, bad);
      assert.equal((await call('GET', `/admin/content?locale=${encodeURIComponent(bad)}`)).status, 400, bad);
    }
    assert.equal((await call('PUT', '/admin/content/sections/hero?locale=pt', { value: { ...seed.hero, title: '' } })).status, 400);
    assert.equal((await call('PUT', '/admin/content/sections/hero?locale=pt', { value: { ...seed.hero, extra: 1 } })).status, 400);
    const items = (seed.complementary!.items as Array<Record<string, unknown>>).map((x) => ({ ...x, hack: true }));
    assert.equal((await call('PUT', '/admin/content/sections/complementary?locale=pt', { value: { ...seed.complementary, items } })).status, 400);
  });

  it('GET por idioma: lo traducido, lo que falta y el español como referencia', async () => {
    await fillSpanish();
    await call('PUT', '/admin/content/sections/seo?locale=de', { value: { title: 'Immobilienverwaltung in Uruguay', description: 'Wir verwalten Ihre Immobilie.' } });
    const de = await json(await call('GET', '/admin/content?locale=de'));
    assert.deepEqual(Object.keys(de.sections), ['seo']);
    assert.ok(!de.sectionNames.includes('settings') && !de.sectionNames.includes('brand'));
    assert.ok(de.missing.includes('hero') && !de.missing.includes('seo'));
    assert.equal(de.reference.sections.seo.title, seed.seo!.title);
  });

  it('niveles y preguntas frecuentes por idioma', async () => {
    await fillSpanish();
    const lvl = { name: 'Caretaker / periodic checks', description: 'Inspection rounds and key custody.', items: ['Inspection rounds'] };
    assert.equal((await call('PUT', '/admin/content/service-levels/1?locale=en', lvl)).status, 200);
    assert.equal((await call('PUT', '/admin/content/service-levels/9?locale=en', lvl)).status, 404);
    const faq = { category: 'Costs', question: 'Is there a minimum term?', answer: 'No, there is no minimum term.', sortOrder: 10, visible: true, locale: 'en' };
    assert.equal((await call('POST', '/admin/content/faq', faq)).status, 201);
    assert.equal((await call('POST', '/admin/content/faq', { ...faq, locale: 'fr' })).status, 400);
    const en = await json(await call('GET', '/admin/content?locale=en'));
    assert.equal(en.services[0].name, lvl.name);
    assert.deepEqual(en.faq.map((f: { question: string }) => f.question), [faq.question]);
    const es = await json(await call('GET', '/admin/content'));
    assert.ok(!es.faq.some((f: { question: string }) => f.question === faq.question), 'la pregunta en inglés no aparece en español');
  });

  it('publicar: cada idioma completo, lo no traducido en español, avisos, y la imagen nueva del español llega a la traducción', async () => {
    await fillSpanish();
    await call('POST', '/admin/content/faq', { category: 'General', question: '¿Hay un plazo mínimo?', answer: 'No hay plazo mínimo.', sortOrder: 1, visible: true });
    await call('PUT', '/admin/content/sections/hero?locale=en', { value: { ...seed.hero, title: 'English title' } });
    await call('POST', '/admin/content/faq', { category: 'General', question: 'English question?', answer: 'English answer.', sortOrder: 1, visible: true, locale: 'en' });
    // Después de traducir, se cambia la imagen en español.
    await call('PUT', '/admin/content/sections/hero', { value: { ...seed.hero, image: 'living-hogar' } });
    const pub = await call('POST', '/admin/publications', {});
    assert.equal(pub.status, 201, await pub.clone().text());
    const { warnings } = await json(pub);
    assert.ok(warnings.some((w: string) => /^Inglés: .*sin traducir/.test(w)));
    assert.ok(warnings.some((w: string) => /^Alemán: /.test(w)));

    const content = (await json(await call('GET', '/public/content', undefined, null))).content;
    assert.equal(content.sections.hero.title, seed.hero!.title, 'el español no cambia');
    const en = content.translations.en;
    assert.equal(en.sections.hero.title, 'English title');
    assert.equal(en.sections.hero.image, 'living-hogar', 'la traducción toma la imagen actual del español');
    assert.equal(en.sections.seo.title, seed.seo!.title, 'sin traducir: español');
    assert.equal(en.sections.settings.provisional, seed.settings!.provisional, 'ajustes comunes');
    assert.deepEqual(en.faq.map((f: { question: string }) => f.question), ['English question?']);
    assert.ok(en.missing.includes('seo') && !en.missing.includes('hero') && !en.missing.includes('faq'));
    // Portugués sin nada traducido: todo en español, también las preguntas.
    assert.equal(content.translations.pt.sections.hero.title, seed.hero!.title);
    assert.ok(content.translations.pt.missing.includes('faq'));
  });

  it('la consulta guarda el idioma de la página; idiomas fuera de la lista → 400', async () => {
    const lead = { name: 'Anna Schmidt', email: 'anna@example.de', consent: true, policyVersion: 'provisoria-0', turnstileToken: 'ok' };
    const post = (body: unknown) =>
      fetch(`${ctx.baseUrl}/public/leads`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': nextIp() }, body: JSON.stringify(body) });
    assert.equal((await post({ ...lead, locale: 'de' })).status, 201);
    assert.equal((await ctx.prisma.lead.findFirst({ where: { email: 'anna@example.de' } }))?.locale, 'de');
    assert.equal((await post({ ...lead, email: 'b@example.de', locale: 'fr' })).status, 400);
    assert.equal((await post({ ...lead, email: 'c@example.de' })).status, 201);
    assert.equal((await ctx.prisma.lead.findFirst({ where: { email: 'c@example.de' } }))?.locale, null);
  });
});

describe('borrador de traducciones del seed (prisma/i18n): cumplen el mismo esquema que el panel', () => {
  const dir = new URL('../../prisma/i18n/', import.meta.url);
  const es = JSON.parse(readFileSync(new URL('es.json', dir), 'utf8'));
  for (const locale of ['en', 'pt', 'de']) {
    const tr = JSON.parse(readFileSync(new URL(`${locale}.json`, dir), 'utf8'));
    it(`${locale}: cada sección es válida (largos, campos) y conserva lo compartido del español`, () => {
      for (const [section, value] of Object.entries(tr.sections)) {
        assert.ok(isContentSection(section), section);
        const merged = mergeTranslation(section, es.sections[section], value as Record<string, unknown>);
        const r = validateSection(section, merged);
        assert.ok(r.ok, `${locale}.${section}: ${r.ok ? '' : r.errors.join('; ')}`);
      }
    });
    it(`${locale}: niveles y preguntas dentro de los límites del panel`, () => {
      assert.equal(tr.levels.length, 3);
      for (const l of tr.levels) {
        assert.ok(l.name.length >= 3 && l.name.length <= 80, `nivel ${l.level}: nombre`);
        assert.ok(l.description.length >= 3 && l.description.length <= 400, `nivel ${l.level}: descripción ${l.description.length}`);
        assert.ok(l.items.length <= 10 && l.items.every((i: string) => i.length >= 2 && i.length <= 160), `nivel ${l.level}: ítems`);
      }
      assert.equal(tr.faq.length, es.faq.length);
      for (const f of tr.faq) {
        assert.ok(f.question.length >= 5 && f.question.length <= 200, f.question);
        assert.ok(f.answer.length >= 5 && f.answer.length <= 2000, f.question);
      }
      for (const cat of Object.values(tr.faqCategories) as string[]) assert.ok(cat.length >= 2 && cat.length <= 60, cat);
      assert.deepEqual(Object.keys(tr.faqCategories).sort(), [...new Set(es.faq.map((f: { category: string }) => f.category))].sort());
    });
  }
});
