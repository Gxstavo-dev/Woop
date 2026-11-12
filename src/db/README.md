# src/db — Capa de datos local

SQLite vía `tauri-plugin-sql`. La base de datos es `sqlite:woop.db` y las
migraciones se registran desde Rust en `src-tauri/src/lib.rs`.

## Estructura

- `client.ts` — `getDb()`: carga la conexión (singleton) y activa
  `PRAGMA foreign_keys = ON`.
- `types.ts` — tipos TypeScript (`Opportunity`, `OpportunityFull`, `Benefit`,
  `Requirement`, `AppEvent`, `Settings`, inputs).
- `opportunities.ts`, `events.ts`, `benefits.ts`, `settings.ts` — repositorios
  con funciones async tipadas.
- `seed.ts` — datos de desarrollo (solo `import.meta.env.DEV`).

## Agregar una migración

1. Crea `src-tauri/migrations/00N_nombre.sql` con los cambios
   (`CREATE TABLE`, `ALTER TABLE`, etc.). Usa `IF NOT EXISTS` cuando aplique.
2. Regístrala en `src-tauri/src/lib.rs` dentro de `add_migrations`:

   ```rust
   vec![
       tauri_plugin_sql::Migration {
           version: 1,
           description: "init",
           sql: include_str!("../migrations/001_init.sql"),
           kind: tauri_plugin_sql::MigrationKind::Up,
       },
       tauri_plugin_sql::Migration {
           version: 2,
           description: "otra",
           sql: include_str!("../migrations/002_otra.sql"),
           kind: tauri_plugin_sql::MigrationKind::Up,
       },
   ]
   ```

3. `cargo check` en `src-tauri` para verificar que el SQL compila (el plugin lo
   valida al cargar). El plugin aplica las migraciones pendientes
   automáticamente al abrir la base de datos; nunca edites una migración ya
   aplicada, crea una nueva.

## Reglas

- IDs: `crypto.randomUUID()` (TEXT). Fechas: ISO 8601 UTC (`new Date().toISOString()`).
- `foreign_keys` ya está activo; los `ON DELETE CASCADE` funcionan.
- Nuevas tablas relacionadas con `opportunities` deben llevar
  `REFERENCES opportunities(id) ON DELETE CASCADE` y su índice.
