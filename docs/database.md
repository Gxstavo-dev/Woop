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
| `settings` | clave/valor para todos los ajustes |

## Regla de oro de migraciones

**Nunca editar un `.sql` ya aplicado.** sqlx guarda un checksum de cada migración y rechaza cargar la BD si cambia → `Database.load()` falla y *toda* la app deja de funcionar.

Para cambiar el esquema o agregar datos semilla:

1. Crear `src-tauri/migrations/00N_descripcion.sql` con el siguiente número.
2. Registrarlo en `src-tauri/src/lib.rs` dentro de `add_migrations` con `Migration { version, description, sql: include_str!(...), kind: MigrationKind::Up }`.
3. `INSERT OR IGNORE` para seeds de `settings` (así reinstalar no duplica ni falla).

Migraciones existentes: `001_init` a `012_pipeline_status` (011 elimina claves de dev/shell; 012 reconstruye `opportunities` con el CHECK del pipeline y `status_changed_at`, mapeando `pending` → `applied`).

## Pipeline de estados

`opportunities.status` admite 8 valores definidos en `src/domain/status.ts` (única fuente de verdad): `saved`, `applied`, `interview`, `technical_test`, `offer`, `hired`, `rejected`, `withdrawn`. Finales: `hired`, `rejected`, `withdrawn`. `status_changed_at` se actualiza en cada cambio de estado y alimenta el kanban (días en etapa). Los backups viejos con `pending` se normalizan a `applied` al importar.

## Capa `src/db/`

- `settings.ts` — `DEFAULTS` + `parseSetting()` centralizan coerción (enum, booleanos, números con clamp, hex). `getAllSettings()` devuelve el objeto `Settings` completo; `setSetting()` hace upsert.
- `opportunities.ts` — `create` inserta oferta + beneficios + requisitos; `getById` devuelve `OpportunityFull`; `activityByDay(year, month)` alimenta la gráfica.
- `maintenance.ts` — `exportAllData`/`importAllData`/`clearAllData`/`validateImport` para la sección Datos de ajustes.
- `seed.ts` — solo corre con `import.meta.env.DEV`; incluye `seedSameDayPair()` (dos ofertas el mismo día para probar el DayPicker) protegido por una clave en `settings`.

## Settings disponibles

`currency`, `theme` (light/dark/system), `salaryPeriod`, `firstDayOfWeek`, `dateFormat`, `locale`, `reminderMinutes`, `userName`, `avatar` (emoji o data URL de imagen), `showEventTime`, `accentColor` (hex o ""), `colorTheme` (id de plugin de tema o ""), `disabledPlugins` (CSV de ids de plugins deshabilitados).

Nota: `avatar` guarda una data URL — crece la BD (~100-300 KB). Si se vuelve problema, migrar a archivo en disco + ruta.
