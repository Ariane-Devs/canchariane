# Navegación

Reemplaza las siete pestañas horizontales del panel: barra lateral de iconos con texto en escritorio y barra inferior de cuatro opciones en celular.

- Escritorio (`rail-w` 96 px, fondo `brand-600`): Agenda, Canchas (con tarifas y plano), Horarios, Anuncios, Personal, Estadísticas, Ubicación; Compartir portal al fondo. La recepcionista solo ve Agenda.
- Celular: Agenda, Nueva (reserva), Avisos y Más; "Más" abre una hoja con el resto de secciones del administrador.
- La opción activa lleva `aria-current="page"` y fondo `accent-300` (escritorio) o color `brand-600` y trazo grueso (celular).
- Pasos de la reserva: barra de segmentos más el texto "paso N de M"; los pasos hechos se resumen arriba con "Cambiar".
