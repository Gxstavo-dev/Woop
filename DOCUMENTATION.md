# woop — Documentación general

woop es una aplicación de escritorio para dar seguimiento a **oportunidades laborales y proyectos freelance**: registrar ofertas, llevar el estado de cada una (pendiente / contratada / rechazada), anotar eventos y entrevistas, y visualizar tu actividad en paneles.

- **Stack**: Tauri 2 · React 19 · TypeScript · Tailwind CSS v4 · Zustand · SQLite (`tauri-plugin-sql`)
- **Interfaz**: en español por defecto, con sistema de idiomas por plugins
- **Personalización**: sistema de plugins extensible (temas, idiomas, CSS, widgets, shells…)

## Qué puedes hacer

### Gestión de oportunidades

- Crear, editar y eliminar ofertas de trabajo y proyectos freelance.
- Cada oferta tiene: empresa, enlace de origen, ubicación, salario con periodo (hora/día/semana/mes/proyecto), beneficios y requisitos.
- Seguimiento de estado con un **pipeline de 8 etapas**: guardada → postulada → entrevista → prueba técnica → oferta recibida → contratada / rechazada / retirada, con selector visual y `status_changed_at`.
- **Vista Kanban** (nav o `Ctrl+B`): columnas por estado, drag & drop y movimiento por teclado, filtros por tipo, etiqueta, favoritas y búsqueda.
- **Historial por oferta**: línea de tiempo con notas, llamadas, correos e entrevistas; los cambios de estado se registran solos.
- **Contactos**: personas asociadas a cada oferta (email, teléfono, LinkedIn, notas).
- **Adjuntos**: CVs y archivos (máx. 25 MB) guardados localmente en `<appData>/attachments/`.
- **Etiquetas** con color y **favoritos** (estrella, `Ctrl+D` en el detalle) con filtros en lista y tablero.
- Búsqueda global (`Ctrl+K`) que también encuentra en notas, historial, contactos y etiquetas.
- **Autocompletado desde link**: en Nueva oferta, pega la URL y pulsa "Autocompletar" — woop descarga la página desde Rust (con límites anti-SSRF) y extrae título, empresa, ubicación y salario vía JSON-LD, Open Graph o `<title>` (mejor esfuerzo; extractores por dominio en `src/importers/`).
- **Importar/exportar CSV**: exporta con encabezados traducidos (UTF-8 con BOM para Excel) e importa con pantalla de mapeo de columnas, vista previa y resumen de errores por fila.
- **Deep links `woop://`**: `woop://new?url=…&title=…&company=…` abre Nueva oferta precargada (pensado para una futura extensión de navegador; formato en `docs/deep-links.md`, bookmarklet copiable en Opciones → Datos).

### Eventos y calendario

- Eventos asociados (entrevistas, deadlines) con fecha/hora, **recurrentes** (diario/semanal/mensual con intervalo) y edición "solo esta ocurrencia" vs "toda la serie".
- Panel de calendario mensual con ofertas y eventos marcados (las ocurrencias recurrentes se expanden al consultar).
- **Notificaciones nativas** del sistema: el scheduler revisa cada 30 s los eventos cuyo recordatorio (`reminderMinutes` en Opciones) ya venció, sin repetir avisos tras reiniciar la app.
- **Exportar a .ics** (RFC 5545) por evento o todos desde Opciones → Datos, con `VALARM` y `RRULE`/`EXDATE` para series — se puede suscribir desde Google/Outlook/Apple Calendar.
- **Seguimiento automático**: detecta ofertas "sin respuesta" (estados y días configurables), muestra la lista "Pendientes de seguimiento" en el dashboard con acciones (ya escribí / posponer / archivar) y plantillas de mensaje editables con variables.
- **Bandeja del sistema**: menú Abrir / Nueva oferta / Salir, opción "cerrar a la bandeja" y **captura rápida global** (`Ctrl+Shift+W` por defecto, configurable) que abre una ventanita para registrar empresa + enlace.

### Paneles de contenido

La pantalla principal tiene un layout fijo con paneles:

| Panel | Qué muestra |
|---|---|
| **Gráfica** | Actividad de ofertas por día/mes (línea temporal con navegación mensual) |
| **Calendario** | Mes actual con ofertas y eventos marcados |
| **Pendientes de seguimiento** | Ofertas sin respuesta (solo si hay) con acciones rápidas |
| **Recientes** | Últimas ofertas de los 7 días |

### Personalización

- **Temas**: claro/oscuro/sistema + color de acento personalizado + **temas por plugin** (8 incluidos: Ocean, Sunset, Midnight, Porcelain, Forest, Neon Nights, Solar Dusk, Brutal — algunos con CSS extra).
- **Idiomas**: es + en integrados; 12 packs de idioma instalables (de, fr, pt-BR, it, nl, pl, tr, cs, ar, el, ko, ja).
- **Snippets, plantillas y fuentes** personalizables por plugin.

## Sistema de plugins

Los plugins son **carpetas con `manifest.json` + archivos de datos** — no ejecutan código nativo, viven en `<appData>/plugins/` y se instalan desde **Opciones → Plugins** (multi-selección soportada). Se desactivan/eliminan desde la misma pantalla.

Tipos soportados:

| Tipo | Qué aporta |
|---|---|
| `lang` | Pack de idioma (550 claves en la base actual, fallback automático) |
| `theme` | Tema de color: variables `--c-*` + CSS extra opcional |
| `font` | Familia tipográfica del sistema (sans/mono) |
| `snippets` | Autocompletado de beneficios/requisitos |
| `template` | Plantillas que rellenan el formulario de oferta |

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
| `Ctrl+B` | Tablero Kanban |
| `Ctrl+,` | Opciones |
| `Esc` | Cerrar overlays |

## Estructura del repo

```
src/
  components/    UI: drawers, formularios, paneles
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

GPL-3.0-only — ver [LICENSE](LICENSE).
