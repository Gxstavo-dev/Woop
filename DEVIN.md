# DEVIN.md — Plan de desarrollo de woop

Lee este archivo completo antes de empezar. Contiene el contexto del proyecto,
las reglas generales y una lista ordenada de tareas. Ejecútalas EN ORDEN.

## Cómo trabajar con este archivo

1. Lee "Contexto" y "Reglas generales". Aplican a TODAS las tareas.
2. Antes de empezar cada tarea, explora el repo (`src/`, `src/db/`, `src-tauri/`,
   `docs/`) y adáptate al código real. Si algo que se menciona aquí ya no existe,
   no lo recrees.
3. Haz UNA rama y UN pull request por tarea (`feat/tarea-N-nombre`).
4. Al terminar cada tarea, ejecuta `pnpm exec tsc --noEmit` y `pnpm tauri dev`.
   No pases a la siguiente tarea si hay errores.
5. Marca la tarea como hecha en el "Registro de progreso" de abajo (en el mismo PR).
6. Si una tarea es ambigua o choca con el código existente, toma la decisión más
   conservadora, documéntala en el PR y sigue. Solo detente si hay riesgo de
   perder datos del usuario.
7. Las tareas 1 y 8 son las de mayor riesgo para los datos: antes de tocar la BD,
   crea un script o nota en el PR que explique cómo respaldar el `.sqlite`.

## Registro de progreso

- [x] Tarea 1: Pipeline de estados + Kanban
- [x] Tarea 2: Historial, contactos, adjuntos, etiquetas y favoritos
- [x] Tarea 3: Notificaciones, seguimiento automático, recurrentes, .ics, bandeja
- [ ] Tarea 4: Captura rápida (link, CSV, deep link)
- [ ] Tarea 5: Estadísticas y comparador
- [ ] Tarea 6: Campos de Freelance
- [ ] Tarea 7: Respaldo automático y calendario externo
- [ ] Tarea 8: Calidad de vida (papelera, duplicar, updater, cifrado)
- [ ] Tarea 9 (opcional): IA con API key propia

Orden recomendado: 1 → 2 → 3 son la base (cambian el esquema). 4 a 8 son casi
independientes entre sí. La 9 es la última y la más prescindible.

---

## Contexto del proyecto

woop es una app de escritorio local-first para dar seguimiento a oportunidades
laborales y proyectos freelance. Stack: Tauri 2 + React 19 + TypeScript (strict)
+ Tailwind v4 (paleta como variables CSS `--c-*`) + zustand + SQLite vía
`tauri-plugin-sql`. Gestor de paquetes: pnpm. Sin nube, sin cuentas, sin
telemetría. La interfaz está en español por defecto.

Ya existe: CRUD de ofertas (empresa, link, ubicación, sueldo con periodo,
beneficios, requisitos), eventos con calendario mensual y agenda, recordatorios,
búsqueda global (Ctrl+K), drawers, temas claro/oscuro/sistema, i18n es/en con
packs instalables, sistema de plugins basado en datos (JSON/HTML, sin código
nativo), atajos remapeables (Ctrl+K búsqueda, Ctrl+N nueva oferta, Ctrl+,
opciones) y export/import de backup JSON.

IMPORTANTE: los sistemas de "shell" y de "paneles configurables"
(`settings.layoutConfig`) fueron ELIMINADOS. El dashboard tiene layout fijo. No
los recrees.

## Reglas generales (aplican a todas las tareas)

- Migraciones SQLite versionadas NUEVAS. NUNCA edites las existentes. Las
  migraciones deben preservar los datos actuales.
- Todo texto de UI va por el sistema i18n, con claves en `es` y `en` (y fallback
  automático para los packs instalables).
- Solo variables `--c-*` para colores; debe funcionar en claro y oscuro.
- Los backups JSON existentes deben seguir importándose: versiona el formato de
  export/import.
- Los atajos nuevos se registran en el sistema remapeable existente.
- Accesibilidad: navegación completa por teclado, roles y aria correctos.
- Actualiza `docs/` (db, ui) y el seed de desarrollo en cada tarea.
- Sin dependencias nuevas salvo que la tarea lo indique o sea claramente
  necesario; en ese caso justifícalo en el PR.
- Antes de terminar cada tarea: `pnpm exec tsc --noEmit` y `pnpm tauri dev` sin
  errores. Commits pequeños y descriptivos.

---

## Tarea 1: Pipeline con más estados + vista Kanban

Reemplaza los 3 estados actuales (pending / hired / rejected) por un pipeline
completo y añade una vista Kanban.

