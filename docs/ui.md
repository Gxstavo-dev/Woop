# Componentes UI

## Base

- **`drawer/Drawer.tsx`** — drawer/modal reutilizable. Variantes `center`/`bottom`/`top`, `width` en px (se limita a `100vw - 24px`), `topOffset`, `onBack`, focus trap, scroll lock, `role="dialog"`, cierre con Esc/click fuera, animación 200ms con `motion-reduce`.
- **`fields/InlineField.tsx`** — input inline con icono lápiz y borde inferior al enfocar. `onChange` reporta el valor (el guardado lo decide el padre, normalmente con `flash`).

## Drawers (`components/drawers/`)

| Drawer | Vista (`useDrawerStore`) | Notas |
|---|---|---|
| `CreateOfferDrawer` | `create` | bottom sheet 734px; tipo job/freelance, campos inline, chips de beneficios (catálogo + datalist), requisitos con Enter/Backspace, Ctrl+Enter guarda; modo edición si hay `selectedOpportunityId` |
| `OpportunityDetailDrawer` | `detail` | center 860px × 75vh; pestañas **Resumen** (datos, etiquetas, beneficios, requisitos, notas) / **Historial** (línea de tiempo: notas, llamadas, correos, entrevistas, cambios de estado; formulario rápido con fecha editable, editar/borrar) / **Contactos** (CRUD en línea, copiar email, mailto, LinkedIn, teléfono) / **Adjuntos** (CV/carta/otro, diálogo nativo, máx. 25 MB, abrir con app del sistema, borrar archivo); estrella de favorito en la cabecera (⌘D), select de estado, editar/eliminar con confirmación |
| `SearchCommand` | `search` | top 860px @155px; foco automático, debounce 150ms, ↑↓/Enter/Esc, recientes sin query; la búsqueda cubre empresa, ubicación, URL, notas, historial, contactos y etiquetas |
| `OpportunitiesListDrawer` | `list` | center 640px; todas las ofertas con filtro por estado (9 chips), "solo favoritas", filtro por etiqueta y toggle Lista/Tablero; estrella de favorito por fila |
| `KanbanDrawer` | `board` | center 1240px × 85vh; una columna por estado del pipeline con contador, tarjetas drag & drop (HTML5) y movimiento por teclado (Enter selecciona, ←/→ mueve, Enter abre detalle, Esc sale), columnas finales colapsables, filtro por tipo, "solo favoritas", etiqueta y búsqueda; estrella de favorito en cada tarjeta |
| `DayPickerDrawer` | `dayPicker` | center 400px; ofertas de un día concreto (abierto desde el calendario) |
| `PaymentsDrawer` | `payments` | vista Cobros (agrupado por cliente/moneda, heatmap diario tipo GitHub, CRUD de pagos) |
| `StatsDrawer` | `stats` | vista Estadísticas en mosaico (área semanal, tasas, embudo, fuentes, ticks de la semana, tiempos de respuesta y sueldos) + filtros segmentados de rango/tipo |
| `CompareDrawer` | `compare` | comparador lado a lado de 2–4 ofertas con matriz de beneficios y valores mensuales |
| `TrashDrawer` | `trash` | papelera: ofertas y eventos eliminados con restaurar/eliminar definitivo/vaciar; retención configurable en Opciones → Datos |
| `SettingsDrawer` | `settings` | center 860×556; secciones General/Apariencia/Salarios/Beneficios/Recordatorios/Datos/Atajos/Acerca de |

## Paneles (`components/`)

