/**
 * Esquema de los bloques de contenido editables desde el panel (tabla content_block).
 * Cada sección acepta SOLO estos campos, con tipo y longitud máxima: no se guarda JSON
 * arbitrario. La forma coincide con SiteContent de la web (apps/web/src/content.ts).
 */

type Field =
  | { kind: 'string'; max: number; min?: number }
  | { kind: 'nullableString'; max: number }
  | { kind: 'url'; nullable: true }
  | { kind: 'email'; nullable: true }
  | { kind: 'boolean' }
  | { kind: 'enum'; values: readonly string[] }
  | { kind: 'image' }
  | { kind: 'stringArray'; maxItems: number; max: number }
  | { kind: 'objectArray'; maxItems: number; fields: Record<string, Field> };

const s = (max: number, min = 1): Field => ({ kind: 'string', max, min });
const ns = (max: number): Field => ({ kind: 'nullableString', max });

/** Anclas válidas del menú (secciones de la landing). */
export const NAV_ANCHORS = [
  '#servicios',
  '#complementarios',
  '#bitacora',
  '#transparencia',
  '#cobertura',
  '#cotizador',
  '#preguntas',
  '#contacto',
] as const;

/**
 * Imágenes incluidas en la web (apps/web/public/img, ver docs/marca.md). El panel elige una clave
 * de esta lista cerrada: nunca una URL libre (sin contenido externo ni cambios de CSP). Son
 * imágenes ilustrativas entregadas por el cliente (al menos una generada con IA): no representan
 * propiedades administradas ni al equipo de PRIVAT.
 */
export const IMAGE_KEYS = [
  'casa-piscina-jardin',
  'casa-colinas',
  'galeria-laguna',
  'living-hogar',
  'cocina-parrillero',
  'casa-hormigon-madera',
  'casa-bosque',
  'penthouse-terraza',
  'casa-piedra-campo',
  'casa-frente-mar',
  'oficina-administracion',
  'inspeccion-cocina',
  'inspeccion-exterior-piedra',
  'inspeccion-exterior-tablet',
  'inspeccion-azotea',
  'inspeccion-tablero',
] as const;
/**
 * Campo imagen: 'ninguna', una clave fija (IMAGE_KEYS) o una imagen subida desde el panel
 * ("media:<uuid>", Etapa D4). El formato se valida aquí; que la imagen exista lo comprueba el
 * controlador contra la tabla media_asset.
 */
const image: Field = { kind: 'image' };
export const MEDIA_KEY_RE = /^media:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;
const FIXED_IMAGES: readonly string[] = ['ninguna', ...IMAGE_KEYS];

/** Ids de las imágenes subidas que usa un valor de contenido (recorre todo el JSON). */
export function mediaIdsIn(value: unknown, out = new Set<string>()): Set<string> {
  if (typeof value === 'string') {
    const m = MEDIA_KEY_RE.exec(value);
    if (m) out.add(m[1]!);
  } else if (Array.isArray(value)) {
    for (const v of value) mediaIdsIn(v, out);
  } else if (value && typeof value === 'object') {
    for (const v of Object.values(value)) mediaIdsIn(v, out);
  }
  return out;
}

export const CONTENT_SECTIONS = {
  settings: {
    provisional: { kind: 'boolean' },
    clientAccess: { kind: 'enum', values: ['oculto', 'proximamente'] },
    privacyPolicyVersion: { kind: 'string', max: 40, min: 1 },
    /** Cotizador visible en la web y API del cotizador activa. Por defecto, oculto (28/11/2026). */
    showQuoter: { kind: 'boolean' },
  },
  brand: { name: s(60) },
  seo: { title: s(70), description: s(170) },
  nav: {
    items: { kind: 'objectArray', maxItems: 8, fields: { label: s(30), href: { kind: 'enum', values: NAV_ANCHORS } } },
  },
  hero: {
    title: s(140),
    subtitle: s(320),
    complement: s(400),
    cta: s(40),
    secondaryCta: s(40),
    slogan: ns(80),
    badges: { kind: 'stringArray', maxItems: 4, max: 80 },
    image,
  },
  services: { eyebrow: s(40), title: s(140), intro: s(320) },
  complementary: {
    eyebrow: s(40),
    title: s(140),
    intro: s(320),
    items: { kind: 'objectArray', maxItems: 8, fields: { title: s(60), text: s(300), image } },
    note: ns(200),
  },
  bitacora: {
    eyebrow: s(40),
    title: s(140),
    text: s(600),
    items: { kind: 'objectArray', maxItems: 6, fields: { title: s(60), text: s(300) } },
    note: ns(240),
    image,
  },
  transparency: {
    eyebrow: s(40),
    title: s(140),
    items: { kind: 'objectArray', maxItems: 6, fields: { title: s(80), text: s(400) } },
  },
  coverage: { eyebrow: s(40), title: s(140), text: s(320), viaticoNote: s(320) },
  quoter: { eyebrow: s(40), title: s(140), intro: s(320), disclaimer: s(200), cta: s(80) },
  faqsection: {
    eyebrow: s(40),
    title: s(140),
    intro: s(320),
    closingTitle: s(80),
    closingText: s(400),
    closingCta: s(40),
  },
  contact: {
    eyebrow: s(40),
    title: s(140),
    text: s(320),
    phone: ns(30),
    whatsapp: ns(30),
    email: { kind: 'email', nullable: true },
    address: ns(160),
  },
  footer: {
    legal: ns(300),
    privacyPolicyUrl: { kind: 'url', nullable: true },
    termsUrl: { kind: 'url', nullable: true },
  },
} as const satisfies Record<string, Record<string, Field>>;

