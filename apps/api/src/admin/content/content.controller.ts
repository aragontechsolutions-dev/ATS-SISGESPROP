import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.ts';
import type { Prisma } from '../../generated/prisma/client.ts';
import type { AdminPrincipal } from '../../auth/auth.guard.ts';
import { CurrentAdmin } from '../current-admin.decorator.ts';
import { audit } from '../audit.ts';
import { DraftsService } from '../drafts.service.ts';
import { CONTENT_SECTIONS, LOCALIZED_SECTIONS, isContentSection, mediaIdsIn, mergeTranslation, unknownFields, validateSection } from './content-schema.ts';
import { FaqDto, LocaleQueryDto, TestimonialDto, UpdateSectionDto, UpdateServiceLevelDto } from './content.dto.ts';

/**
 * Edición de contenidos (BORRADOR). Los cambios no llegan a la web hasta "Publicar".
 * Todas las rutas exigen administrador con 2FA (guard global) y quedan auditadas.
 */
@Controller('admin/content')
export class AdminContentController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly drafts: DraftsService,
  ) {}

  /**
   * Contenido en borrador de un idioma (?locale=es|en|pt|de; por defecto, español).
   * - Español: todo el contenido + qué secciones faltan para poder publicar.
   * - Otros idiomas: lo traducido (sin respaldo) + el español como referencia para traducir.
   */
  @Get()
  async getAll(@Query() q: LocaleQueryDto) {
    const locale = q.locale ?? 'es';
    const content = await this.drafts.buildContent();
    const [faq, testimonials] = await Promise.all([
      this.prisma.faq.findMany({ where: { locale }, orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] }),
      this.prisma.testimonial.findMany({ orderBy: { authorizedAt: 'desc' } }),
    ]);
    if (locale === 'es') {
      return {
        locale,
        sections: content.sections,
        sectionNames: Object.keys(CONTENT_SECTIONS),
        missingSections: this.drafts.missingSections(content),
        services: content.services,
        faq,
        testimonials,
        propertyTypes: content.propertyTypes,
      };
    }
    const [blocks, levelTranslations] = await Promise.all([
      this.prisma.contentBlock.findMany({ where: { key: 'main', locale } }),
      this.prisma.serviceLevelTranslation.findMany({ where: { locale }, orderBy: { level: 'asc' } }),
    ]);
    return {
      locale,
      // Solo lo traducido: una sección ausente se muestra en español en la web.
      sections: Object.fromEntries(blocks.filter((b) => isContentSection(b.section)).map((b) => [b.section, b.value])),
      sectionNames: LOCALIZED_SECTIONS,
      missing: content.translations[locale].missing,
      reference: { sections: content.sections, services: content.services },
      services: levelTranslations.map((t) => ({
        level: t.level,
        name: t.name,
        description: t.description,
        items: Array.isArray(t.includedItems) ? (t.includedItems as string[]) : [],
      })),
      faq,
    };
  }

  @Put('sections/:section')
  async updateSection(
    @Param('section') section: string,
    @Query() q: LocaleQueryDto,
    @Body() dto: UpdateSectionDto,
    @CurrentAdmin() admin: AdminPrincipal,
  ) {
    if (!isContentSection(section)) throw new NotFoundException('Sección inexistente');
    const locale = q.locale ?? 'es';
    let input = dto.value;
    if (locale !== 'es') {
      if (!LOCALIZED_SECTIONS.includes(section)) {
        throw new BadRequestException({ message: 'Contenido inválido', errors: [`${section}: es igual en todos los idiomas (se edita en español)`] });
      }
      const foreign = unknownFields(section, input);
      if (foreign.length) throw new BadRequestException({ message: 'Contenido inválido', errors: foreign });
      // Lo compartido (imágenes, destinos del menú, teléfono, WhatsApp, correo) es siempre el del
      // español: se toma de ahí y no se edita por idioma.
      const es = await this.prisma.contentBlock.findUnique({ where: { section_key_locale: { section, key: 'main', locale: 'es' } } });
      if (es && input && typeof input === 'object' && !Array.isArray(input)) {
        input = mergeTranslation(section, es.value as Record<string, unknown>, input as Record<string, unknown>);
      }
    }
    const result = validateSection(section, input);
    if (!result.ok) throw new BadRequestException({ message: 'Contenido inválido', errors: result.errors });
    // Imágenes subidas (Etapa D4): deben existir. Evita referencias a ids inventados.
    const mediaIds = [...mediaIdsIn(result.value)];
    if (mediaIds.length) {
      const found = await this.prisma.mediaAsset.count({ where: { id: { in: mediaIds } } });
      if (found !== mediaIds.length) {
        throw new BadRequestException({ message: 'Contenido inválido', errors: [`${section}: la imagen elegida no existe`] });
      }
    }

    // Ya validado y normalizado por el esquema de la sección.
    const value = result.value as Prisma.InputJsonValue;
    const where = { section_key_locale: { section, key: 'main', locale } };
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.contentBlock.findUnique({ where });
      const after = await tx.contentBlock.upsert({
        where,
        create: { section, key: 'main', locale, value, updatedById: admin.id },
        update: { value, updatedById: admin.id },
      });
      await audit(tx, admin.id, 'UPDATE', 'content_block', locale === 'es' ? section : `${section}:${locale}`, before?.value ?? null, after.value);
      return { section, locale, value: after.value };
    });
  }

  @Put('service-levels/:level')
  async updateServiceLevel(
    @Param('level', ParseIntPipe) level: number,
    @Query() q: LocaleQueryDto,
    @Body() dto: UpdateServiceLevelDto,
    @CurrentAdmin() admin: AdminPrincipal,
  ) {
    if (level < 1 || level > 3) throw new NotFoundException('Nivel inexistente');
    const locale = q.locale ?? 'es';
    const data = { name: dto.name.trim(), description: dto.description.trim(), includedItems: dto.items.map((i) => i.trim()) };
    return this.prisma.$transaction(async (tx) => {
      const base = await tx.serviceLevel.findUnique({ where: { level } });
      if (!base) throw new NotFoundException('Nivel inexistente');
      if (locale === 'es') {
        const after = await tx.serviceLevel.update({ where: { level }, data });
        await audit(tx, admin.id, 'UPDATE', 'service_level', String(level), base, after);
        return after;
      }
      const where = { level_locale: { level, locale } };
      const before = await tx.serviceLevelTranslation.findUnique({ where });
      const after = await tx.serviceLevelTranslation.upsert({ where, create: { level, locale, ...data }, update: data });
      await audit(tx, admin.id, 'UPDATE', 'service_level_translation', `${level}:${locale}`, before, after);
      return after;
    });
  }

  // ---------------- Preguntas frecuentes ----------------

  @Post('faq')
  async createFaq(@Body() dto: FaqDto, @CurrentAdmin() admin: AdminPrincipal) {
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.faq.create({
        data: { ...dto, locale: dto.locale ?? 'es', category: dto.category.trim(), question: dto.question.trim(), answer: dto.answer.trim() },
      });
      await audit(tx, admin.id, 'CREATE', 'faq', created.id, null, created);
      return created;
    });
  }

  @Put('faq/:id')
  async updateFaq(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: FaqDto, @CurrentAdmin() admin: AdminPrincipal) {
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.faq.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('Pregunta inexistente');
      // El idioma de una pregunta no cambia al editarla.
      const { locale: _ignored, ...rest } = dto;
      const after = await tx.faq.update({ where: { id }, data: { ...rest, category: dto.category.trim(), question: dto.question.trim(), answer: dto.answer.trim() } });
      await audit(tx, admin.id, 'UPDATE', 'faq', id, before, after);
      return after;
    });
  }

  @Delete('faq/:id')
  @HttpCode(204)
  async deleteFaq(@Param('id', new ParseUUIDPipe()) id: string, @CurrentAdmin() admin: AdminPrincipal): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const before = await tx.faq.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('Pregunta inexistente');
      await tx.faq.delete({ where: { id } });
      await audit(tx, admin.id, 'DELETE', 'faq', id, before, null);
    });
  }

  // ---------------- Testimonios ----------------

  private checkAuthorizedAt(value: string): Date {
    const date = new Date(value);
    if (date.getTime() > Date.now()) throw new BadRequestException('La fecha de autorización no puede ser futura');
    return date;
  }

  @Post('testimonials')
  async createTestimonial(@Body() dto: TestimonialDto, @CurrentAdmin() admin: AdminPrincipal) {
    const authorizedAt = this.checkAuthorizedAt(dto.authorizedAt);
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.testimonial.create({
        data: { author: dto.author.trim(), text: dto.text.trim(), authorizedAt, visible: dto.visible },
      });
      await audit(tx, admin.id, 'CREATE', 'testimonial', created.id, null, created);
      return created;
    });
  }

  @Put('testimonials/:id')
  async updateTestimonial(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: TestimonialDto,
    @CurrentAdmin() admin: AdminPrincipal,
  ) {
    const authorizedAt = this.checkAuthorizedAt(dto.authorizedAt);
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.testimonial.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('Testimonio inexistente');
      const after = await tx.testimonial.update({
        where: { id },
        data: { author: dto.author.trim(), text: dto.text.trim(), authorizedAt, visible: dto.visible },
      });
      await audit(tx, admin.id, 'UPDATE', 'testimonial', id, before, after);
      return after;
    });
  }

  @Delete('testimonials/:id')
  @HttpCode(204)
  async deleteTestimonial(@Param('id', new ParseUUIDPipe()) id: string, @CurrentAdmin() admin: AdminPrincipal): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const before = await tx.testimonial.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('Testimonio inexistente');
      await tx.testimonial.delete({ where: { id } });
      await audit(tx, admin.id, 'DELETE', 'testimonial', id, before, null);
    });
  }
}