### Estados

`saved` (Guardada), `applied` (Postulada), `interview` (Entrevista),
`technical_test` (Prueba técnica), `offer` (Oferta recibida), `hired`
(Contratada), `rejected` (Rechazada), `withdrawn` (Retirada).

- Migración: `pending` → `applied`; `hired` y `rejected` se mantienen. Actualiza
  el CHECK de la columna `status` (en SQLite implica recrear la tabla: hazlo
  dentro de una transacción, copiando datos e índices).
- Añade `status_changed_at TEXT` y actualízalo en cada cambio de estado.
- Define los estados en UN solo módulo (`src/domain/status.ts`) con: id, clave
  i18n, color (variable `--c-*`), orden y si es "final" (hired, rejected,
  withdrawn). Todo el código (tablas, búsqueda, filtros, estadísticas) debe leer
  de ahí; nada hardcodeado.
- Actualiza el selector visual de estado, los filtros, la búsqueda, el import de
  backups viejos (mapear `pending` → `applied`) y los plugins de ejemplo que
  referencien estados.

### Vista Kanban

- Nueva vista accesible desde el nav y con atajo `Ctrl+B`, alternable con la
  vista de lista ("Lista | Kanban").
- Una columna por estado (las finales pueden colapsarse), con contador.
- Tarjetas: empresa, tipo (formal/freelance), sueldo, ubicación truncada, fecha
  de último cambio y días en la columna actual.
- Arrastrar y soltar entre columnas con la API nativa HTML5 o `@dnd-kit/core`
  (elige la más ligera y accesible). También soporte de teclado: seleccionar la
  tarjeta con Enter y moverla con ← / →.
- Al soltar, actualiza el estado en la base de datos con actualización
  optimista y rollback si falla.
- Filtros por tipo y búsqueda de texto sobre el tablero.
- Clic en una tarjeta abre el drawer de detalle existente.

### Criterios de aceptación

- Datos existentes migrados sin pérdida; prueba con una BD con ofertas en los 3
  estados antiguos.
- Tests unitarios para la migración y el módulo de estados (si el proyecto no
  tiene runner, añade `vitest`).

---

## Tarea 2: Historial, contactos, adjuntos, etiquetas y favoritos

Enriquece cada oportunidad. Nueva migración con estas tablas:

- `opportunity_activity`: id, opportunity_id (FK CASCADE), kind
  (`note`|`call`|`email`|`interview`|`status_change`|`other`), body TEXT, meta
  TEXT (JSON), occurred_at, created_at. Los cambios de estado se registran SOLOS
  aquí (`kind='status_change'`, guarda estado anterior y nuevo en `meta`).
- `contacts`: id, opportunity_id (FK CASCADE), name, role, email, phone,
  linkedin_url, notes.
- `attachments`: id, opportunity_id (FK CASCADE), kind
  (`cv`|`cover_letter`|`other`), label, file_path (ruta dentro de
  `<appData>/attachments/<oppId>/`), original_name, size_bytes, created_at.
- `tags` (id, name UNIQUE NOCASE, color) y `opportunity_tags` (N:M).
- Columna `opportunities.is_favorite INTEGER NOT NULL DEFAULT 0`.

### UI (drawer de detalle, con pestañas: Resumen | Historial | Contactos | Adjuntos)

- **Historial**: línea de tiempo vertical, más reciente arriba. Formulario rápido
  para añadir nota/llamada/correo con fecha editable. Editar y borrar entradas.
- **Contactos**: lista con acciones (copiar correo, abrir `mailto:`, abrir
  LinkedIn con `plugin-opener`). CRUD en línea.
- **Adjuntos**: botón "Adjuntar archivo" con el diálogo nativo de Tauri
  (`plugin-dialog`); el archivo se COPIA a `<appData>/attachments/`. Abrir con la
  app del sistema, eliminar (borra también el archivo). Límite de 25 MB y
  validación de nombre (evita path traversal). Configura permisos mínimos de
  fs/dialog en capabilities.
- **Etiquetas**: chips con color, creación con Enter y autocompletado; filtro por
  etiqueta en lista, kanban y búsqueda.
- **Favorito**: estrella en tarjeta, fila y drawer; filtro "Solo favoritas".
  Atajo `Ctrl+D` en el drawer.

### Extras

- El export/import JSON incluye todo lo nuevo (adjuntos solo como metadatos;
  avisa en el import que los archivos no viajan). Sube la versión del formato.
- La búsqueda Ctrl+K también busca en notas del historial, contactos y etiquetas.
- Seed de desarrollo con ejemplos de cada tipo de dato.

