# Cifrado de la base de datos — análisis

Fecha: 2026-12. Estado: **no implementado** (veredicto abajo).

## Objetivo

Que `woop.db` no sea legible si alguien copia el archivo (robo de portátil,
backup sin cifrar, etc.).

## Opciones evaluadas

### 1. SQLCipher con `tauri-plugin-sql` — descartada

`tauri-plugin-sql` usa `sqlx` + `libsqlite3-sys` con SQLite **bundled
estándar** (sin cifrado). Para SQLCipher haría falta:

- compilar `libsqlite3-sys` contra SQLCipher (`bundled-sqlcipher-vendored-
  openssl` o similar), lo que obliga a compilar OpenSSL por triplete y
  cambia el comportamiento de TODAS las consultas;
- o sustituir `tauri-plugin-sql` por una conexión propia — reescribir
  `src/db/client.ts`, perder los permisos `sql:*` ya configurados y
  mantener un fork del plugin.

Costo: alto, frágil en Windows/macOS/Linux, y cada `cargo update` puede
romper la compilación. **No es viable sin bifurcar dependencias.**

### 2. Cifrar el archivo completo por nuestra cuenta — descartada

Alternativas tipo "cifrar el .db entero y descifrarlo a un temporal al
arrancar":

- SQLite necesita acceso aleatorio; cifrar el fichero obliga a mantener una
  copia descifrada en disco (defeats the purpose) o a un VFS cifrado
  custom — complejidad de semanas.
- El temporal descifrado queda expuesto mientras la app corre.

### 3. Cifrado a nivel de aplicación por tabla — descartada

Cifrar campos sensibles (notas, contactos) con AES-GCM y clave en el
llavero: protege solo esos campos, rompe búsquedas (`LIKE`) y ordenaciones,
y el esquema completo (empresa, fechas, salarios) sigue en claro. Es
complejidad por beneficio parcial.

### 4. Cifrado del disco del SO — recomendada (ya cubre el caso real)

LUKS/FileVault/BitLocker cifran `woop.db` junto con todo lo demás sin
código. Es la protección realista contra "alguien copió el archivo": si el
disco está cifrado, la copia también lo está.

### 5. Respaldo cifrado (Tarea 7) — ya implementado, alternativa práctica

`backupEncrypt` genera `woop-backup-*.json.enc` con AES-256-GCM + PBKDF2
(210k iteraciones) usando WebCrypto. La contraseña nunca se guarda. Es la
vía soportada para "backups que viajan a la nube": cifrar el respaldo, no
la BD en uso.

## Decisión

**No implementar cifrado de la BD.** El coste (fork de sqlx/sqlcipher,
cambios por triplete, tests en 3 SO) no se justifica para una app
local-first cuyo modelo de amenaza real (disco cifrado + backups cifrados
opcionales) ya está cubierto. Si algún día se migra a una capa de
persistencia propia (p.ej. rediseño Tauri Mobile), reevaluar SQLCipher o
una capa de cifrado en esa migración.

## Recomendaciones al usuario

- Activa el cifrado de disco de tu SO.
- Si guardas respaldos en la nube, usa "Cifrar respaldos manuales" en
  Opciones → Datos (los automáticos no se cifran porque la contraseña no
  puede pedirse sin ti; programa los automáticos hacia una carpeta ya
  cifrada por el sistema de archivos o por tu servicio de sincronización).
