# woop — documentación

App de escritorio para dar seguimiento a oportunidades laborales (Tauri 2 + React 19 + TypeScript + Tailwind v4 + Zustand + SQLite vía `tauri-plugin-sql`).

## Contenido

- [Arquitectura](architecture.md) — estructura de carpetas, flujo de datos, convenciones.
- [Base de datos](database.md) · [cifrado de la BD](db/encryption.md) — esquema, migraciones (regla de oro), capa `src/db/`.
- [Temas y apariencia](theming.md) — variables CSS `--c-*`, modo oscuro, acento, temas por plugin.
- [Internacionalización](i18n.md) — diccionario es/en, hook `useT`, fechas/números por locale.
- [Plugins](plugins.md) — sistema de plugins externos: lang packs y temas de color.
- [Claves de traducción](i18n-keys.md) — lista completa de claves para lang packs.
- [Componentes UI](ui.md) — Drawer base, campos inline, drawers y stores.
- [Respaldo y calendario externo](backup.md) — backup automático a carpeta, cifrado opcional, `woop-eventos.ics`.
- [Roadmap](roadmap.md) — alcance implementado y decisiones fuera de alcance.
- [Actualizaciones](updater.md) — updater firmado, claves minisign y publicación de `latest.json`.
- [Release y firma](release.md) — workflow multiplataforma, secrets y publicación de versiones.
