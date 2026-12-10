# Release y firma

Plataforma objetivo del primer release: **Linux**.

## Workflow

`.github/workflows/release.yml` se dispara al subir un tag `v*` (o manualmente).
Construye en un runner Linux con `tauri-action`, genera los artefactos de
updater y crea un **draft release** en GitHub con `latest.json`.

## Secrets necesarios en GitHub

### Updater (obligatorio)

- `TAURI_SIGNING_PRIVATE_KEY` — contenido de la clave privada minisign.
- `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` — contraseña de la clave, si tiene.

La clave pública ya está en `src-tauri/tauri.conf.json`. Si se pierde la privada
no se podrán publicar más actualizaciones firmadas.

## Publicar una versión

1. Subir la versión en `package.json`, `src-tauri/Cargo.toml` y
   `src-tauri/tauri.conf.json`.
2. Ejecutar los checks locales:

   ```bash
   pnpm check
   cd src-tauri && cargo check
   ```

3. Commit y tag:

   ```bash
   git add -A
   git commit -m "chore: release vX.Y.Z"
   git tag vX.Y.Z
   git push origin main --tags
   ```

4. Revisar el draft release, probar AppImage/deb/rpm en Linux y publicarlo.
   El asset `latest.json` debe quedar adjunto para que el updater lo
   encuentre en `releases/latest/download/latest.json`.

## Identidad de la app

El bundle identifier es `dev.gxstavo.woop`. En Linux los datos quedan en:

- Base de datos: `~/.config/dev.gxstavo.woop/woop.db`
- Plugins y adjuntos: `~/.local/share/dev.gxstavo.woop/`
