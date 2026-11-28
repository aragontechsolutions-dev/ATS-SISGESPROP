# Seguridad

Regla base: **el navegador nunca accede a la base de datos**. Todo pasa por la API.
Cada control lleva su verificación automática (archivo de prueba entre paréntesis).

## 1. Controles implementados (bloques A, B, C y D)

| Funcionalidad | Riesgo | Control | Verificación |
|---|---|---|---|
| Base de datos | Exposición pública por la Data API de Supabase (caso UpGuard, 16.326 bases, 09/2026) | RLS activa en las 18 tablas (incluida `_prisma_migrations`) sin políticas, más `REVOKE ALL` a `anon`/`authenticated` en tablas, secuencias, funciones y privilegios por defecto | `integration.test.ts` › *el rol anon no puede leer ninguna tabla* |
| Registro de cambios | Borrado o alteración de rastros | Trigger que rechaza UPDATE, DELETE y TRUNCATE en `audit_log` (también en cascada) | *audit_log rechaza UPDATE y DELETE* |
| Cotizador público | Robo de la estructura de precios | Cálculo en el servidor; la respuesta solo trae totales, distancia y viático; valor hora, prima y perfil nunca salen | *nunca expone valor hora, prima ni el perfil* |
| Idiomas (28/11/2026) | Inyección por el parámetro de idioma; traducciones que cambien imágenes o enlaces; datos inválidos | `?locale=` y `locale` de la consulta: lista cerrada (`IsIn`) y `CHECK` en la base; ajustes y marca no traducibles; lo compartido (imágenes, menú, contacto) siempre del español; traducciones con el mismo esquema y campos desconocidos rechazados; tabla nueva con RLS y REVOKE ([ADR-023](adr/ADR-023-landing-multilenguaje.md)) | `i18n.test.ts` (API) › *rechaza traducir secciones comunes…*, *idiomas fuera de la lista*; `integration.test.ts` › *anon no puede leer ninguna tabla* (incluye la nueva) |
| Cotizador oculto (28/11/2026) | Que se obtengan montos llamando a la API aunque la web no los muestre | Con *Mostrar el cotizador* apagado (por defecto) en la publicación vigente, `/public/simulations` y `/public/travel-estimate` responden 404; solo `true` explícito lo activa ([ADR-022](adr/ADR-022-interruptor-del-cotizador.md)) | `public.test.ts` › *cotizador oculto…* (4 casos); e2e › *cotizador oculto (valor por defecto)…* |
| Cotizador público | Abuso / scraping | 10 simulaciones por minuto por IP (global: 60/min) | *429 al superar 10 simulaciones por minuto* |
| Cotizador público | Precio erróneo publicado al instante | Calcula solo con la última **publicación**, nunca con el borrador | *calcula con la publicación vigente* |
| Mapa | Coordenadas manipuladas | El servidor valida rango y recalcula todo; rechaza puntos fuera de Uruguay | *422 fuera de Uruguay*, `unit.test.ts` (contorno real) |
| Entradas | Inyección / campos inesperados | DTO con `class-validator`, `whitelist` + `forbidNonWhitelisted`, código de tipo con patrón `^[A-Z0-9_]{2,40}$`, Prisma parametrizado (sin `$queryRawUnsafe` en la app) | *400 ante campos extra o valores inválidos* |
| Entradas | Cuerpos enormes | Límite JSON 20 KB | *413 si el cuerpo supera 20 KB* |
| Panel admin | Token falsificado | JWT verificado con JWKS de Supabase: firma, `iss`, `aud=authenticated`, `exp`; algoritmos solo ES256/RS256 (se rechaza HS256/`none`) | *401 con token firmado por otra clave / HS256 / vencido / emisor o audiencia incorrectos* |
| Panel admin | Robo de contraseña | Segundo factor obligatorio: claim `aal` = `aal2` | *403 sin segundo factor* |
| Panel admin | Escalada de privilegios | Rol leído de `admin_profile` en la base, nunca del token ni de `user_metadata`; deny-by-default (solo `@Public()` abre rutas) | *403 si el usuario no tiene perfil* |
| Comunicación web ↔ API | Llamadas desde sitios no autorizados | CORS con lista exacta, sin `*`, sin cookies; `https` obligatorio en producción | *CORS: solo el origen permitido*, `unit.test.ts` › loadConfig |
| Cabeceras | XSS, clickjacking, sniffing | `helmet` (CSP, HSTS, nosniff, frame-options…), sin `X-Powered-By` | *GET /health responde ok con cabeceras de seguridad* |
| Datos personales (Ley 18.331) | IP como dato personal | IP guardada como HMAC-SHA256 con secreto del servidor (un SHA-256 simple de IPv4 se revierte por fuerza bruta) | *guarda la simulación… con la IP como HMAC* |
| Imágenes de la web | Contenido externo o rutas manipuladas desde el panel | Lista cerrada de 16 claves validada en la API (nunca URLs); WebP sin metadatos (sin EXIF, C2PA ni ICC) servidos desde el propio sitio; CSP sin cambios ([ADR-018](adr/ADR-018-contenido-f1-e-imagenes.md)) | `admin.test.ts` › *solo acepta imágenes de la lista cerrada* |
| Consulta: país y ubicación | Inyección o datos excesivos | Opcionales, de 2 a 60 y de 2 a 120 caracteres, sin caracteres de control ni `<>`; no se pide la dirección exacta (minimización); en el CSV, neutralización de fórmulas | `public.test.ts` › *guarda país…*; `admin.test.ts` › *lista y exporta país…* |
| Mapa de la base (panel) | Envío de datos a terceros; respuesta manipulada | Nominatim solo recibe el texto buscado (dirección de la empresa); se usan 3 campos validados de la respuesta y se muestran como texto; `connect-src` del panel limitado a ese host. El panel usa `no-referrer`; solo las teselas y la búsqueda de OpenStreetMap envían el origen (`strict-origin`, nunca la ruta), porque OSM lo exige ([ADR-019](adr/ADR-019-busqueda-direcciones-nominatim.md)) | e2e del panel con Nominatim simulado (incluye el Referer enviado) |
| Botón de WhatsApp | Enlace manipulado | Solo dígitos del número cargado en el panel → `https://wa.me/<dígitos>`, con `rel="noopener noreferrer"`; sin scripts de terceros | revisión de código |
| Disponibilidad (Render gratuito) | La API dormida hace fallar el cotizador y el formulario | La web espera a que `/health` responda (máximo 90 s), con aviso accesible; la API corta la conexión a la base a los 10 s si no responde ([ADR-017](adr/ADR-017-api-dormida-render.md)) | e2e › *API dormida…* |
| Configuración | Arranque inseguro o mal configurado | La API no arranca sin variables críticas, con secreto corto, con URLs `http` en producción, con valores entre comillas o con una `DATABASE_URL` que no sea `postgresql://`. Los mensajes nunca muestran el valor, que puede llevar la contraseña | `unit.test.ts` › loadConfig |
| Formulario de consultas | Spam y bots | Turnstile verificado en el servidor antes de tocar la base, falla cerrado y con `hostname` validado; 5 envíos/min por IP | `public.test.ts` › *403 y nada guardado si el anti-spam falla*, *429 al superar 5 consultas*; `unit.test.ts` › TurnstileVerifier; e2e |
| Formulario de consultas | Datos personales sin consentimiento (Ley 18.331) | `consent` debe ser exactamente `true`; consulta y consentimiento (versión de la política e IP como HMAC) en una transacción; datos mínimos con longitudes máximas | *guarda la consulta y el consentimiento*, *400 sin consentimiento…* |
| Formulario de consultas | Manipulación de estado / asociación ajena | Campos extra rechazados (p. ej. `status`); la simulación se asocia solo si es reciente (< 24 h) y no está asociada a otra | *400… campos extra*, *adjunta la simulación una sola vez* |
| Aviso de consultas | Fuga de datos por logs | Los logs del aviso registran solo el id de la consulta y el código HTTP; nunca la clave ni datos del visitante | revisión de código |
| Aviso de consultas (Resend) | Datos personales en el proveedor de email y en bandejas de correo (Ley 18.331) | El email **no incluye datos del visitante**: solo avisa y enlaza al panel (2FA). API key con permiso solo de envío para el dominio, guardada solo en Render. `Idempotency-Key` contra duplicados. Tiempo máximo de 10 s. Un fallo no impide guardar la consulta ([ADR-015](adr/ADR-015-aviso-email-resend.md)) | `unit.test.ts` › *ResendLeadNotifier* |
| Configuración del aviso | Producción sin aviso (consultas que nadie ve) | La API no arranca en producción sin las 4 variables de Resend; emails y `https` validados | `unit.test.ts` › *Resend: obligatorio en producción…*; arranque real verificado |
| Web (navegador) | XSS / inyección de recursos | CSP en `<meta>`: scripts solo propios + Turnstile, `connect-src` limitado a la API, imágenes solo propias + teselas OSM, `object-src 'none'`; JSON-LD con `<` escapado; React escapa todo el texto (no se usa HTML crudo) | e2e › *sin errores de consola (incluye violaciones CSP)* |
| Web (navegador) | Clickjacking, sniffing, permisos | `vercel.json`: `frame-ancestors 'none'`, `X-Frame-Options DENY`, HSTS, nosniff, Referrer-Policy y Permissions-Policy (sin cámara, micrófono, geolocalización ni pagos) | revisión al desplegar |
| Migraciones en el build de Render | El build tiene acceso a la base (`DIRECT_URL`) | Mismas credenciales que `DATABASE_URL`, sin exposición nueva. `npm ci --ignore-scripts` impide que los scripts de instalación de terceros se ejecuten con esa variable disponible. La comprobación previa nunca imprime la cadena | Simulación con base vacía y repetida (08/11/2026) |
| Web en Vercel | `Access-Control-Allow-Origin: *` en los archivos estáticos (Vercel la agrega por defecto; no está en `vercel.json`) | **Aceptado:** solo permite leer el HTML y los recursos que ya son públicos; Vercel no envía cookies ni credenciales con ella. Los datos sensibles están en la API, que tiene CORS con orígenes exactos | Cabeceras verificadas en producción (08/11/2026) |
| Web en Vercel | HSTS con `preload` | La cabecera lo declara, pero **no** se inscribió el dominio en hstspreload.org: es difícil de revertir y obliga a HTTPS en todos los subdominios. Decisión pendiente | Cabeceras verificadas en producción (08/11/2026) |
| Web (navegador) | Secretos en el frontend | Solo variables `VITE_*` públicas; la clave secreta de Turnstile vive solo en la API | revisión de código |
| Contenido | Publicar textos no aprobados | Banner "Contenido provisorio" y `noindex, nofollow` mientras el contenido sea provisorio; sello de RC oculto sin póliza (P-15) | e2e › *banner…* |
| Panel: contenidos | Datos arbitrarios / XSS almacenado | Esquema por sección (solo campos conocidos, tipos y longitudes máximas, sin caracteres de control); URLs solo `https`; menú solo con anclas propias; React escapa todo el texto | `admin.test.ts` › *contenidos* |
| Panel: precios | Parámetros que rompen el cotizador | Decimales con formato estricto; cada perfil se valida con el motor real; base de operaciones dentro de Uruguay; factor de ruta entre 1 y 3; parámetros en lista cerrada | `admin.test.ts` › *precios y viáticos* |
| Panel: publicar | Error de tipeo en producción | Borrador → simulación de prueba → publicar; 422 si falta contenido; restaurar sin borrar historial | *publicar y restaurar*; e2e del panel |
| Panel: auditoría | Cambios sin rastro | `audit_log` con antes/después en la **misma transacción**; administradores desactivables, no borrables ([ADR-012](adr/ADR-012-administradores-se-desactivan.md)) | *guarda una sección… y la audita*; *un administrador con historial no se puede borrar* |
| Panel: consultas | Fuga de datos personales; inyección de fórmulas en Excel | Solo con 2FA; exportación auditada; celdas `= + - @` neutralizadas con apóstrofo; descarga sin token en la URL | *CSV: neutraliza fórmulas…* |
| Panel: recuperar contraseña | Toma de la cuenta con acceso al email; enumeración de cuentas; tokens en la URL | Código por email (no enlace) **más 2FA obligatorio**: Supabase exige `aal2` para cambiar la contraseña con 2FA activo (verificado en su código). Mismo mensaje exista o no el email. Mínimo 12 caracteres. Al cambiarla se cierran todas las sesiones ([ADR-016](adr/ADR-016-recuperacion-de-contrasena.md)) | e2e del panel › *recuperar contraseña…*; axe |
| Panel: ver contraseña | Exposición por mirada ajena (*shoulder surfing*) | El campo arranca oculto; el botón solo cambia el `type` en el navegador; el manual advierte usarlo solo sin observadores | e2e › *ojo de la contraseña* |
| Imágenes subidas: archivo malicioso | SVG/HTML con scripts, políglotas, fallas del decodificador (TIFF, HEIF, PDF) | Firma binaria JPEG/PNG/WebP; **lectores de libvips bloqueados** salvo esos tres; la imagen se **redibuja** en WebP nuevo (no se conserva ningún byte del original) ([ADR-020](adr/ADR-020-imagenes-subidas-storage.md)) | `media.test.ts` › *rechaza archivos que no son imágenes…*, *libvips tiene bloqueados los lectores…*; e2e › *imágenes: … rechazar un archivo falso* |
| Imágenes subidas: datos ocultos | GPS de la propiedad, cámara y autor en el EXIF/XMP | Se eliminan EXIF, XMP, IPTC e ICC al redibujar | *genera los 5 WebP … SIN metadatos (GPS, cámara)* |
| Imágenes subidas: agotar el servidor | Archivos enormes o bombas de descompresión (Render: 512 MB) | 10 MB y 40 MP como máximo, de a una imagen por vez, `sharp` con un hilo y sin caché, 20 subidas por minuto | *rechaza archivos de más de 10 MB (413)*, *bomba de descompresión* |
| Imágenes subidas: Storage | Escritura por terceros; filtración de la clave | Bucket público **de solo lectura** y sin políticas; solo la API escribe, con la clave secreta, que nunca llega al navegador ni a los logs; rutas `<uuid>/<tamaño>.webp` generadas en el servidor; se rechaza la clave pública | *un error de Storage no expone la clave*, *rechaza rutas fuera del formato*, *rechaza la clave pública* |
| Imágenes: subida masiva (panel) | Miniaturas de archivos locales; abrir un archivo soltado fuera de la zona | Miniaturas con URLs `blob:` locales (CSP del panel: `blob:` solo en `img-src`), liberadas al quitar o salir; el navegador solo avisa, la API valida todo; soltar fuera de la zona no navega; máximo 10 por tanda, de a una, y se detiene ante 429 o 401 | e2e del panel › *imágenes: carga masiva con arrastrar y soltar…*; a11y › *panel: Imágenes con la cola de subida* y *con la confirmación abierta* |
| Imágenes en el contenido | Referencias a sitios externos o a imágenes inexistentes | El contenido solo acepta `media:<uuid>` existente (nunca URLs); la web solo carga la carpeta exacta del Storage del proyecto y la CSP `img-src` solo suma ese origen | *el contenido acepta una imagen subida existente y rechaza…* |
| Imágenes: borrado | Web o publicación restaurada con huecos | No se borra una imagen usada en el borrador ni en ninguna publicación; base primero, Storage después; auditado | *no borra una imagen usada…* |
| Panel: sesión | Robo de sesión, equipo desatendido | `sessionStorage` (se borra al cerrar la pestaña), cierre por inactividad (15 min), 401 → cierra sesión; administrador desactivado → 403 | e2e del panel; *403 si el administrador está desactivado* |
| Panel: aislamiento | Exposición del código del panel | Página aparte con bundle propio (la landing no lo descarga), CSP propia, `noindex`, `no-store` | verificación del build |
| Build de la web | Publicar contenido provisorio por error | `REQUIRE_PUBLISHED_CONTENT=true` detiene el build si no se lee el contenido publicado | verificado (código de salida 1) |
| Web (navegador) | Envío del formulario sin JavaScript (datos personales en la URL) | `method="post"` y botón deshabilitado hasta hidratar (hallazgo de ZAP) | revisión del escaneo ZAP |
| Web (navegador) | Estilos inyectados | CSP `style-src 'self'` (sin `unsafe-inline`) en la landing y el panel | e2e › *la CSP efectiva bloquea scripts inline y estilos inline inyectados* |
| Escaneos | Desactivar el límite de peticiones en producción | `RATE_LIMIT_DISABLED` solo fuera de producción: la API no arranca con él en producción y se vuelve a comprobar en cada petición | `unit.test.ts` › *RATE_LIMIT_DISABLED…* |
| Errores | Fuga de información | Mensajes genéricos en autenticación; `/health` no expone versión ni entorno; mensajes de validación desactivados en producción | revisión de código |

