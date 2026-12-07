# Base de datos

SQLite vía `tauri-plugin-sql`. La conexión es `sqlite:woop.db` (resuelve a `~/.config/com.ale.woop/woop.db`); `getDb()` en `src/db/client.ts` es un singleton que activa `PRAGMA foreign_keys = ON`.

## Tablas (migración 001)

| Tabla | Contenido |
|---|---|
| `opportunities` | ofertas: tipo (job/freelance), empresa, url, ubicación, sueldo, estado (pipeline de 8, ver abajo), `status_changed_at`, `applied_at`, notas |
| `benefits` | catálogo de beneficios (nombre único) |
| `opportunity_benefits` | N:M oferta↔beneficio, `ON DELETE CASCADE` |
| `requirements` | requisitos por oferta, con `position` |
| `events` | citas/eventos ligados a una oferta (`starts_at`, `ends_at`, `recurrence_rule`, `recurrence_exdates`, `recurrence_parent_id` desde 014) |
| `event_notifications` | una fila por ocurrencia ya notificada (`event_id` + `occurrence_start`), `ON DELETE CASCADE` (014) |
| `opportunity_activity` | historial por oferta: `kind` (note/call/email/interview/status_change/other), `body`, `meta` JSON, `occurred_at` (migración 013) |
| `contacts` | contactos por oferta: nombre, cargo, email, teléfono, LinkedIn, notas (013) |
| `attachments` | metadatos de archivos: `kind` (cv/cover_letter/other), `file_path` relativo a `<appData>/attachments/<oppId>/`, tamaño (013) |
| `tags` + `opportunity_tags` | etiquetas globales con color (nombre único NOCASE) y vínculo N:M (013) |
| `benefit_values` | valor mensual estimado por beneficio (PK `benefit_id` → `benefits`, CASCADE), `monthly_value`, `currency` (015) |
| `freelance_details` | datos de cobro freelance 1:1 con `opportunities` (PK `opportunity_id`, CASCADE): cliente, tarifa (hourly/fixed), horas, vencimiento, estado de pago, `paid_amount` derivado (016) |
| `payments` | cobros parciales por proyecto freelance (`opportunity_id` CASCADE, amount, currency, paid_at, note) (016) |
| `settings` | clave/valor para todos los ajustes |

`opportunities.is_favorite` (INTEGER 0/1, columna añadida en 013) marca favoritos. Los cambios de estado se registran automáticamente en `opportunity_activity` con `kind='status_change'` y `meta={"from","to"}` desde `updateOpportunity`.

## Regla de oro de migraciones

**Nunca editar un `.sql` ya aplicado.** sqlx guarda un checksum de cada migración y rechaza cargar la BD si cambia → `Database.load()` falla y *toda* la app deja de funcionar.

Para cambiar el esquema o agregar datos semilla:

1. Crear `src-tauri/migrations/00N_descripcion.sql` con el siguiente número.
2. Registrarlo en `src-tauri/src/lib.rs` dentro de `add_migrations` con `Migration { version, description, sql: include_str!(...), kind: MigrationKind::Up }`.
3. `INSERT OR IGNORE` para seeds de `settings` (así reinstalar no duplica ni falla).

Migraciones existentes: `001_init` a `017_trash` (011 elimina claves de dev/shell; 012 reconstruye `opportunities` + hijas con el CHECK del pipeline y `status_changed_at`, mapeando `pending` → `applied`; 013 añade historial/contactos/adjuntos/etiquetas/`is_favorite`; 014 añade recurrencia/exdates a `events`, `event_notifications`, `opportunities.follow_up_snoozed_until`; 015 añade `benefit_values`; 016 añade `freelance_details` + `payments`; 017 añade `deleted_at` a `opportunities` y `events` para la papelera).

Ojo con reconstrucciones de tabla: sqlx ejecuta migraciones en transacción con `foreign_keys=ON`, así que `PRAGMA foreign_keys=OFF` y `legacy_alter_table` no sirven — hay que renombrar y recrear también las tablas hijas (ver 012).

## Pipeline de estados

`opportunities.status` admite 8 valores definidos en `src/domain/status.ts` (única fuente de verdad): `saved`, `applied`, `interview`, `technical_test`, `offer`, `hired`, `rejected`, `withdrawn`. Finales: `hired`, `rejected`, `withdrawn`. `status_changed_at` se actualiza en cada cambio de estado y alimenta el kanban (días en etapa). Los backups viejos con `pending` se normalizan a `applied` al importar.

## Capa `src/db/`