---

## Tarea 3: Notificaciones nativas, seguimiento automático, recurrentes, .ics y bandeja

Convierte los recordatorios en notificaciones nativas del sistema y añade
seguimiento automático y eventos recurrentes.

### Notificaciones nativas

- Integra `tauri-plugin-notification` (Rust + JS + permisos). Pide permiso la
  primera vez y muestra un estado claro en Opciones si fue denegado.
- Un scheduler (frontend o Rust, lo que sea más fiable con la ventana en segundo
  plano) que cada 30 s revise los eventos cuyo `starts_at - reminderMinutes` ya
  pasó y que no se hayan notificado. Añade `events.notified_at` para no repetir.
- Al hacer clic en la notificación, abre la app y el evento/oportunidad.
- Debe sobrevivir a reinicios (reprograma al arrancar) y no notificar eventos
  pasados hace más de 1 hora.

### Seguimiento automático ("sin respuesta")

- Nuevos ajustes: `followUpEnabled` (bool), `followUpDays` (default 7),
  `followUpStatuses` (por defecto: applied, interview, technical_test).
- Una oportunidad en esos estados sin actividad (ni cambio de estado ni entrada
  de historial) en N días genera un aviso en la app y una notificación nativa,
  una vez por ciclo.
- Lista "Pendientes de seguimiento" accesible desde el dashboard, con botones:
  "Ya les escribí" (registra una nota en el historial y reinicia el contador),
  "Posponer 3 días" y "Archivar como Retirada".
- Plantillas de mensaje de seguimiento (texto con variables `{{empresa}}`,
  `{{puesto}}`, `{{dias}}`, `{{nombre}}`) editables en Opciones, con botón
  "Copiar". Intégralo con el plugin tipo `template` si encaja.

### Eventos recurrentes

- Añade a `events`: `recurrence_rule TEXT` (subconjunto de RRULE: DAILY, WEEKLY,
  MONTHLY, con INTERVAL y UNTIL/COUNT) y `recurrence_parent_id`.
- Expande las ocurrencias al consultar (por rango de fechas) en lugar de guardar
  una fila por ocurrencia. Editar "solo esta" vs "toda la serie".
- El calendario y la agenda deben mostrarlas.

### Exportar a .ics

- Exportar un evento, todos los eventos o un rango a `.ics` (RFC 5545), con
  `VALARM` según `reminderMinutes` y `RRULE` en recurrentes. Usa el diálogo de
  guardado de Tauri. Sin dependencias pesadas: genera el texto a mano y añade
  tests con casos de escape de comas, saltos de línea y zonas horarias.

### Bandeja del sistema y captura rápida

- Ícono en la bandeja (Tauri 2 tray) con menú: Abrir woop, Nueva oferta, Salir.
- Cerrar la ventana la oculta a la bandeja (opcional en Opciones, default off).
- Atajo GLOBAL configurable (default `Ctrl+Shift+W`,
  `tauri-plugin-global-shortcut`) que abre una ventana pequeña "Captura rápida"
  (solo empresa, link, tipo) y guarda la oportunidad con estado `saved`.

---

## Tarea 4: Captura rápida de ofertas, CSV y deep links

### Importar desde un link (mejor esfuerzo)

- En "Nueva oferta", un campo "Pegar link" con botón "Autocompletar".
- La descarga del HTML se hace desde RUST (comando Tauri con `reqwest`, timeout
  10 s, límite de 2 MB, solo http/https, user-agent propio, bloqueando IPs
  privadas y localhost para evitar SSRF). El frontend nunca hace fetch directo.
- Extractor por capas, tolerante a fallos:
  1. JSON-LD `JobPosting` (title, hiringOrganization, jobLocation, baseSalary,
     description).
  2. Open Graph / meta tags.
  3. `<title>` como último recurso.
- Rellena SOLO campos vacíos, deja que el usuario revise antes de guardar y
  guarda siempre el link original. Si falla, muestra un mensaje claro sin
  bloquear el formulario.
- Estructura los extractores por dominio (`src/importers/`) con una interfaz
  común y 3 ejemplos (genérico, Indeed, LinkedIn). Aclara en la UI que es
  "ayuda, puede no funcionar en todos los sitios".
- Tests con fixtures HTML guardados en el repo (nada de red en tests).

### CSV

- Exportar oportunidades a CSV (encabezados traducidos, UTF-8 con BOM para Excel,
  escape correcto) e importar desde CSV con pantalla de mapeo de columnas y vista
  previa/resumen de errores antes de confirmar.

