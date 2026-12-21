# Mapa de pantallas

Cada fila: tablero → qué es → componente Angular sugerido. Las rutas son sugeridas; ajústalas a las que ya existen en el proyecto.

## Marca
| Tablero | Contenido |
|---|---|
| C-Marca | Dirección elegida: colores, tipografía, tono |
| D-Logo | Logo completo, símbolo, ícono de app, reglas de uso (SVG en `sistema/assets/Logos`) |
| C-Reserva, C-Agenda | Prueba de la dirección en reserva (celular) y agenda (escritorio) |

## Portal del jugador (celular J01–J08, escritorio J10–J13)
| Tablero | Pantalla | Componente sugerido |
|---|---|---|
| J01 / J10 | Directorio de clubes | `directorio` + `club-card` |
| J02 | Paso 1: día | `reserva-dia` |
| J03 | Paso 2: deporte y duración | `reserva-deporte` |
| J04 | Paso 3: hora | `reserva-hora` |
| J05 | Paso 4: cancha en el plano (se omite si el club asigna automático) | `reserva-cancha` |
| J06 | Paso 5: tus datos, cuenta regresiva de 10 min | `reserva-datos` |
| J07 / J12 | Confirmación | `reserva-confirmacion` |
| J08 / J13 | Consultar reserva | `reserva-consulta` |
| J11 | Reserva completa en escritorio (pasos en una sola vista) | `reserva-escritorio` |
| J09 | Estados: cargando, vacío, error, día cerrado, sin horarios, horario ocupado, apartado vencido | usar en todas las vistas |

## Panel del club (P01–P09, cada una en celular y escritorio)
| Tablero | Pantalla |
|---|---|
| P01 | Agenda del día |
| P02 | Detalle de reserva |
| P03 | Nueva reserva (mostrador) |
| P04 | Canchas y tarifas |
| P05 | Editor del plano |
| P06 | Horarios y duraciones |
| P07 | Personal |
| P08 | Estadísticas |
| P09 | Ubicación |

Navegación: escritorio con riel lateral de 8 secciones; celular con barra inferior Agenda / Nueva / Avisos / Más (reemplaza las 7 pestañas horizontales).

## Accesos y superadmin (S01–S06, celular y escritorio)
| Tablero | Pantalla |
|---|---|
| S01 | Ingreso del club |
| S02 | Ingreso de superadmin |
| S03 | Consola: lista de clubes |
| S04 | Crear club |
| S05 | Miembros del club |
| S06 | Suspender y eliminar club |

## Orden sugerido de implementación
1. `kancha-theme.css` en `styles.css` + fuentes + componentes base (`k-btn`, `k-field`, `k-tag`, `k-modal`, `k-alert`, navegación).
2. Portal del jugador (J01 → J08, luego escritorio y estados J09).
3. Agenda del club (P01–P03), por ser el uso diario de recepción.
4. Resto del panel (P04–P09).
5. Accesos y superadmin (S01–S06).

## Cosas marcadas como supuestos del diseño (confirmar antes de construir)
- Recuperar contraseña: el diseño dice "pídele al administrador que te envíe una nueva invitación".
- Campo "motivo de suspensión" (S06) es nuevo; quitarlo si el backend no lo guarda.
- Cifras de la consola (S03) y estadísticas (P08) son de ejemplo.
- El mapa de P09 es un dibujo; en la app va el mapa real.
