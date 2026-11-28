import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsDateString, IsDefined, IsIn, IsInt, IsOptional, IsString, Length, Matches, Max, Min } from 'class-validator';
import { LOCALES, type Locale } from './content-schema.ts';

/** Idioma del contenido (?locale=): es (por defecto), en, pt o de. Lista cerrada (ADR-023). */
export class LocaleQueryDto {
  @IsOptional()
  @IsIn(LOCALES)
  locale?: Locale;
}

/** El valor se valida con el esquema de la sección (content-schema.ts). */
export class UpdateSectionDto {
  @IsDefined()
  value!: unknown;
}

export class UpdateServiceLevelDto {
  @IsString()
  @Length(3, 80)
  name!: string;

  @IsString()
  @Length(3, 400)
  description!: string;

  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @Length(2, 160, { each: true })
  items!: string[];
}

export class FaqDto {
  /** Categoría del acordeón (p. ej. "Costos y contratación"). Agrupa las preguntas en la web. */
  @IsString()
  @Length(2, 60)
  @Matches(/^[^\u0000-\u001F\u007F]+$/, { message: 'category: sin caracteres de control' })
  category!: string;

  @IsString()
  @Length(5, 200)
  question!: string;

  @IsString()
  @Length(5, 2000)
  answer!: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(999)
  sortOrder!: number;

  @IsBoolean()
  visible!: boolean;

  /** Idioma de la pregunta (por defecto, español). Cada idioma tiene su propia lista. */
  @IsOptional()
  @IsIn(LOCALES)
  locale?: Locale;
}

/** Testimonios: solo reales y con fecha de autorización del autor (plan, sección 4.1). */
export class TestimonialDto {
  @IsString()
  @Length(2, 120)
  author!: string;

  @IsString()
  @Length(10, 1000)
  text!: string;

  @IsDateString({ strict: true })
  authorizedAt!: string;

  @IsBoolean()
  visible!: boolean;
}
