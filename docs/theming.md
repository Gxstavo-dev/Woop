# Temas y apariencia

## Arquitectura: variables CSS

`src/index.css` redefine **toda** la paleta de Tailwind como variables `--c-*`:

```css
:root { --c-app: #fff; --c-neutral-900: #171717; --c-blue-600: #2563eb; ... }
.dark  { --c-app: #000; --c-neutral-900: #f2f2f2; --c-blue-600: #60a5fa; ... }

@theme inline {
  --color-neutral-900: var(--c-neutral-900);
  ...
}
```

`@theme inline` hace que `bg-neutral-900` compile a `var(--c-neutral-900)` → el valor se resuelve en runtime y cambia con `.dark` **sin tocar ninguna clase**. Paleta dark: negros premium (`--c-app:#000`, superficies `#0e0e0e`).

Regla: en componentes usar solo utilidades de Tailwind; nunca hex ni `rgb()` directos (excepto `text-paper`/`bg-paper`, blanco constante para texto sobre botones de color).

## Modo claro/oscuro/sistema

`App.tsx` alterna la clase `.dark` en `<html>` según `settings.theme` + `prefers-color-scheme`. El select está en Opciones → General → Tema.

## Capa de fondo

`BackgroundLayer` (en `App.tsx`) pinta `settings.backgroundImage` en un `div` fijo con `-z-10` detrás de todo, con `opacity` y `blur` desde settings. Solo se ve en zonas sin superficie opaca.

## Color de acento

`settings.accentColor` (hex o `""`) → `accentScale()` en `src/utils/color.ts` deriva la escala `blue-50…900` mezclando hacia blanco/negro → `App.tsx` la inyecta como `--c-blue-*` inline en `<html>` (gana sobre `:root` y `.dark`, aplica a ambos temas). Vacío = azul del tema.

## Temas de plugin

Ver [plugins.md](plugins.md) — un plugin `type: "theme"` inyecta overrides de `--c-*` vía `<style id="woop-plugin-theme">` con reglas `:root` y `.dark`. Se elige en Apariencia → Tema de color (`settings.colorTheme`).

Prioridad para `--c-blue-*`: **acento inline > tema de plugin > tema base**.

## Colores que no son variables

Recharts recibe colores vía `useCssVar()` (`src/i18n/useT.ts`), que lee `getComputedStyle` y se re-renderiza con MutationObserver al cambiar `.dark` — los hex en atributos SVG no aceptan `var()`.

Ojo: `* button { outline: none }` en `index.css` elimina el outline de foco (decisión de diseño); el focus visible se maneja con bordes/hover.
