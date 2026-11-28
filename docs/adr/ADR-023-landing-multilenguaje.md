# ADR-023: Landing en cuatro idiomas (español, inglés, portugués y alemán)

**Fecha:** 28/11/2026 · **Estado:** Aceptada (traducciones en borrador, pendientes de revisión nativa)
· **Relacionadas:** ADR-011, ADR-014, ADR-018, ADR-022

## Contexto

El cliente pidió que la landing se pueda ver en **español (por defecto), inglés, portugués y
alemán**. El público objetivo incluye propietarios extranjeros: Argentina y Brasil, Europa y
Estados Unidos.

## Decisiones del usuario (28/11/2026)

1. **Traducciones:** borrador hecho por el desarrollo y revisado por el cliente o una persona nativa.
2. **Edición desde el panel**, por idioma.
3. **Una dirección por idioma:** `/` (español), `/en/`, `/pt/` y `/de/`, para SEO y para poder
   compartir enlaces por idioma.

## Decisiones técnicas

### Web

- **Cada idioma es una página prerenderizada**, con:
  - `lang` (`pt-BR` para portugués);
  - `canonical` propio;
  - `hreflang` de los 4 idiomas más `x-default` (español);
  - `og:locale` y `og:locale:alternate`;
  - JSON-LD con `inLanguage`.

  El sitemap enlaza las versiones entre sí (`xhtml:link`). Funciona sin JavaScript.
- **Textos fijos** (`apps/web/src/i18n.ts`): botones, etiquetas, avisos, mensajes de la API, textos
  para lectores de pantalla, textos alternativos de las 16 imágenes y nombres de los tipos de
  propiedad, en los 4 idiomas. El español quedó idéntico al anterior.
- **Idioma activo:** se fija **una vez antes de renderizar**, en el navegador según la ruta y en el
  prerender una vez por idioma. Los componentes lo leen a través de enlaces vivos de ES modules, sin
  un contexto de React, así que el cambio en los componentes es mínimo y la hidratación coincide con
  el HTML prerenderizado.
- **Selector de idioma:**
  - en escritorio, un `<details>` nativo: funciona con teclado y sin JavaScript y ocupa poco, porque
    el alemán alarga el menú;
  - en móvil, enlaces dentro del menú;
  - cada enlace lleva `lang` y `hrefLang`, y `aria-current` marca el idioma activo;
  - el nombre accesible incluye el texto visible (WCAG 2.5.3).
- **Formatos y extras:** montos y distancias con el formato de cada idioma; Turnstile en el idioma de
  la página; la consulta registra en qué idioma llegó.

### Base, API y panel

- **Modelo:** `content_block.locale` (única por sección, clave e idioma), `faq.locale`,
  `lead.locale` y la tabla nueva `service_level_translation`. Hay restricciones `CHECK` con la lista
  cerrada de idiomas, y la tabla nueva tiene RLS y `REVOKE` (ADR-005). La migración solo agrega
  columnas.
- **El español es el original y el respaldo.** Lo que falta en un idioma se muestra en español y se
  avisa al publicar ("Inglés: N partes sin traducir se muestran en español").
- **Lo compartido sale siempre del español:** imágenes, destinos del menú, interruptores, correo,
  teléfono y WhatsApp. Se aplica al guardar una traducción y otra vez al publicar, así que si se
  cambia una imagen en español, cambia en todos los idiomas. Las secciones *Ajustes* y *Marca* no se
  traducen.
- **Validación:** el idioma (`?locale=`) se valida contra una lista cerrada. Las traducciones pasan
  el mismo esquema que el español; se rechazan campos desconocidos, también dentro de las listas. La
  auditoría registra el idioma (por ejemplo, `hero:en`).
- **Panel:**
  - pestañas Español / English / Português / Deutsch;
  - al traducir: precarga con el español y el original asociado a cada campo como referencia;
  - sin campos compartidos;
  - listas con los mismos ítems que en español;
  - niveles y preguntas por idioma.

### Borrador de traducciones (`apps/api/prisma/i18n/`)

- `es.json` tiene los textos originales; `en.json`, `pt.json` (Brasil) y `de.json` (formal, *Sie*)
  son el **borrador**.
- `generate-seed.py` regenera el bloque del seed. Cada parte se carga **solo si su texto en español
  sigue siendo el original**: si el cliente editó una sección, la traducción ya no corresponde y esa
  sección queda "sin traducir". Nunca pisa traducciones existentes y se puede ejecutar varias veces.
- Una prueba valida cada traducción contra el esquema del panel (largos y campos) y contra los
  límites de niveles y preguntas.

### Respaldo sin publicación (corrección del 28/11/2026)

En producción todavía **no hay ninguna publicación** (`/public/content` responde 404). En ese caso la
web usa su contenido de respaldo (`FALLBACK_CONTENT` en `apps/web/src/content.ts`), que estaba solo en
español: en `/en/`, `/pt/` y `/de/` se traducían únicamente los textos fijos de la interfaz.

- El respaldo de cada idioma se arma con **el mismo borrador del seed** (`apps/api/prisma/i18n/*.json`),
  importado en el build: una sola fuente para la base y para la web.
- Lo compartido (imágenes, destinos del menú, teléfono, WhatsApp, correo) sale siempre del español,
  igual que en la API.
- Los niveles de servicio del respaldo ahora salen de `es.json` (antes estaban repetidos en el código y
  no coincidían con la base).
- `provisional: false` en el respaldo: el cliente aprobó la landing. Sin aviso ni `noindex`.
- Con una publicación, manda lo publicado (sin cambios).

## Consecuencias y pendientes

- **Aprobación del cliente (28/11/2026):** se quita el aviso de vista previa. En la base,
  *Ajustes generales → Contenido provisorio* sigue marcado: hay que desmarcarlo en el panel antes de
  publicar, o el aviso vuelve con la primera publicación.
- **Revisión nativa recomendada** (P-19): textos de contrato, fondos y privacidad sobre todo.
- **Logo:** dice "Gestión de Propiedades" dentro de la imagen y se muestra igual en todos los idiomas.
- **Política de privacidad y términos:** cada idioma puede tener su propio enlace (en el pie). Si
  falta, se usa el del español.
- **Voseo y tuteo:** el español mezcla ("¿Tenés…?" en las preguntas frecuentes y "Cuéntanos" en el
  resto). Lo decide el cliente.

## Verificado

- **API:** 137/137. Incluye:
  - la combinación con lo compartido;
  - secciones comunes no traducibles;
  - idiomas fuera de la lista;
  - campos extra rechazados;
  - publicación con respaldo y avisos;
  - imagen nueva del español llega a la traducción;
  - idioma de la consulta;
  - validación del borrador.
- **Migración:** `prisma migrate diff` vacío; aplicada sobre una base existente, conserva los datos.
- **Seed:** probado en una instalación nueva y en una base tipo producción con una sección editada,
  dos ejecuciones seguidas sin duplicar.
- **e2e en limpio:**
  - landing 15;
  - panel 21 (traducir la portada);
  - accesibilidad 23 (pestaña de traducción);
  - formulario 15;
  - **idiomas 10:** se recompila la web con lo publicado y se comprueba en cada idioma `lang`,
    textos, `canonical`, `hreflang`, cotizador oculto, axe en escritorio y móvil, encabezado sin
    desborde de 1024 a 1920 px, selector y sitemap.
