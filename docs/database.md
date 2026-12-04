# Base de datos

SQLite vía `tauri-plugin-sql`. La conexión es `sqlite:woop.db` (resuelve a `~/.config/com.ale.woop/woop.db`); `getDb()` en `src/db/client.ts` es un singleton que activa `PRAGMA foreign_keys = ON`.

## Tablas (migración 001)

| Tabla | Contenido |
|---|---|
| `opportunities` | ofertas: tipo (job/freelance), empresa, url, ubicación, sueldo, estado (pipeline de 8, ver abajo), `status_changed_at`, `applied_at`, notas |
| `benefits` | catálogo de beneficios (nombre único) |
| `opportunity_benefits` | N:M oferta↔beneficio, `ON DELETE CASCADE` |
| `requirements` | requisitos por oferta, con `position` |
| `events` | citas/eventos ligados a una oferta (`starts_at`, `ends_at`) |
| `opportunity_activity` | historial por oferta: `kind` (note/call/email/interview/status_change/other), `body`, `meta` JSON, `occurred_at` (migración 013) |
| `contacts` | contactos por oferta: nombre, cargo, email, teléfono, LinkedIn, notas (013) |
| `attachments` | metadatos de archivos: `kind` (cv/cover_letter/other), `file_path` relativo a `<appData>/attachments/<oppId>/`, tamaño (013) |
| `tags` + `opportunity_tags` | etiquetas globales con color (nombre único NOCASE) y vínculo N:M (013) |
| `settings` | clave/valor para todos los ajustes |

`opportunities.is_favorite` (INTEGER 0/1, columna añadida en 013) marca favoritos. Los cambios de estado se registran automáticamente en `opportunity_activity` con `kind='status_change'` y `meta={"from","to"}` desde `updateOpportunity`.

## Regla de oro de migraciones

**Nunca editar un `.sql` ya aplicado.** sqlx guarda un checksum de cada migración y rechaza cargar la BD si cambia → `Database.load()` falla y *toda* la app deja de funcionar.

Para cambiar el esquema o agregar datos semilla:

1. Crear `src-tauri/migrations/00N_descripcion.sql` con el siguiente número.
2. Registrarlo en `src-tauri/src/lib.rs` dentro de `add_migrations` con `Migration { version, description, sql: include_str!(...), kind: MigrationKind::Up }`.
3. `INSERT OR IGNORE` para seeds de `settings` (así reinstalar no duplica ni falla).

Migraciones existentes: `001_init` a `013_opportunity_enrichment` (011 elimina claves de dev/shell; 012 reconstruye `opportunities` + hijas con el CHECK del pipeline y `status_changed_at`, mapeando `pending` → `applied`; 013 añade historial/contactos/adjuntos/etiquetas/`is_favorite`).

Ojo con reconstrucciones de tabla: sqlx ejecuta migraciones en transacción con `foreign_keys=ON`, así que `PRAGMA foreign_keys=OFF` y `legacy_alter_table` no sirven — hay que renombrar y recrear también las tablas hijas (ver 012).

## Pipeline de estados

`opportunities.status` admite 8 valores definidos en `src/domain/status.ts` (única fuente de verdad): `saved`, `applied`, `interview`, `technical_test`, `offer`, `hired`, `rejected`, `withdrawn`. Finales: `hired`, `rejected`, `withdrawn`. `status_changed_at` se actualiza en cada cambio de estado y alimenta el kanban (días en etapa). Los backups viejos con `pending` se normalizan a `applied` al importar.

## Capa `src/db/`

- `settings.ts` — `DEFAULTS` + `parseSetting()` centralizan coerción (enum, booleanos, números con clamp, hex). `getAllSettings()` devuelve el objeto `Settings` completo; `setSetting()` hace upsert.
- `opportunities.ts` — `create` inserta oferta + beneficios + requisitos; `getById` devuelve `OpportunityFull` (incluye `tags`); `updateOpportunity` registra `status_change` en el historial; `listOpportunities` filtra por estado/tipo/favorito/etiqueta; `searchOpportunities` busca también en notas, historial, contactos y etiquetas; `activityByDay(year, month)` alimenta la gráfica.
- `activity.ts` / `contacts.ts` / `attachments.ts` / `tags.ts` — CRUD del enriquecimiento por oferta. `attachments.ts` además copia archivos vía el comando Rust `store_attachment` (límite 25 MB, nombre saneado, destino `<appData>/attachments/<oppId>/`) y los abre/borra con plugin-fs/opener.
- `maintenance.ts` — export JSON `version: 2` incluye todas las tablas nuevas (adjuntos solo como metadatos); `importAllData` normaliza estados legacy, `is_favorite` booleano→0/1 y avisa de adjuntos sin archivo; `clearAllData` borra todo incluido `tags`.
- `seed.ts` — solo corre con `import.meta.env.DEV`; incluye `seedSameDayPair()` (dos ofertas el mismo día para probar el DayPicker) protegido por una clave en `settings`.

## Settings disponibles

`currency`, `theme` (light/dark/system), `salaryPeriod`, `firstDayOfWeek`, `dateFormat`, `locale`, `reminderMinutes`, `userName`, `avatar` (emoji o data URL de imagen), `showEventTime`, `accentColor` (hex o ""), `colorTheme` (id de plugin de tema o ""), `disabledPlugins` (CSV de ids de plugins deshabilitados).

Nota: `avatar` guarda una data URL — crece la BD (~100-300 KB). Si se vuelve problema, migrar a archivo en disco + ruta.