- `settings.ts` — `DEFAULTS` + `parseSetting()` centralizan coerción (enum, booleanos, números con clamp, hex). `getAllSettings()` devuelve el objeto `Settings` completo; `setSetting()` hace upsert.
- Papelera (017): `deleted_at` en `opportunities` y `events`. Todas las consultas normales filtran `deleted_at IS NULL`; `removeOpportunity`/`removeEvent` son borrados suaves, `purgeOpportunity`/`purgeEvent` borran en firme (la oferta también borra sus archivos de adjuntos vía el comando Rust `purge_attachments`). `purgeExpiredTrash`/`purgeExpiredEvents` vacían lo anterior a `trashDays` (default 30) al iniciar la app. Vista en Opciones → Datos → Papelera; el borrado de una oferta muestra un toast con Deshacer (8 s, `Ctrl+Z`).
- `opportunities.ts` — `create` inserta oferta + beneficios + requisitos; `getById` devuelve `OpportunityFull` (incluye `tags`); `updateOpportunity` registra `status_change` en el historial; `listOpportunities` filtra por estado/tipo/favorito/etiqueta; `searchOpportunities` busca también en notas, historial, contactos y etiquetas; `activityByDay(year, month)` alimenta la gráfica.
- `activity.ts` / `contacts.ts` / `attachments.ts` / `tags.ts` — CRUD del enriquecimiento por oferta. `attachments.ts` además copia archivos vía el comando Rust `store_attachment` (límite 25 MB, nombre saneado, destino `<appData>/attachments/<oppId>/`) y los abre/borra con plugin-fs/opener.
- `events.ts` — CRUD + recurrencia: `listEventsInRange`/`listAllEvents` expanden RRULE (subconjunto DAILY/WEEKLY/MONTHLY con INTERVAL/UNTIL/COUNT, en `src/domain/recurrence.ts`) a `EventOccurrence`; `editEventOccurrence`/`deleteEventOccurrence` implementan "solo esta" (exdate + evento sustituto con `recurrence_parent_id`) vs "toda la serie"; `collectDueNotifications` devuelve ocurrencias cuyo recordatorio venció y las marca en `event_notifications` (sobrevive reinicios, ignora eventos >1 h pasados).
- `followups.ts` — `listFollowUps(statuses, days)`: ofertas en esos estados sin actividad (max de `applied_at`, `status_changed_at`, última `opportunity_activity`) en N días y sin `follow_up_snoozed_until` vigente; `snoozeFollowUp`, `parseFollowUpStatuses`, `renderFollowUpTemplate` (variables `{{empresa}} {{puesto}} {{dias}} {{nombre}}`).
- `benefitValues.ts` — CRUD de `benefit_values` para el comparador.
- `freelance.ts` — `freelance_details` 1:1 (`upsertFreelanceDetails`, `paid_amount` se recalcula sumando `payments` de la misma moneda) + CRUD de `payments`; consultas para la vista Cobros (`listFreelanceJobs`, `paidByMonth`, `listDueFreelance` para avisos de vencimiento) y `listOpportunitiesForCsv` (JOIN aplanado para el CSV).
- `stats.ts` — métricas de la vista Estadísticas: embudo (vía `opportunity_activity` `status_change` + inferencia del estado actual), tasas de respuesta/entrevista/éxito, días medios y mediana hasta primera respuesta, buckets semanales, fuentes por dominio y sueldo normalizado a mensual por moneda (`toMonthly`: hora×173.3, día×34.7, semana×4.33, quincena×2.17; proyectos excluidos). `computeStats` es puro y testeado en `stats.test.ts`.
- `maintenance.ts` — export JSON `version: 2` incluye todas las tablas nuevas (adjuntos solo como metadatos, `event_notifications` como estado de avisos); `importAllData` normaliza estados legacy, `is_favorite` booleano→0/1 y avisa de adjuntos sin archivo; `clearAllData` borra todo incluido `tags`.
- `seed.ts` — solo corre con `import.meta.env.DEV`; incluye `seedSameDayPair()` (dos ofertas el mismo día para probar el DayPicker) protegido por una clave en `settings`.

## Integraciones de escritorio (`src/lib/`)

- `notifications.ts` — scheduler cada 30 s: eventos cuyo `starts_at - reminderMinutes` venció (vía `collectDueNotifications`) y ofertas en seguimiento vencido; pide permiso la primera vez (`checkNotifyPermission`) y deduplica follow-ups por `oppId|lastTouch` en localStorage.
- `desktop.ts` — hook `useDesktopIntegrations`: arranca el scheduler, escucha `woop:tray-action` (nueva oferta desde bandeja), `woop:data-changed` (refresco tras captura rápida), registra el atajo global configurable y aplica "cerrar a la bandeja" (`onCloseRequested` → `hide()`).
- `ics.ts` — generador ICS RFC 5545 sin dependencias (`escapeIcsText`, folding a 75 octetos, `VALARM` según `reminderMinutes`, `RRULE`/`EXDATE` para series). Tests en `ics.test.ts`.
- `src/domain/recurrence.ts` — parser/expansor del subconjunto RRULE con tests en `recurrence.test.ts`.

## Settings disponibles

`currency`, `theme` (light/dark/system), `salaryPeriod`, `firstDayOfWeek`, `dateFormat`, `locale`, `reminderMinutes`, `userName`, `avatar` (emoji o data URL de imagen), `showEventTime`, `accentColor` (hex o ""), `colorTheme` (id de plugin de tema o ""), `disabledPlugins` (CSV de ids de plugins deshabilitados), `followUpEnabled` (bool), `followUpDays` (default 7), `followUpStatuses` (CSV de estados), `followUpTemplates` (JSON array de mensajes con variables), `closeToTray` (bool), `quickCaptureShortcut` (acelerador Tauri, default `Ctrl+Shift+W`), `weeklyGoal` (default 5), `weeklyGoalNotify` (bool).

Nota: `avatar` guarda una data URL — crece la BD (~100-300 KB). Si se vuelve problema, migrar a archivo en disco + ruta.
