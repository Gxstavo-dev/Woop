# Respaldo automático y calendario externo

Todo es **opt-in y local**: woop no usa cuentas ni nube propia. Solo escribe
archivos en una carpeta que el usuario elige — si esa carpeta está dentro de
Dropbox, iCloud, Syncthing, Google Drive de escritorio, etc., la sincronización
la hace esa app, no woop.

## Configuración (Opciones → Datos → Respaldo automático)

- **Carpeta de respaldo**: elige cualquier carpeta local.
- **Frecuencia**: desactivado (por defecto), al cerrar la app, diario o semanal.
- **Conservar**: cuántos `woop-backup-*.json` recientes mantener (rotación,
  default 10). Los nombres ordenan por fecha: `woop-backup-AAAA-MM-DD-HHmm.json`.
- **Cifrar respaldos manuales**: si está activo, "Respaldar ahora" pide una
  contraseña y genera `*.json.enc` (AES-256-GCM, clave derivada con PBKDF2-SHA256,
  210k iteraciones, todo en WebCrypto). **La contraseña nunca se guarda** — por
  eso los respaldos automáticos siempre van sin cifrar.
- **Último respaldo**: se muestra la fecha del último respaldo automático
  exitoso; si falla, el error queda visible en la misma sección.

## Restaurar desde respaldo

"Restaurar desde respaldo" abre un selector de archivo, muestra una vista
previa del contenido (ofertas, eventos, contactos, cobros) y pide
confirmación explícita antes de importar. Los `.enc` piden la contraseña.

Formato: el mismo JSON del export manual (`version: 2`), o el envelope
`{woop_backup:1, enc:"AES-GCM", …}` para cifrados.

## Calendario externo (`woop-eventos.ics`)

Cuando hay carpeta de respaldo configurada, woop mantiene
`woop-eventos.ics` actualizado en ella (al arrancar, tras cada respaldo y en el
tick del scheduler). Incluye eventos simples y series recurrentes (RRULE/EXDATE)
con alarma según `reminderMinutes`.

Para suscribirte:

1. Elige una carpeta que se sincronice (Dropbox, Google Drive, Syncthing, etc.).
2. Configúrala como carpeta de respaldo en woop.
3. Espera a que `woop-eventos.ics` aparezca (o usa "Respaldar ahora").
4. En tu calendario:
   - **Google Calendar**: Ajustes → Añadir calendario → "Desde URL" no sirve
     para archivos locales; usa la app de escritorio de Google Drive o sube el
     .ics manualmente (solo lectura, no se actualiza solo).
   - **Apple Calendar / Outlook / Thunderbird**: "Suscribirse" → "Desde archivo"
     apuntando a la ruta sincronizada. Muchas apps recargan el .ics al cambiar
     el archivo o al reiniciar.
   - **CalDAV / Nextcloud**: copia el archivo a una carpeta publicada por WebDAV
     y suscríbete por URL.

Ojo: la suscripción por archivo depende de que tu app de calendario recargue el
.ics cuando cambie — no es una suscripción push. Para calendarios que solo
aceptan URL, publica la carpeta sincronizada por WebDAV.

## Implementación

- `src/lib/backup.ts` — nombre/rotación/`shouldRunBackup` (puro, testeado en
  `backup.test.ts`), cifrado WebCrypto, `runBackup`, `syncExternalCalendar`,
  lectura de respaldo para restaurar.
- Comandos Rust `backup_write_file`, `backup_list_files`, `backup_delete_file`,
  `backup_read_file` — escriben en carpetas arbitrarias sin depender del scope
  del plugin fs (igual que `store_attachment`).
- Scheduler en `src/lib/desktop.ts` (tick de 60 s para daily/weekly, evento
  `onCloseRequested` para "al cerrar", sync del .ics al arrancar).
