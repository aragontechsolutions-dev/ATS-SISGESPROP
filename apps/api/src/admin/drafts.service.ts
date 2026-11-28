import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.ts';
import type { PricingSnapshot, PublishedProfile } from '../simulation/pricing-snapshot.ts';
import {
  CONTENT_SECTIONS,
  LOCALIZED_SECTIONS,
  SHARED_SECTIONS,
  TRANSLATION_LOCALES,
  mediaIdsIn,
  mergeTranslation,
  type ContentSection,
  type TranslationLocale,
} from './content/content-schema.ts';
import { MEDIA_STORE, type MediaStore } from './media/media-store.ts';

/** Decimal de Prisma → texto sin notación científica (formato del snapshot). */
const dec = (d: { toFixed(): string }) => d.toFixed();

export interface DraftContent {
  sections: Partial<Record<ContentSection, Record<string, unknown>>>;
  services: Array<{ level: number; name: string; description: string; items: string[] }>;
  faq: Array<{ category: string; question: string; answer: string }>;
  testimonials: Array<{ author: string; text: string }>;
  propertyTypes: Array<{ code: string; name: string }>;
  /**
   * Imágenes subidas que usa el contenido (Etapa D4): id → texto alternativo y carpeta pública
   * ("<base>/<id>/"; la web agrega "480.webp", "hero-1408.webp", etc.). Va en la publicación para
   * que una versión restaurada conserve sus imágenes.
   */
  media: Record<string, { alt: string; baseUrl: string }>;
  /**
   * Contenido en inglés, portugués y alemán (ADR-023), ya completo: lo que falta se toma del español
   * (y se informa en `missing` para avisar al publicar). Imágenes y datos compartidos: del español.
   */
  translations: Record<TranslationLocale, LocaleContent>;
}

export interface LocaleContent {
  sections: Partial<Record<ContentSection, Record<string, unknown>>>;
  services: DraftContent['services'];
  faq: DraftContent['faq'];
  /** Partes sin traducir que se muestran en español: secciones, "faq" y "niveles". */
  missing: string[];
}

/**
 * Lee el BORRADOR (lo que el administrador edita). Solo lo usan el panel
 * (simulación de prueba) y el botón Publicar. Lo público lee la publicación.
 */
