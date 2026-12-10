<p align="center">
  <img src="src/assets/logo-badge.svg" width="64" alt="woop logo" />
</p>

<h1 align="center">woop</h1>

<p align="center"><strong>Job &amp; Freelance Tracker</strong></p>

<p align="center">
  App de escritorio para dar seguimiento a <strong>oportunidades laborales y freelance</strong>.<br />
  Registra ofertas, controla su estado, anota eventos y visualiza tu actividad — todo local, sin nube ni cuentas.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Tauri%202-React%2019%20%C2%B7%20TypeScript%20%C2%B7%20Tailwind%20v4-orange" alt="stack" />
</p>

<p align="center">
  <img src="src/assets/woopmokup.png" alt="Vista de woop" width="100%" />
</p>

## Idiomas soportados

| Idioma | Vista | Idioma | Vista |
|---|---|---|---|
| Español | <img src="src/assets/woopmokup.png" alt="woop en español" width="100%" /> | Inglés | <img src="src/assets/woopmokupENG.png" alt="woop in English" width="100%" /> |
| Alemán | <img src="src/assets/woopmokDEU.png" alt="woop auf Deutsch" width="100%" /> | Francés | <img src="src/assets/woopmokupFR.png" alt="woop en français" width="100%" /> |
| Italiano | <img src="src/assets/woopmokITAL.png" alt="woop in italiano" width="100%" /> | Neerlandés | <img src="src/assets/woopmokNED.png" alt="woop in het Nederlands" width="100%" /> |
| Polaco | <img src="src/assets/woopmokPOL.png" alt="woop po polsku" width="100%" /> | Portugués (Brasil) | <img src="src/assets/woopmokBRA.png" alt="woop em português" width="100%" /> |
| Turco | <img src="src/assets/woopmokTK.png" alt="woop Türkçe" width="100%" /> | Árabe | <img src="src/assets/woopmokARB.png" alt="woop بالعربية" width="100%" /> |
| Griego | <img src="src/assets/woopmokGRIEG.png" alt="woop στα ελληνικά" width="100%" /> | Coreano | <img src="src/assets/woopmokupKO.png" alt="woop 한국어" width="100%" /> |
| Japonés | <img src="src/assets/woopmokJP.png" alt="woop 日本語" width="100%" /> | Checo | <img src="src/assets/woopmokVS.png" alt="woop v češtině" width="100%" /> |

## Qué puedes hacer

- **Ofertas**: crea y edita ofertas de trabajo/freelance con empresa, enlace, ubicación, salario por periodo, beneficios y requisitos.
- **Estados**: pipeline de 8 etapas (guardada → postulada → entrevista → prueba técnica → oferta → contratada/rechazada/retirada), con selector visual y fecha de último cambio.
- **Kanban**: vista de tablero con drag & drop y soporte de teclado (`Ctrl+B`).
- **Eventos**: entrevistas y recordatorios con avisos configurables.
- **Paneles**: gráfica de actividad, calendario y ofertas recientes en un dashboard fijo.
- **Búsqueda global** con `Ctrl+K`.

## Personalización

- **Temas**: claro/oscuro/sistema, color de acento y 8 temas completos por plugin (desde minimal porcelain hasta neon cyberpunk, algunos con CSS extra).
- **Idiomas**: español e inglés integrados + 12 packs instalables (alemán, francés, portugués, italiano, neerlandés, polaco, turco, checo, árabe, griego, coreano, japonés).
- **Snippets, plantillas y fuentes** personalizables por plugin.

## Plugins

Sistema de extensiones por archivos JSON — **sin ejecución de código**, seguro por diseño. 5 tipos: `lang`, `theme`, `font`, `snippets`, `template`.

23 plugins de ejemplo en [`examples/plugins/`](examples/plugins/) — instálalos desde **Tienda** o desde **Opciones → Plugins → Instalar plugins…** (multi-selección).

Docs completas: [DOCUMENTATION.md](DOCUMENTATION.md) · [docs/plugins.md](docs/plugins.md)

## Stack

Tauri 2 · React 19 · TypeScript · Tailwind CSS v4 · Zustand · SQLite (`tauri-plugin-sql`)

## Desarrollo

```bash
pnpm install
pnpm tauri dev          # modo desarrollo
pnpm exec tsc --noEmit  # typecheck
pnpm build              # build frontend
```

## Datos

Todo en SQLite local (`~/.config/dev.gxstavo.woop/woop.db` en Linux); los plugins viven en `~/.local/share/dev.gxstavo.woop/plugins/`. Exporta/importa backups JSON desde Opciones → Datos.

> **Red**: la única conexión automática es la comprobación de actualizaciones al iniciar (desactivable en Opciones → General). Todo lo demás es local; la única otra red es el autocompletado de enlaces que tú solicitas manualmente.

## Licencia

[GPL-3.0-only](LICENSE) © 2026 Gxstavo-dev
