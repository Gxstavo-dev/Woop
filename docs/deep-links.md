# Deep links `woop://`

woop registra el esquema `woop://` (vía `tauri-plugin-deep-link`) para permitir
que herramientas externas — por ejemplo una futura extensión de navegador —
creen ofertas precargadas.

## Formato

```
woop://new?url=<URL>&title=<texto>&company=<texto>&location=<texto>
```

| Parámetro | Efecto |
|---|---|
| `url` | Se valida como http/https y rellena el campo Link. |
| `title` | Título del puesto; se usa como `company_name` si no hay `company`. |
| `company` | Nombre de la empresa → `company_name`. |
| `location` | Ubicación → campo Ubicación. |

Todos los parámetros son **entrada no confiable**: se limpian (caracteres de
control, longitud máx. 300) y `url` se rechaza si no es http/https válido
(`src/lib/deepLinks.ts`).

Al llegar un deep link se abre el drawer "Nueva oferta" con los campos
precargados; el usuario revisa y guarda manualmente.

## Bookmarklet de ejemplo

Opciones → Datos incluye un bookmarklet copiable que envía la página actual:

```js
javascript:(()=>{var u=encodeURIComponent(location.href),t=encodeURIComponent(document.title);window.open('woop://new?url='+u+'&title='+t)})()
```

## Nota de plataforma

En Linux el registro del esquema `woop://` lo hace el `.desktop` del paquete
(instalación); en `tauri dev` puede que el SO no lo tenga registrado aún — se
puede probar llamando a `parseDeepLink()` directamente en tests.