## 2. "Octubre Negro" (octubre 2026): estado en este repositorio

| Vulnerabilidad | Estado |
|---|---|
| Node.js CVE-2026-111497 y otras 9 (21/10) | `.node-version` = 24.22.1 y `engines` ≥ 24.22.1 con `engine-strict` |
| multer CVE-2026-113872 | multer 2.5.0 (vía NestJS 12.3.2), forzado con `overrides`. **Desde la Etapa D4 la API sí recibe archivos** (una sola ruta, `POST /admin/media`, solo administradores con 2FA). Por eso el parche es obligatorio, y además multer está limitado a 1 archivo de 10 MB, 1 campo y 2 partes, en memoria ([ADR-020](adr/ADR-020-imagenes-subidas-storage.md)) |
| effect ≤ 3.22.0 (GHSA-7589-6fvf-x4pw, ReDoS; alta, 28/11/2026) | Llega por la CLI de Prisma 7.10.1 (`@prisma/config` fija `effect@3.20.0`; no hay Prisma más nuevo). `npm audit fix` proponía bajar a Prisma 6 (incompatible). Se fuerza `effect@3.22.4` con `overrides` (corregida, misma versión mayor, publicada hace más de un mes). **Cuidado:** al agregar el override, npm dejó el paquete sin instalar hasta re-resolver el lockfile; se verificó con `npm ci` limpio que se instala 3.22.4 y que `prisma generate`, `migrate deploy`, `migrate diff` y el seed funcionan. Quitar el override cuando Prisma actualice su dependencia |
| Vite (dev server) | Vite 8.3.5. El servidor de desarrollo y el de vista previa escuchan solo en `127.0.0.1` (`vite.config.ts`); en producción solo se publican archivos estáticos compilados |
| React Server Components CVE-2026-23870 | No aplica: `npm ls react-server-dom-webpack` está vacío |
| GhostAction / npm comprometidos | Ver sección 3 |
| Cambio de GRANT de Supabase (30/10) | Cubierto: permisos explícitos (REVOKE) en la migración de seguridad |

