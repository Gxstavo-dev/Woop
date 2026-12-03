# woop — Documentación general

woop es una aplicación de escritorio para dar seguimiento a **oportunidades laborales y proyectos freelance**: registrar ofertas, llevar el estado de cada una (pendiente / contratada / rechazada), anotar eventos y entrevistas, y visualizar tu actividad en paneles.

- **Stack**: Tauri 2 · React 19 · TypeScript · Tailwind CSS v4 · Zustand · SQLite (`tauri-plugin-sql`)
- **Interfaz**: en español por defecto, con sistema de idiomas por plugins
- **Personalización**: sistema de plugins extensible (temas, idiomas, CSS, widgets, shells…)

## Qué puedes hacer

### Gestión de oportunidades

- Crear, editar y eliminar ofertas de trabajo y proyectos freelance.
- Cada oferta tiene: empresa, enlace de origen, ubicación, salario con periodo (hora/día/semana/mes/proyecto), beneficios y requisitos.
- Seguimiento de estado con un selector visual: **pendiente → contratada / rechazada**.
- Búsqueda global (`Ctrl+K`) y lista completa con contador.

### Eventos y calendario

- Eventos asociados (entrevistas, deadlines, recordatorios) con fecha/hora.
- Panel de calendario mensual y vista "agenda" cronológica.
- Recordatorios configurables (avisar X minutos antes) y opción de mostrar la hora.

### Paneles de contenido

La pantalla principal se compone de paneles configurables:

| Panel | Qué muestra |
|---|---|
| **Gráfica** | Actividad de ofertas por día/mes — variantes: línea, barras, heatmap de puntos |
| **Calendario** | Mes actual con ofertas y eventos — variantes: mensual, agenda |
| **Recientes** | Últimas ofertas de los 7 días — variantes: lista, tabla, puntos de colores |
| **Widgets** | Paneles HTML de plugins (iframe sandbox) |

El orden, visibilidad y variante de cada panel se edita desde el **modo dev** (editor integrado) o directamente en `settings.layoutConfig`.

### Personalización total

- **Temas**: claro/oscuro/sistema + color de acento personalizado + **temas por plugin** (8 incluidos: Ocean, Sunset, Midnight, Porcelain, Forest, Neon Nights, Solar Dusk, Brutal).
- **Idiomas**: es + en integrados; 11 packs de idioma instalables (de, fr, pt-BR, it, nl, pl, tr, cs, ar, el, ko).
- **Modo dev** (`</>` en el nav, requiere plugin `dev`): editor con CodeMirror para CSS en vivo, layout JSON y toggles de widgets.
- **Shells**: plugins que reemplazan toda la interfaz (tipo "app dentro de la app" con API de acciones completa).

## Sistema de plugins

Los plugins son **carpetas con `manifest.json` + archivos de datos** — no ejecutan código nativo, viven en `<appData>/plugins/` y se instalan desde **Opciones → Plugins** (multi-selección soportada). Se desactivan/eliminan desde la misma pantalla.

Tipos soportados:

| Tipo | Qué aporta |
|---|---|
| `lang` | Pack de idioma (199 claves, fallback automático) |
| `theme` | Tema de color: variables `--c-*` + CSS extra opcional |
| `css` | CSS libre inyectado al final del `<head>` |
| `font` | Familia tipográfica del sistema (sans/mono) |
| `snippets` | Autocompletado de beneficios/requisitos |
| `template` | Plantillas que rellenan el formulario de oferta |
| `shortcut` | Remapeo de atajos globales |
| `widget` | Panel HTML en iframe sandbox con API postMessage |
| `shell` | Interfaz completa alternativa (reemplaza el contenido) |
| `dev` | Habilita el modo dev (editor CSS/Layout/Widgets) |

Documentación técnica completa del formato: [docs/plugins.md](docs/plugins.md).

## Datos y privacidad

- Todo se guarda en una **base SQLite local** (`tauri-plugin-sql`) — sin nube, sin cuentas.
- Exportación e importación de backup JSON desde Opciones → Datos.
- Zona de peligro para borrar todos los datos (con confirmación por palabra clave).

## Atajos de teclado

| Atajo | Acción |
|---|---|
| `Ctrl+K` | Búsqueda global |
| `Ctrl+N` | Nueva oferta |
| `Ctrl+,` | Opciones |

(Los atajos son remapeables con plugins tipo `shortcut`.)

## Estructura del repo

```
src/
  components/    UI: drawers, formularios, paneles
  layout/        Registro y renderizado de paneles
  i18n/          Diccionario es/en + hook useT + locales de plugins
  plugins.ts     Loader y helpers del sistema de plugins
  stores/        Estado global (Zustand)
  db/            Capa de acceso a SQLite
src-tauri/       Backend Rust: ventana, validación de plugins, SQL
examples/plugins/ 23 plugins de ejemplo listos para instalar
docs/            Documentación técnica (arquitectura, db, i18n, plugins…)
```

## Desarrollo

```bash
pnpm install
pnpm tauri dev      # app en modo desarrollo
pnpm exec tsc --noEmit   # typecheck
pnpm build          # build de producción del frontend
```

Documentación para contribuidores: [docs/README.md](docs/README.md).

## Licencia

MIT — ver [LICENSE](LICENSE).