### Deep link para una futura extensión de navegador

- Registra el esquema `woop://` con `tauri-plugin-deep-link`:
  `woop://new?url=...&title=...&company=...` abre "Nueva oferta" precargada.
- NO construyas la extensión; documenta el formato en `docs/` y añade un
  bookmarklet de ejemplo copiable desde Opciones → Datos.
- Valida y sanea todos los parámetros del deep link (son entrada no confiable).

---

## Tarea 5: Estadísticas y comparador de ofertas

Añade una vista "Estadísticas" (nav + atajo `Ctrl+I`) y un comparador. Como el
dashboard ya no tiene paneles configurables, será una vista propia.

### Métricas (en `src/db/stats.ts`, con SQL y tests)

- Embudo: postuladas → entrevista → prueba técnica → oferta → contratada, con
  conteo y porcentaje de conversión entre etapas. Usa `opportunity_activity`
  (`status_change`) para saber qué etapas atravesó cada oferta, no solo el estado
  actual.
- Tasa de respuesta (ofertas que pasaron de `applied` a cualquier estado distinto
  de `withdrawn`), de entrevistas y de éxito.
- Tiempo medio y mediana entre postular y primera respuesta.
- Filtros: rango de fechas (7/30/90 días/todo) y tipo (formal/freelance/ambos).
- Postulaciones por semana (barras) y por fuente (dominio del link).
- Sueldo medio por periodo normalizado (convierte a mensual con factores
  documentados y muestra la moneda; no mezcles monedas).

### Metas semanales

- Ajuste `weeklyGoal` (default 5 postulaciones). Barra de progreso en el
  dashboard, racha de semanas cumplidas y aviso opcional (notificación nativa) el
  viernes si falta poco.

### Comparador

- Seleccionar 2–4 ofertas (casillas en lista/kanban → botón "Comparar") y mostrar
  una tabla lado a lado: sueldo normalizado a mensual, beneficios (marcando cuáles
  tiene cada una y cuáles no), ubicación, estado, favoritas y etiquetas.
- "Sueldo estimado total": campo opcional por beneficio con valor mensual (ej.
  vales, bonos) para calcular un total comparable. Guárdalo en una tabla
  `benefit_values` editable desde el comparador.

### Mapa (versión local-first)

- No cargues mapas en línea ni tiles (la app no tiene telemetría ni dependencias
  de red). Añade un botón "Ver en mapa" que abre la ubicación en el navegador del
  sistema con `plugin-opener`.

Usa Recharts (ya instalado) con colores `--c-*` y soporte de tema oscuro.

---

## Tarea 6: Campos específicos de Freelance

Haz que "freelance" sea realmente distinto de "trabajo formal".

- Nueva tabla `freelance_details` (1:1 con `opportunities`, FK CASCADE):
  client_name, rate_type (`hourly`|`fixed`), rate_amount, currency,
  estimated_hours, due_date, payment_status (`unpaid`|`invoiced`|`partial`|
  `paid`), paid_amount, invoiced_at, paid_at, payment_notes.
- Tabla `payments` (id, opportunity_id, amount, currency, paid_at, note) para
  registrar cobros parciales; `paid_amount` se deriva de ella.
- En el formulario y el drawer: si el tipo es freelance, mostrar este bloque en
  lugar de los campos de prestaciones laborales (los datos de beneficios no se
  borran si cambia el tipo).
- Cálculo automático del total estimado (tarifa × horas) y del saldo pendiente.
- Aviso por proximidad de `due_date`, integrado con el sistema de notificaciones
  de la Tarea 3.
- Vista "Cobros": pendientes por cobrar, total cobrado por mes (gráfica de barras
  con `--c-*`), filtro por cliente y por moneda (sin mezclar monedas).
- Incluye todo en export/import JSON y CSV.

---

## Tarea 7: Respaldo automático y calendario externo (opcional)

Respaldo y sincronización OPCIONALES, manteniendo el principio "sin cuentas ni
nube propia". Todo desactivado por defecto.

### Respaldo automático a una carpeta

- Opciones → Datos → "Respaldo automático": el usuario elige una carpeta (puede
  estar dentro de Dropbox, iCloud, Syncthing, Google Drive de escritorio, etc.;
  esas apps sincronizan, woop solo escribe archivos).
- Frecuencia: al cerrar, diario o semanal. Rotación: conservar los últimos N
  (default 10). Nombre `woop-backup-AAAA-MM-DD-HHmm.json`.
