# woop

App de escritorio para dar seguimiento a **oportunidades laborales y freelance**. Registra ofertas, controla su estado, anota eventos y visualiza tu actividad — todo local, sin nube ni cuentas.

![stack](https://img.shields.io/badge/Tauri%202-React%2019%20%C2%B7%20TypeScript%20%C2%B7%20Tailwind%20v4-orange)

## Qué puedes hacer

- **Ofertas**: crea y edita ofertas de trabajo/freelance con empresa, enlace, ubicación, salario por periodo, beneficios y requisitos.
- **Estados**: pendiente → contratada / rechazada, con selector visual.
- **Eventos**: entrevistas y recordatorios con avisos configurables.
- **Paneles**: gráfica de actividad, calendario, recientes — reordenables, ocultables y con variantes (línea/barras/heatmap, agenda, tabla/dots).
- **Búsqueda global** con `Ctrl+K`.

## Personalización

- **Temas**: claro/oscuro/sistema, color de acento y 8 temas completos por plugin (desde minimal porcelain hasta neon cyberpunk).
- **Idiomas**: español e inglés integrados + 11 packs instalables (alemán, francés, portugués, italiano, neerlandés, polaco, turco, checo, árabe, griego, coreano).
- **Modo dev**: editor integrado (CSS en vivo, layout JSON, widgets) activado por plugin.
- **CSS, fuentes, snippets, plantillas y atajos** personalizables por plugin.
- **Shells**: interfaces alternativas completas que reemplazan la app (tipo "app dentro de la app").

## Plugins

Sistema de extensiones por archivos JSON — **sin ejecución de código**, seguro por diseño. 10 tipos: `lang`, `theme`, `css`, `font`, `snippets`, `template`, `shortcut`, `widget`, `shell`, `dev`.

23 plugins de ejemplo en [`examples/plugins/`](examples/plugins/) — instálalos desde **Opciones → Plugins → Instalar plugins…** (multi-selección).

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

Todo en SQLite local (`~/.local/share/com.ale.woop/`). Exporta/importa backups JSON desde Opciones → Datos.

## Licencia

[MIT](LICENSE) © 2026 Gxstavo-dev