export type ContentSection = keyof typeof CONTENT_SECTIONS;

export function isContentSection(v: string): v is ContentSection {
  return Object.hasOwn(CONTENT_SECTIONS, v);
}

/** Quita caracteres de control (excepto salto de línea y tabulación) y espacios en los extremos. */
function clean(v: string): string {
  // eslint-disable-next-line no-control-regex
  return v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
}

function validateField(path: string, field: Field, value: unknown, errors: string[]): unknown {
  switch (field.kind) {
    case 'string': {
      if (typeof value !== 'string') return void errors.push(`${path}: debe ser texto`);
      const v = clean(value);
      if (v.length < (field.min ?? 1) || v.length > field.max) errors.push(`${path}: entre ${field.min ?? 1} y ${field.max} caracteres`);
      return v;
    }
    case 'nullableString': {
      if (value === null || value === '') return null;
      if (typeof value !== 'string') return void errors.push(`${path}: debe ser texto o vacío`);
      const v = clean(value);
      if (v.length > field.max) errors.push(`${path}: máximo ${field.max} caracteres`);
      return v || null;
    }
    case 'url': {
      if (value === null || value === '') return null;
      if (typeof value !== 'string') return void errors.push(`${path}: debe ser una URL`);
      try {
        const u = new URL(value);
        // Solo https (evita javascript:, data:, http:).
        if (u.protocol !== 'https:') errors.push(`${path}: la URL debe empezar con https://`);
      } catch {
        errors.push(`${path}: URL inválida`);
      }
      return value.trim();
    }
    case 'email': {
      if (value === null || value === '') return null;
      if (typeof value !== 'string' || !/^[^\s@<>"']{1,64}@[^\s@<>"']{1,190}\.[a-z]{2,}$/i.test(value.trim())) {
        return void errors.push(`${path}: email inválido`);
      }
      return value.trim().toLowerCase();
    }
    case 'boolean':
      if (typeof value !== 'boolean') errors.push(`${path}: debe ser verdadero o falso`);
      return value;
    case 'enum':
      if (typeof value !== 'string' || !field.values.includes(value)) errors.push(`${path}: valor no permitido`);
      return value;
    case 'image':
      if (typeof value !== 'string' || !(FIXED_IMAGES.includes(value) || MEDIA_KEY_RE.test(value))) {
        errors.push(`${path}: imagen no permitida`);
      }
      return value;
    case 'stringArray': {
      if (!Array.isArray(value)) return void errors.push(`${path}: debe ser una lista`);
      if (value.length > field.maxItems) errors.push(`${path}: máximo ${field.maxItems} elementos`);
      return value.map((v, i) => validateField(`${path}[${i}]`, { kind: 'string', max: field.max }, v, errors));
    }
    case 'objectArray': {
      if (!Array.isArray(value)) return void errors.push(`${path}: debe ser una lista`);
      if (value.length > field.maxItems) errors.push(`${path}: máximo ${field.maxItems} elementos`);
      return value.map((v, i) => validateObject(`${path}[${i}]`, field.fields, v, errors));
    }
  }
}

function validateObject(path: string, fields: Record<string, Field>, value: unknown, errors: string[]) {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    errors.push(`${path}: debe ser un objeto`);
    return {};
  }
  const input = value as Record<string, unknown>;
  for (const key of Object.keys(input)) if (!Object.hasOwn(fields, key)) errors.push(`${path}.${key}: campo no permitido`);
  const out: Record<string, unknown> = {};
  for (const [key, field] of Object.entries(fields)) out[key] = validateField(`${path}.${key}`, field, input[key], errors);
  return out;
}