- Opción de cifrar el respaldo con contraseña (AES-GCM con clave derivada por
  Argon2id/PBKDF2 vía WebCrypto o crate Rust; la contraseña nunca se guarda).
- Botón "Restaurar desde respaldo" con vista previa de lo que contiene y
  confirmación explícita. Registra la fecha del último respaldo exitoso y muestra
  un error visible si falla.

### Calendario externo, sin OAuth

- Genera y mantiene un archivo `woop-eventos.ics` actualizado automáticamente en
  la carpeta elegida, para suscribirse desde Google Calendar/Outlook/Apple
  Calendar (carpeta sincronizada). Documenta el paso a paso en `docs/`.
- NO implementes login con Google ni OAuth.

### Fuera de alcance

Documenta en `docs/roadmap.md`, sin implementar: versión móvil con Tauri Mobile y
sincronización entre dispositivos.

---

## Tarea 8: Calidad de vida (papelera, duplicar, updater, cifrado)

Cada punto en commits separados.

### Papelera y deshacer

- Borrado SUAVE: columna `deleted_at` en `opportunities` (y eventos). Las
  consultas normales excluyen las eliminadas.
- Toast "Oferta eliminada · Deshacer" durante 8 s (y `Ctrl+Z` mientras esté
  visible).
- Vista "Papelera" en Opciones: restaurar o eliminar definitivamente; vaciado
  automático a los 30 días (configurable). El borrado definitivo también elimina
  los adjuntos del disco.

### Duplicar oportunidad

- Acción "Duplicar" en drawer/lista/kanban (`Ctrl+Shift+D`): copia campos,
  beneficios, requisitos, etiquetas y contactos; NO copia historial, eventos ni
  adjuntos; estado inicial `saved`; sufijo "(copia)" traducido.

### Actualizaciones automáticas

- `tauri-plugin-updater`: comprobación al iniciar (desactivable en Opciones),
  firma con clave pública incluida en `tauri.conf.json` y diálogo "Hay una
  versión nueva → Instalar y reiniciar". Documenta cómo generar las claves y
  publicar `latest.json` en GitHub Releases. No incluyas claves privadas en el
  repo.
- Es la única conexión de red automática: hazlo explícito en la UI y en el README.

### Cifrado de la base de datos (investiga primero)

- Evalúa si es viable cifrar SQLite con `tauri-plugin-sql` (SQLCipher requiere
  compilar sqlx con soporte). Escribe un breve análisis en
  `docs/db/encryption.md` con opciones y costo.
- Implementa SOLO si es viable sin romper la compilación en Windows/macOS/Linux.
  Si no, deja el análisis y, como alternativa, usa el respaldo cifrado de la
  Tarea 7.
- Si lo implementas: guarda la clave en el llavero del sistema (no en archivos) y
  ofrece migrar la BD existente.

---

## Tarea 9 (opcional): IA con tu propia API key

Asistencia con IA, OPCIONAL y DESACTIVADA por defecto, porque implica enviar
datos fuera del equipo. Haz esta tarea solo si el dueño del repo lo confirma.

- Opciones → IA: proveedor (Anthropic / OpenAI / endpoint compatible), modelo,
  API key guardada en el llavero del sistema (no en SQLite ni en el backup). Aviso
  claro: "Al usar estas funciones, el texto de la oferta se envía al proveedor que
  elijas". Checkbox de consentimiento obligatorio.
- Las llamadas HTTP se hacen desde Rust (comando Tauri), con timeout, manejo de
  errores y sin registrar la API key en logs.
- Funciones (botones en el drawer de detalle):
  1. "Extraer datos" de un texto de oferta pegado → empresa, sueldo, beneficios,
     requisitos (salida JSON validada con zod antes de rellenar el formulario).
  2. "Comparar con mi CV": el usuario guarda un texto de CV en Opciones; devuelve
     coincidencias y requisitos que faltan.
  3. "Redactar seguimiento" usando el historial y las plantillas.
  4. "Preguntas de entrevista" según puesto y requisitos.
- Toda salida se muestra como borrador editable; nunca se guarda sin confirmar.
- Sin la clave configurada, los botones no aparecen.

---

## Checklist final (después de la última tarea)

- [ ] `pnpm exec tsc --noEmit` sin errores
- [ ] `pnpm build` sin errores
- [ ] `pnpm tauri dev` arranca y migra una BD antigua sin perder datos
- [ ] `docs/` actualizado (db, ui, plugins si aplica) y README al día
- [ ] Todas las cadenas nuevas existen en es y en
- [ ] Probado en tema claro y oscuro
