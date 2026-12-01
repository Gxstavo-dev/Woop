# Arquitectura

## Stack

- **Shell**: Tauri 2 (`src-tauri/`, Rust). Ventana sin decoraciones; `TitleBar` usa `data-tauri-drag-region`.
- **Frontend**: React 19 + TypeScript (strict) + Vite + Tailwind CSS v4.
- **Estado**: Zustand, un store por dominio en `src/store/`.
- **Datos**: SQLite en `~/.config/com.ale.woop/woop.db` a través de `@tauri-apps/plugin-sql`.
- **i18n**: propio, sin dependencias (`src/i18n/`).
- **Plugins**: carga de JSON externos desde `<appData>/plugins/` (`src/plugins.ts`).

## Estructura

```
src/
  App.tsx                  # composición, tema dark, accent, plugin themes
  main.tsx                 # entry
  index.css                # tokens del tema (--c-*) + @theme inline de Tailwind
  plugins.ts               # loader de plugins (8 tipos: lang/theme/css/snippets/
                           # shortcut/font/template/widget)
  layout/
    types.ts               # PanelEntry, PanelProps
    registry.tsx           # registro de paneles (chart, calendar, recents…)
    config.ts              # DEFAULT_LAYOUT, parseLayoutConfig, useLayoutPanels
  widgets/
    WidgetHost.tsx         # iframe sandbox + API postMessage de widgets
  i18n/
    translations.ts        # diccionario es/en (~145 claves)
    useT.ts                # useT(), useLocale(), useCssVar()
  utils/
    color.ts               # accentScale(): hex → escala blue-*
    image.ts               # pickImageDataUrl(), resizeImage()
  db/
    client.ts              # singleton de la conexión + PRAGMA foreign_keys
    types.ts               # tipos TS del dominio
    opportunities.ts       # CRUD + búsqueda + actividad
    events.ts              # eventos/citas por semana/mes
    benefits.ts            # catálogo de beneficios
    settings.ts            # get/set/getAll con defaults y coerción
    maintenance.ts         # export JSON/CSV, import, clearAll
    seed.ts                # datos de desarrollo (solo import.meta.env.DEV)
  store/
    useOpportunities.ts    # ofertas, eventos, actividad, búsqueda
    useSettings.ts         # settings tipados + update()
    useDrawerStore.ts      # vista activa: none/create/detail/search/list/settings
    useDevStore.ts         # devMode (editor) + cssDraft (preview en vivo)
    useGlobalShortcuts.ts  # ⌘K ⌘N ⌘,
  components/
    TitleBar.tsx           # barra superior arrastrable (logo + avatar + nombre)
    Content.tsx            # layout principal (paneles dinámicos + DevEditor)
    panels/                # ChartPanel, CalendarPanel, RecentsPanel (wrappers
                           # registrados en src/layout/registry.tsx)
    dev/                   # DevEditor + pestañas CSS/Layout/Widgets + CodeEditor
    Recents.tsx            # últimas ofertas (7 días)
    Calendario.tsx         # calendario mensual con marcas de registro/citas
    Chart.tsx              # gráfica de actividad (Recharts)
    ui/Nav.tsx             # nav inferior
    drawer/Drawer.tsx      # Drawer base reutilizable
    fields/InlineField.tsx # campo inline con lápiz
    drawers/               # CreateOffer, OpportunityDetail, SearchCommand,
                           # OpportunitiesList, Settings, DayPicker
src-tauri/
  migrations/00N_*.sql     # migraciones versionadas
  capabilities/default.json
```

## Flujo de datos

1. `App.tsx` llama `init()` de los stores al montar.
2. Los stores llaman a `src/db/*` (plugin-sql) y guardan el resultado en estado.
3. Los componentes leen del store con selectores y llaman `update()`/`refresh()` tras mutaciones.
4. La UI nunca habla SQL directamente.
5. **Shells**: plugins tipo `shell` reemplazan el área de contenido cuando `settings.activeShell` = su id. Usan el mismo `WidgetHost` (iframe sandbox) con API de acciones `woop:action` (CRUD de ofertas/eventos + settings) — ver `docs/plugins.md`.
6. **Modo dev**: el icono `</>` del Nav alterna `devMode` (zustand, en memoria — se apaga al reiniciar). `Content` renderiza `DevEditor` en vez de los paneles. La pestaña CSS edita `settings.userCss` con preview en vivo (`cssDraft`); la de Layout edita `settings.layoutConfig` (JSON validado); la de Widgets gestiona plugins tipo `widget`, que se renderizan como paneles `widget:<id>` dentro de un iframe `sandbox="allow-scripts"` (sin `allow-same-origin`).

## Convenciones

- Español en la UI por defecto; todo texto visible pasa por `t()` (ver [i18n.md](i18n.md)).
- Fechas y números se formatean con `settings.locale` (`useLocale()`).
- Colores: solo utilidades de Tailwind (`bg-neutral-900`, `text-blue-600`…) que resuelven variables `--c-*` (ver [theming.md](theming.md)). No hardcodear hex en componentes.
- IDs: `crypto.randomUUID()` en TS; fechas ISO 8601 UTC.
- Mutaciones que deben verse reflejadas llaman `refresh()` del store correspondiente.