@Injectable()
export class DraftsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(MEDIA_STORE) private readonly store: MediaStore,
  ) {}

  /** Parámetros del cotizador en borrador. null si falta la configuración de viáticos (base). */
  async buildPricing(): Promise<PricingSnapshot | null> {
    const [travel, profiles, params] = await Promise.all([
      this.prisma.travelConfig.findFirst({ orderBy: { id: 'asc' } }),
      this.prisma.calcProfile.findMany({
        include: { propertyType: { select: { code: true } } },
        orderBy: [{ propertyType: { sortOrder: 'asc' } }, { serviceLevel: 'asc' }],
      }),
      this.prisma.pricingParam.findMany(),
    ]);
    if (!travel) return null;

    const publishedProfiles: PublishedProfile[] = profiles.map((p) => ({
      propertyTypeCode: p.propertyType.code,
      serviceLevel: p.serviceLevel,
      visitsPerMonth: dec(p.visitsPerMonth),
      hoursPerVisit: dec(p.hoursPerVisit),
      travelHours: dec(p.travelHours),
      adminHours: dec(p.adminHours),
      coordHours: dec(p.coordHours),
      staffHours: dec(p.staffHours),
      hourlyRate: dec(p.hourlyRate),
      fixedCosts: dec(p.fixedCosts),
      premiumPct: dec(p.premiumPct),
      highCoef: dec(p.highCoef),
      highMonths: dec(p.highMonths),
    }));

    return {
      travel: {
        baseLabel: travel.baseLabel,
        baseLat: Number(travel.baseLat),
        baseLng: Number(travel.baseLng),
        freeRadiusKm: dec(travel.freeRadiusKm),
        routeFactor: dec(travel.routeFactor),
        costPerKm: dec(travel.costPerKm),
        mode: travel.mode,
      },
      profiles: publishedProfiles,
      params: Object.fromEntries(params.map((p) => [p.key, dec(p.value)])),
    };
  }

  /** Contenido de la landing en borrador. */
  async buildContent(): Promise<DraftContent> {
    const [blocks, services, faq, testimonials, propertyTypes] = await Promise.all([
      this.prisma.contentBlock.findMany({ where: { key: 'main' } }),
      this.prisma.serviceLevel.findMany({ orderBy: { level: 'asc' }, include: { translations: true } }),
      this.prisma.faq.findMany({ where: { visible: true }, orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] }),
      this.prisma.testimonial.findMany({ where: { visible: true }, orderBy: { authorizedAt: 'desc' } }),
      this.prisma.propertyType.findMany({ orderBy: { sortOrder: 'asc' } }),
    ]);
    const sections: DraftContent['sections'] = {};
    for (const b of blocks) {
      if (b.locale === 'es' && Object.hasOwn(CONTENT_SECTIONS, b.section)) {
        sections[b.section as ContentSection] = b.value as Record<string, unknown>;
      }
    }
    const esServices = services.map((s) => ({
      level: s.level,
      name: s.name,
      description: s.description,
      items: Array.isArray(s.includedItems) ? (s.includedItems as string[]) : [],
    }));
    const faqOf = (locale: string) =>
      faq.filter((f) => f.locale === locale).map((f) => ({ category: f.category, question: f.question, answer: f.answer }));
    const esFaq = faqOf('es');

    const translations = {} as Record<TranslationLocale, LocaleContent>;
    for (const locale of TRANSLATION_LOCALES) {
      const missing: string[] = [];
      const tSections: LocaleContent['sections'] = {};
      for (const name of SHARED_SECTIONS) if (sections[name]) tSections[name] = sections[name];
      for (const name of LOCALIZED_SECTIONS) {
        const es = sections[name];
        const tr = blocks.find((b) => b.locale === locale && b.section === name)?.value as Record<string, unknown> | undefined;
        if (tr && es) tSections[name] = mergeTranslation(name, es, tr);
        else if (es) {
          tSections[name] = es;
          missing.push(name);
        }
      }
      const tServices = services.map((s, i) => {
        const t = s.translations.find((x) => x.locale === locale);
        if (!t) return esServices[i]!;
        return { level: s.level, name: t.name, description: t.description, items: Array.isArray(t.includedItems) ? (t.includedItems as string[]) : [] };
      });
      if (services.some((s) => !s.translations.some((x) => x.locale === locale))) missing.push('niveles');
      const tFaq = faqOf(locale);
      if (tFaq.length === 0 && esFaq.length > 0) missing.push('faq');
      translations[locale] = { sections: tSections, services: tServices, faq: tFaq.length ? tFaq : esFaq, missing };
    }
    const ids = [...mediaIdsIn(sections)];
    const assets = ids.length ? await this.prisma.mediaAsset.findMany({ where: { id: { in: ids } } }) : [];
    const media: DraftContent['media'] = {};
    for (const a of assets) media[a.id] = { alt: a.altText, baseUrl: `${this.store.publicBaseUrl}${a.storagePath}/` };
    return {
      sections,
      media,
      translations,
      services: esServices,
      faq: esFaq,
      testimonials: testimonials.map((t) => ({ author: t.author, text: t.text })),
      propertyTypes: propertyTypes.map((t) => ({ code: t.code, name: t.name })),
    };
  }

  /** Imágenes subidas que el contenido usa pero ya no existen (no se puede publicar con huecos). */
  missingMedia(content: DraftContent): string[] {
    return [...mediaIdsIn(content.sections)].filter((id) => !Object.hasOwn(content.media, id));
  }

  /** Secciones de contenido que faltan en el borrador (no se puede publicar incompleto). */
  missingSections(content: DraftContent): ContentSection[] {
    return (Object.keys(CONTENT_SECTIONS) as ContentSection[]).filter((s) => !content.sections[s]);
  }
}
