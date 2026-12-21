# Bloque de reserva

Una reserva dentro de la agenda de día: cliente, hora, valor, estado de la reserva y estado del pago.

- Alto = duración × `hour-h` (80 px por hora) menos 6 px de aire.
- Línea 1: nombre del cliente (`body-strong`) e icono de origen (web, mostrador o admin) con `aria-label`.
- Línea 2: hora y valor en `caption`, números tabulares.
- Línea 3: etiqueta de estado y, si aplica, etiqueta de pago.
- Variantes: confirmada (tinte azul), apartada (borde punteado violeta y tiempo restante), completada y no asistió (gris), cancelada (tachada, borde punteado), bloqueo por mantenimiento o torneo (rayado) y espacio libre (celeste punteado: tocar para crear).
- Tocar un bloque abre el detalle de la reserva.
