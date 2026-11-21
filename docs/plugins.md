# Plugins

Sistema de extensiones por archivos JSON. **No ejecutan código** — solo datos, así que son seguros por diseño.

## Ubicación

```
<appData>/plugins/<nombre-plugin>/
```

En Linux: `~/.config/com.ale.woop/plugins/`. Se escanea al iniciar la app (`usePlugins().load()` en `App.tsx`). Plugins inválidos o ilegibles se omiten silenciosamente.

Ejemplos listos para copiar: `examples/plugins/` en el repo.

```bash
mkdir -p ~/.config/com.ale.woop/plugins
cp -r examples/plugins/* ~/.config/com.ale.woop/plugins/
```

## Manifest

Todo plugin necesita `manifest.json`:

```json
{
  "id": "mi-plugin",
  "name": "Nombre visible",
  "version": "1.0.0",
  "type": "lang",
  "locale": "fr",
  "file": "strings.json"
}
```

| Campo | Requerido | Uso |
|---|---|---|
| `id` | sí* | identificador único (*default: nombre de carpeta) |
| `name` | sí* | nombre visible en Ajustes (*default: id) |
| `version` | no | informativo |
| `type` | sí | `"lang"` o `"theme"` |
| `file` | sí | archivo de datos JSON dentro de la carpeta |
| `locale` | solo `lang` | locale BCP-47 (ej. `fr`, `fr-FR`, `pt-BR`) |

## Tipo `lang` — paquete de idioma

`file` apunta a un JSON plano con claves de traducción:

```json
{
  "nav.search": "Rechercher",
  "nav.settings": "Réglages",
  "status.pending": "En attente"
}
```

- Las claves son las mismas de `src/i18n/translations.ts` (`seccion.clave`) — la lista completa está en [i18n-keys.md](i18n-keys.md).
- **Parcial permitido**: las claves ausentes caen al idioma base (es/en) — un pack al 30% ya funciona.
- Resolución de locale: match exacto (`fr-FR`) → prefijo (`fr`) → base.
- El idioma aparece automáticamente en **Opciones → General → Idioma** con el `name` del manifest.
- La app guarda la elección en `settings.locale` como cualquier idioma.

## Tipo `theme` — tema de color

`file` apunta a un JSON con overrides de las variables CSS `--c-*`:

```json
{
  "vars": {
    "--c-blue-600": "#0284c7",
    "--c-app": "#f6fafd"
  },
  "dark": {
    "--c-blue-600": "#38bdf8",
    "--c-app": "#020b14"
  }
}
```

- `vars` se inyecta en `:root` **y** en `.dark`; `dark` añade overrides solo en modo oscuro.
- Se inyecta como `<style id="woop-plugin-theme">` en `<head>`.
- Se elige en **Opciones → Apariencia → Tema de color** (persiste en `settings.colorTheme`).
- Pueden sobrescribirse cualquier variable `--c-*` (colores de paleta, `--c-app`…), no solo azules.
- Prioridad: **acento personalizado** (inline style) > **tema de plugin** > **tema base**.

## Ejemplos incluidos

| Plugin | Tipo | Qué hace |
|---|---|---|
| `examples/plugins/woop-lang-fr` | lang | Francés parcial (~40 claves visibles) |
| `examples/plugins/woop-theme-ocean` | theme | Acentos azul océano + fondo azulado, con variante dark |

## Gestión desde la app

**Opciones → Plugins** lista todos los plugins detectados con su tipo, versión y carpeta. Desde ahí se puede:

- **Instalar plugin…** — abre un selector de carpetas, valida el `manifest.json` y copia el plugin al directorio de datos (sin que el usuario tenga que buscar rutas). La carpeta elegida debe contener un plugin válido.
- **Abrir carpeta** — abre el directorio de plugins en el explorador de archivos (para instalación manual).
- **Activar/desactivar** cada plugin (persiste en `settings.disabledPlugins` como CSV de ids). Un plugin deshabilitado no aporta traducciones ni aparece en los selects de idioma/tema.
- **Eliminar** un plugin (borra su carpeta de forma permanente, con confirmación). Si era el idioma o tema activo, el ajuste se restablece.

Los plugins se cargan al iniciar la app; instalar/activar/desactivar/eliminar surte efecto al instante porque el store se recarga y los consumidores filtran por `disabledPlugins`.
