# Modo Dev — editor visual de la app

Fecha: 2026-12-07 · Estado: implementado (ver `docs/superpowers/plans/2026-12-07-dev-mode.md`)

## Objetivo

Que el usuario pueda personalizar la app visualmente desde una vista "dev":
editar CSS con resaltado de sintaxis, reordenar/mostrar-ocultar paneles y
cargar widgets JS de terceros — todo con preview en vivo.

## Decisiones aprobadas

- **Alcance**: todo junto (CSS + layout + widgets sandboxed + editor
  multi-pestaña).
- **Vista**: el editor **reemplaza el contenido** principal (no es un
  drawer); se entra/sale con un icono `</>` en el Nav flotante.
- **Widgets**: plugins tipo `"widget"` con JS sandboxed en
  `<iframe sandbox="allow-scripts">` + `srcdoc`, datos por `postMessage`.
- **Editor**: CodeMirror 6, multi-pestaña (CSS / Layout / Widgets),
  preview en vivo del CSS mientras se escribe.
- **Layout**: registro de paneles + JSON en settings.

## Arquitectura

### 1. Panel registry + `layoutConfig`

`src/layout/registry.ts` — cada panel se registra con metadatos:

```ts
interface PanelDef {
  id: string;                 // "resume" | "chart" | "calendar" | "recents" | "search" ...
  title: string;              // clave i18n o label
  render: () => ReactNode;
  /** props editables declaradas (para el editor de layout) */
  props?: PanelPropDef[];
}
```

`Settings.layoutConfig` (JSON string, migración 008):

```json
[
  { "id": "resume",   "visible": true },
  { "id": "chart",    "visible": true, "orientation": "horizontal" },
  { "id": "calendar", "visible": true, "orientation": "right" },
  { "id": "recents",  "visible": true, "size": "lg" }
]
```

- `Content.tsx` renderiza dinámicamente: orden del array, `visible:false`
  se omite, props extra se pasan al panel.
- `Resume` se descompone: hoy agrupa header + Chart + Calendario; cada uno
  pasa a ser panel propio (`chart`, `calendar`, `resume-header`).
- Validación: `parseLayoutConfig()` descarta entradas desconocidas y
  rellena paneles faltantes con defaults — el JSON del usuario nunca rompe
  el render.
- Cada panel raíz renderiza con `data-panel="<id>"` → el CSS del usuario
  puede apuntar por componente: `[data-panel="chart"] .recharts-surface`.

### 2. Editor dev (CodeMirror 6)

- Estado `devMode` en `useDrawerStore` (o store propio `useDevStore`):
  toggle desde icono `</>` en Nav; `Content` muestra `<DevEditor/>` cuando
  está activo.
- `src/components/dev/DevEditor.tsx` — pestañas:
  - **CSS**: edita el nuevo setting `userCss` (el antiguo `customCss`
    se eliminó de Ajustes; este setting solo lo gestiona el editor dev)
    con `@codemirror/lang-css`.
    Preview en vivo: inyecta el texto en el `<style id="woop-plugin-css">`
    con debounce ~300ms sin guardar; "Guardar" persiste, "Restablecer"
    vuelve al valor guardado.
  - **Layout**: edita `settings.layoutConfig` con `@codemirror/lang-json`.
    Validación al guardar con `parseLayoutConfig`; errores se marcan.
  - **Widgets**: lista de widgets instalados (tipo `widget`) con toggle
    enable/disable (reusa `disabledPlugins`) y enlace a la carpeta.
- Dependencias npm: `@codemirror/state`, `@codemirror/view`,
  `@codemirror/lang-css`, `@codemirror/lang-json`, `@codemirror/autocomplete`
  (opcional), tema `@codemirror/theme-one-dark` o uno propio acorde a la app.
- i18n: claves `dev.*` (título, pestañas, guardar, restablecer, errores).

### 3. Widgets sandboxed

- Nuevo tipo de plugin `"widget"`:
  ```json
  { "id": "woop-widget-notes", "name": "Notas", "version": "1.0.0",
    "type": "widget", "file": "widget.html" }
  ```
  `widget.html` contiene el documento completo del widget (HTML+CSS+JS).
- `src/widgets/WidgetHost.tsx` — renderiza `<iframe sandbox="allow-scripts"
  srcDoc={html}>` por cada widget habilitado.
- **API postMessage**:
  - Host → iframe: `{ type: "woop:init", data: { opportunities, events,
    settings }, theme: { dark } }` al montar y en cada refresh.
  - iframe → host: `{ type: "woop:ready" }` (solicita datos),
    `{ type: "woop:refresh" }`, `{ type: "woop:open-opportunity", id }`.
  - El host escucha `message` solo si `event.source` es el iframe esperado.
- Los widgets aparecen como paneles `widget:<pluginId>` en el registry →
  se pueden reordenar/ocultar como cualquier panel.
- Sin `allow-same-origin`: el iframe no accede a cookies, storage, BD ni
  APIs de Tauri. Sin red declarada (el webview podría cargar recursos
  externos si el HTML los pide — se acepta; es solo lectura de red, no de
  datos locales).
- Ejemplo incluido: `examples/plugins/woop-widget-counter` — contador de
  ofertas por estado renderizado en el iframe.

### 4. Settings / migraciones

- Migración `009_dev_mode.sql`: `('layoutConfig', '')`,
  `('userCss', '')`. (`devMode` queda en memoria — es herramienta de
  usuario avanzado, no persiste entre reinicios.)
- `types.ts`/`settings.ts`: `layoutConfig: string` y `userCss: string`
  con clamp (~20k).
- Export/import de settings ya cubre claves nuevas automáticamente
  (revisar `exportAllData`).

### 5. Seguridad

- Widget JS corre solo dentro del iframe sandbox — no puede tocar la app.
- `customCss`/`layoutConfig` son datos, no código ejecutable.
- El editor no añade superficie nueva: usa los mismos settings.

## Archivos nuevos / tocados (estimado)

- `src/layout/registry.ts`, `src/layout/types.ts` (nuevo)
- `src/components/dev/DevEditor.tsx` + pestañas (nuevo)
- `src/widgets/WidgetHost.tsx` (nuevo)
- `src/plugins.ts`: tipo `widget`
- `src-tauri/src/lib.rs` + `install_plugin_dir`: aceptar `"widget"`
- `src/components/Content.tsx`: render dinámico
- `src/components/Resume.tsx`: descomponer en paneles
- `src/components/Nav`/`ui/Nav.tsx`: icono dev
- `src/db/*`: `layoutConfig`
- `package.json`: CodeMirror deps
- `docs/plugins.md`, `docs/ui.md`: documentar

## Fuera de alcance (v1)

- Editor visual drag&drop de paneles (solo JSON por ahora).
- Widgets con acceso a acciones de la app (crear oferta, cambiar estado)
  más allá de `open-opportunity` y `refresh`.
- Compartir/descargar layouts como archivo.