## 2 bis. Escaneo OWASP ZAP y resultados

Ver el [informe de calidad](informe-calidad.md#3-seguridad). En resumen: ZAP 2.17.0 (paquete verificado por
SHA-256), escaneo activo autenticado de la landing, el panel y la API con `security/zap-plan.yaml` y
`security/run-zap.sh`, que solo admite destinos locales y borra al terminar el plan generado con el token.
Resultado final: **0 altos y 0 bajos**; las alertas medias restantes están analizadas como no aplicables.

Cómo repetirlo (entorno de prueba):
```bash
# API con NODE_ENV=development y RATE_LIMIT_DISABLED=true; web con `vite preview`
ZAP_HOME=/ruta/ZAP_2.17.0 ZAP_WEB_URL=http://127.0.0.1:4173 ZAP_API_URL=http://127.0.0.1:3000 \
  ZAP_ADMIN_TOKEN=<token aal2 de prueba> ZAP_OUT_DIR=/tmp/zap-out security/run-zap.sh
```

**Decisión sobre la CSP:**
- La CSP completa va en un `<meta>` generado en el build, porque depende de la URL de la API de cada
  entorno.
- `vercel.json` agrega por cabecera `frame-ancestors 'none'`, que no funciona en `<meta>`.
- El navegador aplica ambas. ZAP solo evalúa la cabecera, por eso marca alertas medias de CSP.
- Mejora futura: generar la CSP completa como cabecera en el build (Build Output API de Vercel).

