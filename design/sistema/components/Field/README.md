# Campo

Etiqueta, campo de texto, ayuda y error, con alto de 44 px y texto de 16 px para que el celular no haga zoom.

- La etiqueta siempre va visible encima del campo, nunca solo como placeholder.
- El borde en reposo usa `line-strong` (3:1 con el fondo); el foco, contorno de 3 px `brand-600`.
- El error se marca con `aria-invalid="true"`, borde `state-cancelada-fg` y un mensaje con icono que dice cómo arreglarlo.
- Celular: `inputmode="tel"`. Código de reserva: mayúsculas y números tabulares.
- La reserva pide solo nombre, celular y correo.
