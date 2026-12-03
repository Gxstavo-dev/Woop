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
| `type` | sí | `"lang"`, `"theme"`, `"css"`, `"snippets"`, `"shortcut"`, `"font"`, `"template"`, `"widget"`, `"dev"` o `"shell"` |
| `file` | sí* | archivo de datos dentro de la carpeta (*no aplica a `dev`) |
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
- `css` (opcional) es un string con **CSS extra** del tema (radios, sombras, gradientes, detalles) que se inyecta junto con las variables — convierte al theme en un paquete de diseño completo, no solo colores. Ejemplos: `woop-theme-neon`, `woop-theme-solar`, `woop-theme-brutal`.
- Se inyecta como `<style id="woop-plugin-theme">` en `<head>`.
- Se elige en **Opciones → Apariencia → Tema de color** (persiste en `settings.colorTheme`).
- Pueden sobrescribirse cualquier variable `--c-*` (colores de paleta, `--c-app`…), no solo azules.
- Prioridad: **acento personalizado** (inline style) > **tema de plugin** > **tema base**.

## Tipo `css` — CSS personalizado

`file` apunta a un archivo con **CSS libre**:

```css
.rounded-xl { border-radius: 20px; }
button { transition: all 0.15s ease; }
```

- Se concatena el CSS de todos los plugins `css` habilitados y se inyecta en `<style id="woop-plugin-css">`.
- Se coloca **al final del `<head>`**, después del tema de plugin → gana empates de especificidad. Es la vía para personalizar lo que las variables no cubren (bordes, animaciones, sombras, layout).
- Sigue siendo solo CSS: no puede ejecutar JS ni acceder a datos.
- Útil junto a `theme`: el theme cambia colores por variables, el css ajusta detalles finos.

## Tipo `snippets` — plantillas de texto

`file` apunta a un JSON con sugerencias para el formulario de nueva oferta:

```json
{
  "requirements": ["3+ años con React", "Inglés intermedio"],
  "benefits": ["Home office", "Horario flexible"]
}
```

- `requirements` y `benefits` son arreglos de strings (ambos opcionales).
- Las sugerencias aparecen como **autocompletado** (datalist) en los campos de beneficios y requisitos de CreateOfferDrawer, filtradas por lo que el usuario escribe y sin repetir las ya agregadas.
- Varios plugins snippets se **fusionan** (deduplicados por texto, case-insensitive).
- Caso de uso: packs por industria/rol (tech, diseño, datos) o por empresa.

## Tipo `shortcut` — atajos de teclado

`file` apunta a un JSON que **remapea los atajos globales**:

```json
{
  "search": "mod+k",
  "create": "mod+n",
  "settings": "mod+,"
}
```

- Acciones válidas: `search`, `create`, `settings` (los drawers globales).
- Formato del combo: `mod+alt+shift+<tecla>`, separadores `+`, en cualquier orden y capitalización (`"Mod+Shift+K"` vale).
  - `mod` = Ctrl (Win/Linux) o Cmd (macOS); también acepta `ctrl`, `cmd`, `meta`, `control`.
  - `alt`/`option`, `shift`.
  - Teclas: letras, dígitos, `,` `.` `enter`(`return`) `escape`(`esc`) `space` `tab` `backspace` `delete`(`del`) `insert`(`ins`) `pageup`(`pgup`) `pagedown`(`pgdn`) `home` `end` `arrowup/down/left/right`, `f1`–`f12`.
- `""` (o combo inválido) **desactiva** el atajo de esa acción.
- Los plugins se fusionan en orden; el último que defina una acción gana.
- El match es **exacto** en modificadores: `mod+k` no dispara con `mod+shift+k`.
- Caso de uso: packs de atajos por layout de teclado (Dvorak, Colemak) o preferencias personales.

## Tipo `font` — tipografía

`file` apunta a un JSON con familias del **sistema** (no empaqueta fuentes):

```json
{ "sans": "Inter", "mono": "JetBrains Mono" }
```

- `sans` → `font-family` del `body` (se propaga a toda la UI); `mono` → variable `--font-mono` de Tailwind.
- Se agregan fallbacks automáticos (`system-ui`, `sans-serif` / `ui-monospace`, `monospace`), así que si la fuente no está instalada cae al sistema sin romperse.
- Se **aplican automáticamente** al habilitar el plugin (no hay selector en Ajustes). Si hay varios plugins font, gana el último por propiedad.
- Para fuentes que no están en el sistema, combina con un plugin `css` que declare `@font-face`.

## Tipo `template` — plantillas de oferta

`file` apunta a un JSON con plantillas que **rellenan el formulario** de Nueva oferta:

```json
{
  "templates": [
    {
      "name": "Frontend React",
      "type": "job",
      "location": "Remoto",
      "salary_period": "monthly",
      "salary_amount": "25000",
      "benefits": ["Home office"],
      "requirements": ["3+ años con React"]
    }
  ]
}
```

- `name` es obligatorio; el resto son opcionales: `type` (`job`/`freelance`), `company_name`, `source_url`, `location`, `salary_amount` (string/number), `salary_period`, `benefits[]`, `requirements[]`.
- En **Nueva oferta** aparece un selector "Plantilla…" junto al tipo; al elegir una se rellenan los campos (los que la plantilla no define conservan su valor).
- Los plugins se fusionan; nombres duplicados (case-insensitive) se descartan.
- Caso de uso: packs por rol/industria o plantillas personales reutilizables.

## Tipo `widget` — paneles con código

`file` apunta a un `widget.html` completo que corre en un **iframe `sandbox="allow-scripts"`** — sin `allow-same-origin`, así que el widget **no puede** tocar el DOM, el storage ni los datos de la app. Toda la comunicación es por `postMessage`:

- **Host → widget**: `{ type: "woop:data", pluginId, data: { opportunities, events, counts }, theme: { dark } }` — se envía al montar y cada vez que cambian los datos.
- **Widget → host**: `{ type: "woop:ready" }` o `{ type: "woop:refresh" }` (pide los datos de nuevo), `{ type: "woop:open-opportunity", id }` (abre el detalle de una oferta).

```html
<script>
window.addEventListener("message", (e) => {
  if (e.data?.type === "woop:data") {
    const { opportunities } = e.data.data;
    // renderiza tu UI (el tema oscuro viene en e.data.theme.dark)
  }
});
parent.postMessage({ type: "woop:ready" }, "*");
</script>
```

- Cada widget habilitado aparece en el layout como panel `"widget:<id>"` — se puede reordenar/ocultar en el editor dev (pestaña Layout) o editando `settings.layoutConfig`.
- La pestaña **Widgets** del editor dev lista los widgets instalados con su toggle.
- Caso de uso: paneles de estadísticas, notas, pomodoro, clima… cualquier HTML/JS autocontenido.

## Tipo `shell` — interfaz completa

Igual que `widget` (`widget.html` en iframe `sandbox="allow-scripts"`), pero cuando `settings.activeShell` apunta a su id, el shell **reemplaza toda el área de contenido** — es una app dentro de la app. Se selecciona en **Opciones → General → Interfaz**.

Además de la API de datos de `widget`, los shells (y widgets) pueden **ejecutar acciones**:

```js
// iframe → host
parent.postMessage({
  type: "woop:action",
  requestId: "r1",
  action: "opportunity.update",
  payload: { id: "...", status: "hired" }
}, "*");

// host → iframe (respuesta)
// { type:"woop:response", requestId:"r1", ok:true, data:null }
```

Acciones: `opportunity.get/create/update/delete/search`, `event.create/update/delete`, `settings.get/set`. El host reenvía `woop:data` automáticamente tras cada mutación.

## Tipo `dev` — modo dev

No tiene `file` ni datos: **solo habilita el modo dev**. Con un plugin `dev` instalado y activo aparece el icono `</>` en el nav, que abre el editor (pestañas CSS/Layout/Widgets). Desactivar o eliminar el plugin oculta el icono.

```json
{ "id": "woop-dev-mode", "name": "Modo dev", "version": "1.0.0", "type": "dev" }
```

## Ejemplos incluidos

| Plugin | Tipo | Qué hace |
|---|---|---|
| `examples/plugins/woop-lang-de` | lang | Alemán completo (199 claves) |
| `examples/plugins/woop-lang-fr` | lang | Francés completo (199 claves) |
| `examples/plugins/woop-lang-pt-br` | lang | Portugués de Brasil completo (199 claves) |
| `examples/plugins/woop-lang-it` | lang | Italiano completo (199 claves) |
| `examples/plugins/woop-lang-nl` | lang | Neerlandés completo (199 claves) |
| `examples/plugins/woop-lang-pl` | lang | Polaco completo (199 claves) |
| `examples/plugins/woop-lang-tr` | lang | Turco completo (199 claves) |
| `examples/plugins/woop-lang-cs` | lang | Checo completo (199 claves) |
| `examples/plugins/woop-lang-ar` | lang | Árabe completo (199 claves) |
| `examples/plugins/woop-lang-el` | lang | Griego completo (199 claves) |
| `examples/plugins/woop-lang-ko` | lang | Coreano completo (199 claves) |
| `examples/plugins/woop-theme-ocean` | theme | Acentos azul océano + fondo azulado, con variante dark |
| `examples/plugins/woop-theme-sunset` | theme | Paleta cálida completa (crema/café + terracota) |
| `examples/plugins/woop-theme-midnight` | theme | Premium índigo/night — dark-first |
| `examples/plugins/woop-theme-porcelain` | theme | Minimal cálido + acento teal |
| `examples/plugins/woop-theme-forest` | theme | Verde esmeralda, neutros verde-grisáceos |
| `examples/plugins/woop-theme-neon` | theme | Neon Nights — cyberpunk violeta/cian, glow, gradientes, CSS extra |
| `examples/plugins/woop-theme-solar` | theme | Solar Dusk — lujo cálido ámbar, títulos serif, CSS extra |
| `examples/plugins/woop-theme-brutal` | theme | Brutal — alto contraste, esquinas 0, bordes gruesos, CSS extra |
| `examples/plugins/woop-snippets-tech` | snippets | Requisitos y beneficios tech en español |
| `examples/plugins/woop-templates-dev` | template | 3 plantillas de oferta dev |
| `examples/plugins/woop-templates-premium` | template | 3 plantillas premium (fintech/SaaS/AI) |

## Gestión desde la app

**Opciones → Plugins** lista todos los plugins detectados con su tipo, versión y carpeta. Desde ahí se puede:

- **Instalar plugin…** — abre un selector de carpetas, valida el `manifest.json` y copia el plugin al directorio de datos (sin que el usuario tenga que buscar rutas). La carpeta elegida debe contener un plugin válido.
- **Abrir carpeta** — abre el directorio de plugins en el explorador de archivos (para instalación manual).
- **Activar/desactivar** cada plugin (persiste en `settings.disabledPlugins` como CSV de ids). Un plugin deshabilitado no aporta traducciones ni aparece en los selects de idioma/tema.
- **Eliminar** un plugin (borra su carpeta de forma permanente, con confirmación). Si era el idioma o tema activo, el ajuste se restablece.

Los plugins se cargan al iniciar la app; instalar/activar/desactivar/eliminar surte efecto al instante porque el store se recarga y los consumidores filtran por `disabledPlugins`.
