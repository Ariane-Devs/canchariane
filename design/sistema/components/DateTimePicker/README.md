# Selector de fecha y hora

Tira de días, segmentos Mañana/Tarde/Noche y lista de horas, cada una con su precio y sus cupos.

- Días: hoy y los siguientes 6; día cerrado se tacha, se deshabilita y su `aria-label` dice "cerrado".
- Segmentos: rol `tablist`; arranca en la franja con la próxima hora libre.
- Cada hora muestra la hora en `display-md`, el meridiano aparte ("p. m."), los cupos y el precio de esa franja.
- Estados de una hora: libre, elegida (fondo `accent-300`), sin cupos (tachada), recién tomada por otra persona (fondo ámbar y texto que lo explica).
- Si el club permite iniciar cada 30 minutos, la lista intercala las medias horas.
- Vacío: si ninguna franja tiene cupos, muestra un aviso con el próximo día disponible.
