-- ============================================================================
-- Etapa L2 (28/11/2026): contenido de la landing por idioma (es, en, pt, de). ADR-023.
-- Solo AGREGA columnas, una tabla y restricciones: no borra ni modifica datos existentes.
-- Todo lo existente queda como español ('es'), que es el original y el respaldo.
-- ============================================================================

-- Bloques de contenido: un registro por sección, clave e idioma.
ALTER TABLE "content_block" ADD COLUMN "locale" TEXT NOT NULL DEFAULT 'es';
DROP INDEX "content_block_section_key_key";
CREATE UNIQUE INDEX "content_block_section_key_locale_key" ON "content_block"("section", "key", "locale");
ALTER TABLE "content_block" ADD CONSTRAINT "content_block_locale_check" CHECK ("locale" IN ('es', 'en', 'pt', 'de'));

-- Preguntas frecuentes: cada idioma tiene su propia lista.
ALTER TABLE "faq" ADD COLUMN "locale" TEXT NOT NULL DEFAULT 'es';
ALTER TABLE "faq" ADD CONSTRAINT "faq_locale_check" CHECK ("locale" IN ('es', 'en', 'pt', 'de'));
CREATE INDEX "faq_locale_sort_order_idx" ON "faq"("locale", "sort_order");

-- Idioma de la página desde la que llegó la consulta.
ALTER TABLE "lead" ADD COLUMN "locale" TEXT;
ALTER TABLE "lead" ADD CONSTRAINT "lead_locale_check" CHECK ("locale" IS NULL OR "locale" IN ('es', 'en', 'pt', 'de'));

-- Niveles de servicio traducidos (el español sigue en service_level).
CREATE TABLE "service_level_translation" (
    "id" UUID NOT NULL,
    "level" INTEGER NOT NULL,
    "locale" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "included_items" JSONB NOT NULL,
    CONSTRAINT "service_level_translation_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "service_level_translation_locale_check" CHECK ("locale" IN ('en', 'pt', 'de'))
);
CREATE UNIQUE INDEX "service_level_translation_level_locale_key" ON "service_level_translation"("level", "locale");
ALTER TABLE "service_level_translation" ADD CONSTRAINT "service_level_translation_level_fkey"
  FOREIGN KEY ("level") REFERENCES "service_level"("level") ON DELETE CASCADE ON UPDATE CASCADE;

-- Seguridad (ADR-005): la tabla nueva queda cerrada para la Data API de Supabase, como todas.
ALTER TABLE public.service_level_translation ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.service_level_translation FROM anon, authenticated;