- `TitleBar.tsx` — 36px, `data-tauri-drag-region`, logo SVG inline (`currentColor`), avatar (`<img>` si data URL, emoji, o inicial) + `userName`.
- `Recents.tsx` — últimas 7 días (`applied_at`), máx. 6, click abre detalle (panel `panels/RecentsPanel.tsx`).
- `Calendario.tsx` — mensual; `onSelect(date)`; marca días con `applied_at` (neutral) y eventos (`starts_at`, azul); leyenda; respeta `firstDayOfWeek` (panel `panels/CalendarPanel.tsx`).
- `Chart.tsx` — Recharts; `activityByDay()` del store con navegación ‹ › mensual; colores vía `useCssVar()` (panel `panels/ChartPanel.tsx`).
- `Content.tsx` — layout de tres paneles estilo Conductor: columna central con inicio totalmente vacío (sin título ni composer; el área sirve para arrastrar la ventana); el resto de vistas reemplazan el lienzo central.
- `ui/Nav.tsx` — sidebar izquierdo (280px): traffic lights, Inicio, grupo "Vistas" (Todas/Tablero/Estadísticas/Cobros), grupos por tipo (Trabajos/Freelance) colapsables (chevron; estado guardado en `localStorage`) con las ofertas (pill de salario, follow-up en rojo, subtítulo estado · hace N días) y filas "+ Nueva oferta"; pie con Buscar (⌘K), Papelera y Opciones (⌘,).
- `ui/Aside.tsx` — panel derecho (380px): Cobros pendientes con totales y botón "Abrir", Registro (log mono de actividad/eventos) y botón para ocultar el panel (estado persistido en `localStorage`; al ocultarse, el header central muestra el botón para mostrarlo).
- `ui/TrafficLights.tsx` — dots de ventana (cerrar/minimizar/maximizar) con `getCurrentWindow`.
- `ui/View.tsx` — marco de las vistas inline (lista, tablero, estadísticas, cobros, comparar, crear, detalle): cabecera compacta con volver + título y cuerpo con scroll. Solo Búsqueda, Opciones y Papelera siguen siendo drawers (overlay).
- `detail/` — pestañas del detalle: `HistoryTab` (línea de tiempo + CRUD), `ContactsTab`, `AttachmentsTab`, `TagsEditor` (chips con color, autocompletado, crear con Enter), `FavoriteStar` (span con `role="button"` para usar dentro de filas/botones), `EventsTab` (CRUD de eventos con recurrencia diaria/semanal/mensual, intervalo, edición/borrado "solo esta" vs "toda la serie" vía exdates, export .ics por evento).
- `filters/OpportunityFilters.tsx` — filtro compartido de lista y kanban ("solo favoritas").
- `panels/FollowUpsPanel.tsx` — "Pendientes de seguimiento" en el dashboard (solo si hay candidatos): días en silencio, "Ya les escribí" (registra nota y reinicia contador), "Posponer 3 días", "Archivar (retirada)" y copiar plantilla renderizada.
- `QuickCapture.tsx` — ventana `quick-capture` (misma app, label distinto en `main.tsx`): empresa + link + tipo → oferta en `saved`; se abre con el atajo global o desde la bandeja.

## Stores (`src/store/`)

- `useOpportunities` — `opportunities`, `events`, `activity`, `oppTagIds` (mapa oferta→tag_ids), `tags` (con contador), `search()`, `reload()` (recarga todo tras mutaciones), `setStatus(id, status)` (cambio de estado optimista con rollback). Centinela `-1` en `activityYear/Month` para "mes actual".
- `useSettings` — `settings`, `status` (idle/loading/ready/error), `init()`, `refresh()`, `update(key, value)` (persiste + actualiza estado).
- `useDrawerStore` — `view`, `selectedOpportunityId`, `open*()`/`close()`. Vistas: none/create/detail/search/list/board/stats/compare/payments/trash.
- `useGlobalShortcuts` — ⌘K/⌘N/⌘B/⌘I/⌘,/⌘D (favorito)/⌘⇧D (duplicar)/Esc.
- `useToastStore` (`store/useToastStore.ts`) + `components/ToastHost.tsx` — toasts con acción (p.ej. "Deshacer" tras borrar, 8 s, `Ctrl+Z` global mientras esté visible).
- `useUpdateStore` (`lib/updater.ts`) + `components/UpdateDialog.tsx` — check de actualizaciones al iniciar (ver docs/updater.md).
- `useDesktopIntegrations` (en `src/lib/desktop.ts`) — notificaciones nativas cada 30 s, atajo global de captura rápida (`quickCaptureShortcut`, default Ctrl+Shift+W), acción "Nueva oferta" de la bandeja del sistema y "cerrar a la bandeja" (`closeToTray`).

## Estilo

- Lenguaje Conductor: paleta cálida (`--c-app:#f1f1ee`, superficies `#fbfbfa`, líneas `#e8e8e3`, tinta `#232321`; dark `#0c0c0b`/`#131312`), `.card` radio 12px sin sombra, `.pill`/`.pill-add`/`.pill-del`, `.icon-btn` de 28px y tipografía compacta (11–13px). El acento configurado tiñe `--c-blue-*`.
- Errores de carga se muestran en rojo (los stores loguean con `console.error`, no tragan errores).
