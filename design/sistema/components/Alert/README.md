# Avisos

Mensajes dentro de la página (aviso), notificaciones flotantes del panel (toast) y la cuenta regresiva del apartado.

- **info**: datos útiles del proceso (el apartado de 10 minutos).
- **warning**: algo cambió pero se puede seguir (hora recién tomada).
- **danger**: algo falló o venció, con la salida al lado (apartado vencido, error de conexión).
- **success**: confirmación con el código de reserva.
- **toast**: reservas nuevas en el panel; aparece abajo a la derecha, no se cierra sola mientras el puntero esté encima.
- **cuenta regresiva**: `mm:ss` en `display` con reloj; al llegar a 1 minuto se anuncia con `aria-live`.
- Usa `role="alert"` solo para errores; el resto, `role="status"`.
