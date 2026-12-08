# Actualizaciones automáticas

woop usa `tauri-plugin-updater`. Al iniciar, si `autoUpdate` está activo
(Opciones → General → Actualizaciones automáticas, **activado por defecto**),
la app consulta el endpoint configurado en `tauri.conf.json`:

```
https://github.com/ale/woop/releases/latest/download/latest.json
```

Si hay una versión nueva, aparece un diálogo con las notas de la versión y el
botón **Instalar y reiniciar**. La descarga solo ocurre cuando el usuario
acepta.

> **Nota de privacidad**: esta es la **única conexión de red automática** de
> woop. Todo lo demás (respaldo, .ics, base de datos) es 100 % local. El
> resto de conexiones de red son manuales: autocompletar un enlace y el
> respaldo cifrado nunca salen de tu equipo salvo el fetch explícito de una
> URL que tú pegues.

## Claves de firma

Los artefactos se firman con minisign. **La clave pública** está en
`tauri.conf.json` (`plugins.updater.pubkey`); **la privada NUNCA se commitea**.

Generar el par (una sola vez, en la máquina del mantenedor):

```bash
pnpm tauri signer generate -w ~/.tauri/woop.key -p ""
# imprime también la clave pública → pegar en tauri.conf.json
```

Variables para firmar en CI/local:

- `TAURI_SIGNING_PRIVATE_KEY` — contenido de `woop.key`
- `TAURI_SIGNING_PRIVATE_KEY_PATH` — ruta al archivo
- `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` — si la clave tiene contraseña

Respaldar `~/.tauri/woop.key` en un gestor de contraseñas: si se pierde, no se
podrán publicar más actualizaciones firmadas.

## Publicar una versión

1. Subir la versión en `package.json`, `src-tauri/Cargo.toml` y
   `src-tauri/tauri.conf.json` (`version`).
2. Build de release con artefactos de updater:

   ```bash
   TAURI_SIGNING_PRIVATE_KEY_PATH=~/.tauri/woop.key \
     pnpm tauri build
   ```

   Genera `*.AppImage.tar.gz.sig` / `*.msi.zip.sig` / etc. en
   `src-tauri/target/release/bundle/`.

3. Crear el GitHub Release con los binarios + `.sig`.
4. Generar `latest.json` (ejemplo para Linux):

   ```json
   {
     "version": "0.2.0",
     "notes": "Notas de la versión",
     "pub_date": "2026-12-08T00:00:00Z",
     "platforms": {
       "linux-x86_64": {
         "signature": "<contenido del .sig>",
         "url": "https://github.com/ale/woop/releases/download/v0.2.0/woop_0.2.0_amd64.AppImage.tar.gz"
       }
     }
   }
   ```

   `tauri build` puede generarlo con `--config` o manualmente; para
   Windows/macOS añade las claves `windows-x86_64` y `darwin-aarch64` /
   `darwin-x86_64` con sus URLs y firmas.

5. Subir `latest.json` al release (asset llamado exactamente `latest.json`)
   para que la URL `releases/latest/download/latest.json` lo sirva.

Si el endpoint no responde o no hay artefactos firmados, la comprobación falla
en silencio — la app funciona igual sin red.
