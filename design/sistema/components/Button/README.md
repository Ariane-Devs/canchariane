# Botón

Botón de acción en cinco variantes y dos tamaños, con alto mínimo de 44 px.

- **primary** (celeste `accent-300`, texto `ink`): la acción principal de la pantalla. Una sola por vista: "Apartar cancha", "Nueva reserva", "Confirmar reserva".
- **brand** (azul `brand-600`, texto blanco): acciones afirmativas secundarias del panel, como "Marcar pagada".
- **secondary**: acciones neutras ("Editar", "Compartir").
- **ghost**: acciones dentro de una línea ("Cambiar").
- **danger**: cancelar o eliminar; siempre abre una ventana de confirmación.
- **lg** (54 px): solo en la barra fija inferior de la reserva.
- **icon**: botones solo con icono; deben llevar `aria-label`.

Deshabilitado usa `surface-sunken` y dice por qué en el texto ("Sin cupos"), no solo en el color. Foco: contorno de 3 px `brand-600`.

Angular: `<button class="k-btn k-btn--primary">`. Con Tailwind, las clases viven en `@layer components`.
