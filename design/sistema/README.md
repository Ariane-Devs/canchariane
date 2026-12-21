# Kancha

Sistema de diseño de Kancha, la plataforma para reservar canchas por horas en Pereira, Dosquebradas y Santa Rosa de Cabal. Un solo sistema con dos densidades: amplia y guiada en el portal del jugador, compacta en el panel del club.

## Voz

- Español de Colombia, de "tú", frases cortas y concretas.
- Siempre "cancha", nunca pista ni instalación. Nada de "Tenant", "Liquidación" ni "Plano SVG": se dice club, cobro, plano del club.
- Los botones dicen lo que pasa: "Apartar cancha", "Sí, cancelar", "Marcar pagada". Nunca "Aceptar" ni "Enviar".
- Horas con meridiano separado: "4:00 p. m.", "12:00 m.". Precios con punto de miles: "$65.000".
- Sin cifras de uso, testimonios ni reseñas inventadas.

## Fundamentos visuales

**Carácter:** marcador de estadio de barrio. Números grandes y condensados (`display-*`, Barlow Condensed) para horas, precios y fechas; texto de lectura en Barlow. Superficies limpias, sin degradados decorativos, vidrio ni brillos, y sin tarjetas dentro de tarjetas.

**Color:**
- `brand-600` (Azul Kancha) es la marca: barra lateral, encabezado del portal, enlaces, foco.
- `accent-300` (celeste) es la acción principal y la selección, siempre con texto `ink`.
- `ink`, `ink-muted`, `line`, `surface` y `surface-raised` hacen el resto.
- Los estados (`state-*`, `pay-*`) solo comunican estado; nunca se usan como marca. Siempre van con icono y texto.

**Densidad:** portal con `body-lg` y separaciones `space-4` a `space-8`; panel con `body` y `caption` para metadatos, separaciones `space-2` a `space-6`.

**Accesibilidad:** contraste AA, áreas táctiles de `touch-min` (44 px), texto de lectura de 14 px o más (`caption` de 13 px solo para metadatos dentro de bloques de la agenda), foco visible de 3 px `brand-600`. El estado nunca se comunica solo con color.

**Formas:** `radius-md` (10 px) para controles y bloques, `radius-lg` para tarjetas, `radius-xl` para ventanas, `radius-full` para segmentos y avatares. Sombras solo en elementos flotantes (`shadow-md`, `shadow-lg`).

## Iconografía

Una sola familia de trazo: 24 × 24, trazo 2 px, puntas y uniones redondeadas, `currentColor` (estilo Lucide; en Angular se recomienda `lucide-angular`). Nada de emojis. Iconos que se usan: calendario, cancha, reloj, chulo, doble chulo, círculo tachado, círculo con X, reloj de arena, candado, globo (origen web), tienda (mostrador), persona (admin), campana, ubicación, compartir, más, flecha.

## Logo

La K en cursiva atravesada por la línea de medio campo, dentro de un cuadro `brand-600`, con "KANCHA" en Barlow Condensed cursiva 800. Sobre azul el símbolo se invierte (cuadro celeste, K azul). Tamaño mínimo: 96 px el logo completo, 20 px el símbolo; por debajo, favicon simplificado. Junto al logo de un club, Kancha va pequeño y a la derecha: "Reservas con Kancha".

## Componentes

Botón, Campo, Selector de fecha y hora, Tarjeta de club, Bloque de reserva, Etiqueta de estado, Ventana, Avisos y Navegación. Cada uno tiene su vista previa y sus reglas. El CSS de referencia está en `components/bundle.css` con clases `k-*`.

## Para Angular 19 + Tailwind CSS 4

Los tokens se declaran en `@theme` para que Tailwind genere utilidades (`bg-brand-600`, `text-ink`, `rounded-md`, `font-display`, `shadow-lg`) y las clases `k-*` se ponen en `@layer components`. Archivo de tema:

```css
@import "tailwindcss";

@theme {
  --font-display: "Barlow Condensed", "Arial Narrow", sans-serif;
  --font-sans: "Barlow", system-ui, sans-serif;

  --color-brand-50: #EEF3FF;
  --color-brand-600: #1E4FE0;
  --color-brand-700: #1A3FB8;
  --color-brand-800: #00417F;
  --color-accent-100: #DCE6EF;
  --color-accent-300: #96C8DB;
  --color-accent-400: #7AB6CD;
  --color-cerulean-500: #0089C0;
  --color-ink: #0D1B2E;
  --color-ink-muted: #4A5565;
  --color-line: #DDE3EC;
  --color-line-strong: #8A97AB;
  --color-line-subtle: #EEF1F5;
  --color-surface: #F5F7FA;
  --color-surface-raised: #FFFFFF;
  --color-surface-sunken: #E8ECF2;
  --color-on-brand: #FFFFFF;
  --color-on-brand-muted: #DCE5FF;

  --color-apartada-bg: #F4EBFF;    --color-apartada-fg: #5B2FB4;
  --color-confirmada-bg: #E0F2FE;  --color-confirmada-fg: #065986;
  --color-completada-bg: #EAECF0;  --color-completada-fg: #344054;
  --color-noasistio-bg: #FCE7F6;   --color-noasistio-fg: #9E165F;
  --color-cancelada-bg: #FEE4E2;   --color-cancelada-fg: #B42318;
  --color-pendiente-bg: #FEF0C7;   --color-pendiente-fg: #93370D;
  --color-pagado-bg: #DCFAE6;      --color-pagado-fg: #085D3A;

  --text-display-xl: 3.5rem;     --text-display-xl--line-height: 1;
  --text-display-lg: 2.125rem;   --text-display-lg--line-height: 1.06;
  --text-display-md: 1.75rem;    --text-display-md--line-height: 1.07;
  --text-display-sm: 1.25rem;    --text-display-sm--line-height: 1.1;
  --text-title: 1.25rem;         --text-title--line-height: 1.4;
  --text-body-lg: 1.0625rem;     --text-body-lg--line-height: 1.53;
  --text-body: 0.9375rem;        --text-body--line-height: 1.47;
  --text-label: 0.875rem;        --text-label--line-height: 1.43;
  --text-caption: 0.8125rem;     --text-caption--line-height: 1.38;

  --radius-sm: 6px;
  --radius-md: 10px;
  --radius-lg: 12px;
  --radius-xl: 16px;

  --shadow-sm: 0 1px 2px rgba(13, 27, 46, 0.08);
  --shadow-md: 0 4px 12px rgba(13, 27, 46, 0.10);
  --shadow-lg: 0 12px 32px rgba(13, 27, 46, 0.18);
}
```

El espaciado usa la escala por defecto de Tailwind 4 (`--spacing: 0.25rem`): `p-1` = `space-1` (4 px), `p-4` = `space-4` (16 px), `p-16` = `space-16` (64 px). Fuentes: cargar Barlow y Barlow Condensed (400, 500, 600, 700, 800 y 800 cursiva) desde Google Fonts en `index.html`. Para horas y precios usa `tabular-nums`.
