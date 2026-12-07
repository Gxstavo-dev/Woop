# Roadmap

## Implementado

- Pipeline de estados (8) + vista Kanban
- Historial, contactos, adjuntos, etiquetas, favoritos
- Notificaciones nativas, seguimiento automático, eventos recurrentes, .ics,
  bandeja del sistema, captura rápida, deep links `woop://`
- Autocompletado de enlaces (fetch + extractores), import/export CSV
- Estadísticas (embudo, tasas, fuentes, sueldos) + comparador de ofertas
- Meta semanal con racha y aviso del viernes
- Campos freelance (tarifa, horas, vencimiento, estado de pago) + cobros
  parciales + vista Cobros
- Respaldo automático a carpeta (rotación, cifrado manual opcional) y
  `woop-eventos.ics` para calendarios externos

## Fuera de alcance (documentado, no implementado)

- **Versión móvil con Tauri Mobile y sincronización entre dispositivos**:
  requeriría rehacer la capa de persistencia (hoy SQLite local de escritorio),
  un sistema de sync propio (servidor o P2P) y revisar los plugins nativos
  (notificaciones, bandeja, deep links). El principio del proyecto es
  "local-first sin cuentas ni nube propia"; una app móvil sincronizada
  contradice ese principio salvo que el usuario monte su propio servidor.