## 3. Cadena de suministro

- `.npmrc`: `ignore-scripts=true`, `save-exact=true`, `engine-strict=true`.
- CI: `npm ci --ignore-scripts` + `npm audit --audit-level=high` (falla con severidad alta).
- Política de espera: no se adoptan versiones publicadas hace menos de 3–7 días. Por eso se usan
  `@vitejs/plugin-react` 6.1.2 (y no 6.2.x, del 02/11) y Tailwind 4.3.3 (y no 4.3.4, del 02/11).
- Acciones de GitHub **fijadas por SHA de commit**: `actions/checkout` v7.0.1
  (`3d3c42e5…`) y `actions/setup-node` v7.1.0 (`949feb24…`), verificados con `git ls-remote`.
- `permissions: contents: read` y `persist-credentials: false` en el workflow.
- El CI no usa secretos (base de datos efímera).

**Pendiente de configurar en GitHub** (requiere permisos de administrador del repositorio):
- Protección de la rama `main` (revisión obligatoria y CI en verde).
- *Secret scanning* y *push protection*.
- 2FA obligatoria en la organización.
- Revisión periódica de `.github/workflows` en busca de archivos desconocidos
  (`security-audit.yml`, `github_actions_security.yml`, patrones de GhostAction).

## 4. Pendiente para bloques siguientes

- Subida de imágenes con URL firmada de un solo uso (Bloque D4, pendiente).
- Configuración del proyecto Supabase: MFA TOTP, registro público deshabilitado y duración de sesión
  (ver guía técnica, "Configuración obligatoria del proyecto Supabase").
- Revisión manual con lector de pantalla (NVDA o VoiceOver).
- ZAP en el CI (hoy se ejecuta manualmente; ver la sección 2 bis).
- Subida de imágenes: URL firmada de un solo uso, solo JPG/PNG/WebP, tamaño máximo, sin metadatos (Bloque D).
- Cierre de sesión por inactividad en el panel (Bloque D).
- Escaneo OWASP ZAP y Lighthouse (Bloque E).
- Respaldo `pg_dump` cifrado y prueba de restauración (a acordar con el cliente).
