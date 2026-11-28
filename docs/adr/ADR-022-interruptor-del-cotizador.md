# ADR-022: Interruptor "Mostrar cotizador" (oculto por defecto)

**Fecha:** 28/11/2026 · **Estado:** Aceptada · **Relacionadas:** ADR-003, ADR-021

## Contexto

El cliente pidió **ocultar el cotizador** mientras decide si la web muestra precios. El formulario de
presentación que lo reemplazaría (ADR-021) quedó **en pausa**; la vista previa sigue publicada en
`/formulario-vista-previa/`.

Hoy hay precios en tres lugares de la landing y en la API:

- la sección "Cotizador";
- el enlace del menú y el botón "Calcular mi abono" de la portada;
- el **mapa de cobertura**, que calcula distancia y **viático en USD**;
- la **API pública** (`/public/simulations`, `/public/travel-estimate`), que devuelve montos a quien
  la llame directamente, aunque la web no los muestre.

## Decisión (aprobada por el usuario)

1. **Interruptor en el panel:** *Contenidos → Ajustes generales → "Mostrar el cotizador"*
   (`settings.showQuoter`). Está **apagado por defecto**, y toma efecto al **publicar**.
2. **Con el interruptor apagado:**
   - **Web:** sin sección, sin enlace en el menú (escritorio y móvil) y sin botón en la portada. El
     mapa muestra solo la zona de cobertura y la base: no responde a clics ni calcula nada. Se
     ocultan la nota del viático y "¿No puedes usar el mapa?". El mapa pasa de
     `role="application"` a `role="region"`, con una descripción acorde.
   - **API:** `POST /public/simulations` y `POST /public/travel-estimate` responden **404**.
     `GET /public/coverage` (solo la base, sin montos) sigue disponible para el mapa.
3. **Se lee de la publicación vigente**, no del borrador. Cuenta como "apagado" en estos casos:
   - el ajuste no existe (publicaciones anteriores);
   - no es exactamente `true` (por ejemplo, el texto `"true"`);
   - la publicación no tiene contenido.
4. **Seed idempotente y no destructivo:**
   - agrega `showQuoter: false` a los ajustes que no lo tienen, sin tocar los demás valores;
   - quita la frase "Toca el mapa… para ver la distancia" de Cobertura **solo si el texto sigue
     siendo el original** (no pisa ediciones del panel).
5. **Reversible sin programador:** al encender el interruptor y publicar, vuelven la sección, el
   menú, el botón y el mapa interactivo con distancia y viático (verificado).

## Por qué un interruptor y no borrar el código

La decisión final del cliente está pendiente: formulario de presentación (ADR-021) o volver a
mostrar precios. El interruptor evita trabajo descartable en cualquiera de los dos casos. Si se
confirma el retiro, se hace la etapa G5 de ADR-021 (eliminar código, panel, API y paquete).

## Verificado

- **API:** 4 pruebas nuevas del modo oculto (apagado, sin el ajuste, valor no booleano y
  publicación sin contenido). En los cuatro casos:
  - la simulación responde 404 y sin montos;
  - la distancia y el viático responden 404;
  - la base sigue disponible.

  Las pruebas existentes del cotizador publican con el interruptor encendido y siguen pasando:
  **API 122/122**.
- **Seed** probado sobre:
  - una instalación nueva;
  - una base parecida a la de producción (ajustes editados y respetados);
  - un texto de Cobertura editado (no se toca);
  - dos ejecuciones seguidas.
- **e2e** (modo por defecto, oculto), en limpio: landing 15, panel 20, accesibilidad 22 y formulario 15.
  - **Landing:** sin sección, menú, botón ni montos; la API responde 404. El mapa no calcula al
    hacer clic, y la API dormida se despierta desde el formulario.
  - **Interruptor encendido** (verificado a mano): vuelven la sección, el menú, el botón y el mapa
    interactivo con la estimación.
