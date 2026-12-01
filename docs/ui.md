# Componentes UI

## Base

- **`drawer/Drawer.tsx`** — drawer/modal reutilizable. Variantes `center`/`bottom`/`top`, `width` en px (se limita a `100vw - 24px`), `topOffset`, `onBack`, focus trap, scroll lock, `role="dialog"`, cierre con Esc/click fuera, animación 200ms con `motion-reduce`.
- **`fields/InlineField.tsx`** — input inline con icono lápiz y borde inferior al enfocar. `onChange` reporta el valor (el guardado lo decide el padre, normalmente con `flash`).

## Drawers (`components/drawers/`)

| Drawer | Vista (`useDrawerStore`) | Notas |
|---|---|---|
| `CreateOfferDrawer` | `create` | bottom sheet 734px; tipo job/freelance, campos inline, chips de beneficios (catálogo + datalist), requisitos con Enter/Backspace, Ctrl+Enter guarda; modo edición si hay `selectedOpportunityId` |
| `OpportunityDetailDrawer` | `detail` | center 860px auto-height; link (plugin-opener), sueldo formateado, beneficios, requisitos numerados, select de estado estilizado, editar/eliminar con confirmación inline |
| `SearchCommand` | `search` | top 860px @155px; foco automático, debounce 150ms, ↑↓/Enter/Esc, recientes sin query |
| `OpportunitiesListDrawer` | `list` | center 640px; todas las ofertas con filtro por estado |
| `DayPickerDrawer` | `dayPicker` | center 400px; ofertas de un día concreto (abierto desde el calendario) |
| `SettingsDrawer` | `settings` | center 860×556; secciones General/Apariencia/Salarios/Beneficios/Recordatorios/Datos/Atajos/Acerca de |

## Paneles (`components/`)

- `TitleBar.tsx` — 36px, `data-tauri-drag-region`, logo SVG inline (`currentColor`), avatar (`<img>` si data URL, emoji, o inicial) + `userName`.
- `Recents.tsx` — últimas 7 días (`applied_at`), máx. 6, click abre detalle (panel `panels/RecentsPanel.tsx`).
- `Calendario.tsx` — mensual; `onSelect(date)`; marca días con `applied_at` (neutral) y eventos (`starts_at`, azul); leyenda; respeta `firstDayOfWeek` (panel `panels/CalendarPanel.tsx`).
- `Chart.tsx` — Recharts; `activityByDay()` del store con navegación ‹ › mensual; colores vía `useCssVar()` (panel `panels/ChartPanel.tsx`).
- `widgets/WidgetHost.tsx` — iframe `sandbox="allow-scripts"` para plugins `widget`; API `postMessage` (`woop:data`, `woop:refresh`, `woop:open-opportunity`).
- `Content.tsx` — layout dinámico: renderiza los paneles de `settings.layoutConfig` (registry en `src/layout/`); paneles `inline` comparten fila. `props.variant` en cada entrada elige la variante del componente (ver abajo). Si `devMode` está activo renderiza `DevEditor` en su lugar.
- **Variantes de panel** (`props.variant` en `layoutConfig`):
  - `chart`: `line` (defecto), `bars` (barras azules), `dots` (heatmap estilo GitHub del mes).
  - `calendar`: `month` (defecto, grid mensual), `agenda` (lista cronológica de ofertas y citas).
  - `recents`: `list` (defecto), `table` (tabla empresa/fecha/estado), `dots` (puntos por día con color de estado).
- `ui/Nav.tsx` — pill inferior: Nueva oferta (⌘N), Buscar (⌘K), Todas, Opciones (⌘,), y toggle `</>` del modo dev.
- `dev/DevEditor.tsx` — editor del modo dev con pestañas **CSS** (`userCss`, preview en vivo vía `cssDraft`), **Layout** (`layoutConfig` JSON validado con `tryParseLayoutConfig`) y **Widgets** (on/off de plugins widget + doc de la API). CodeMirror 6 con `oneDark`.

## Stores (`src/store/`)

- `useOpportunities` — `opportunities`, `events`, `activity`, `search()`, `reload()` (recarga todo tras mutaciones). Centinela `-1` en `activityYear/Month` para "mes actual".
- `useSettings` — `settings`, `status` (idle/loading/ready/error), `init()`, `refresh()`, `update(key, value)` (persiste + actualiza estado).
- `useDrawerStore` — `view`, `selectedOpportunityId`, `open*()`/`close()`.
- `useGlobalShortcuts` — ⌘K/⌘N/⌘,/Esc.

## Estilo

- Radios 16px, superficies blancas/`#0e0e0e` en dark, separadores `neutral-200`, hover `neutral-100`, texto 13px cuerpo / 12px metadatos.
- Errores de carga se muestran en rojo (los stores loguean con `console.error`, no tragan errores).
