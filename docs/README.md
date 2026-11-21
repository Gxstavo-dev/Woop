# woop — documentación

App de escritorio para dar seguimiento a oportunidades laborales (Tauri 2 + React 19 + TypeScript + Tailwind v4 + Zustand + SQLite vía `tauri-plugin-sql`).

## Contenido

- [Arquitectura](architecture.md) — estructura de carpetas, flujo de datos, convenciones.
- [Base de datos](database.md) — esquema, migraciones (regla de oro), capa `src/db/`.
- [Temas y apariencia](theming.md) — variables CSS `--c-*`, modo oscuro, fondo, acento, temas por plugin.
- [Internacionalización](i18n.md) — diccionario es/en, hook `useT`, fechas/números por locale.
- [Plugins](plugins.md) — sistema de plugins externos: lang packs y temas de color.
- [Claves de traducción](i18n-keys.md) — lista completa de claves para lang packs.
- [Componentes UI](ui.md) — Drawer base, campos inline, drawers y stores.