/** Valida y normaliza el valor de una sección. Devuelve errores legibles para el panel. */
export function validateSection(
  section: ContentSection,
  value: unknown,
): { ok: true; value: Record<string, unknown> } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  const out = validateObject(section, CONTENT_SECTIONS[section] as Record<string, Field>, value, errors);
  return errors.length ? { ok: false, errors } : { ok: true, value: out };
}

// ---------------------------------------------------------------------------
// Idiomas (Etapa L2, 28/11/2026, ADR-023)
// ---------------------------------------------------------------------------

export const LOCALES = ['es', 'en', 'pt', 'de'] as const;
export type Locale = (typeof LOCALES)[number];
/** Idiomas que se traducen desde el español (el original y el respaldo). */
export const TRANSLATION_LOCALES = ['en', 'pt', 'de'] as const;
export type TranslationLocale = (typeof TRANSLATION_LOCALES)[number];

export function isTranslationLocale(v: unknown): v is TranslationLocale {
  return typeof v === 'string' && (TRANSLATION_LOCALES as readonly string[]).includes(v);
}

/** Secciones iguales en todos los idiomas: no se traducen. */
export const SHARED_SECTIONS: readonly ContentSection[] = ['settings', 'brand'];
/** Secciones que se traducen. */
export const LOCALIZED_SECTIONS = (Object.keys(CONTENT_SECTIONS) as ContentSection[]).filter((s) => !SHARED_SECTIONS.includes(s));

/** Campos de texto que igual son comunes a todos los idiomas (datos, no frases). */
const SHARED_TEXT_FIELDS: Partial<Record<ContentSection, readonly string[]>> = { contact: ['phone', 'whatsapp'] };

/** Imágenes, destinos del menú, interruptores y correos: siempre los del español. */
function isSharedKind(f: Field): boolean {
  return f.kind === 'image' || f.kind === 'enum' || f.kind === 'boolean' || f.kind === 'email';
}

function mergeObject(fields: Record<string, Field>, es: Record<string, unknown>, tr: Record<string, unknown>, sharedText: readonly string[]) {
  const out: Record<string, unknown> = {};
  for (const [key, field] of Object.entries(fields)) {
    if (isSharedKind(field) || sharedText.includes(key)) {
      out[key] = es[key];
    } else if (field.kind === 'url') {
      // Un enlace propio del idioma (p. ej. su política de privacidad) o, si no hay, el del español.
      out[key] = tr[key] ?? es[key];
    } else if (field.kind === 'objectArray') {
      const esItems = Array.isArray(es[key]) ? (es[key] as Array<Record<string, unknown>>) : [];
      const trItems = Array.isArray(tr[key]) ? (tr[key] as Array<Record<string, unknown>>) : esItems;
      // Cada ítem traducido toma los campos compartidos (p. ej. la imagen) del ítem español en la
      // misma posición; si el español tiene menos ítems, conserva los propios.
      out[key] = trItems.map((item, i) => mergeObject(field.fields, esItems[i] ?? item, item ?? {}, []));
    } else {
      out[key] = key in tr ? tr[key] : es[key];
    }
  }
  return out;
}

/**
 * Traducción de una sección con los campos compartidos tomados del español. Se aplica al guardar la
 * traducción (lo compartido no se edita por idioma) y al publicar (si en español se cambió una
 * imagen después de traducir, la traducción usa la nueva).
 */
export function mergeTranslation(section: ContentSection, es: Record<string, unknown>, tr: Record<string, unknown>): Record<string, unknown> {
  return mergeObject(CONTENT_SECTIONS[section] as Record<string, Field>, es, tr, SHARED_TEXT_FIELDS[section] ?? []);
}

/** Campos que no existen en el esquema de la sección (se rechazan, como en español). */
export function unknownFields(section: ContentSection, value: unknown): string[] {
  const out: string[] = [];
  const walk = (path: string, fields: Record<string, Field>, v: unknown) => {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return;
    for (const [key, item] of Object.entries(v)) {
      const f = fields[key];
      if (!f) out.push(`${path}.${key}: campo no permitido`);
      else if (f.kind === 'objectArray' && Array.isArray(item)) item.forEach((x, i) => walk(`${path}.${key}[${i}]`, f.fields, x));
    }
  };
  walk(section, CONTENT_SECTIONS[section] as Record<string, Field>, value);
  return out;
}
