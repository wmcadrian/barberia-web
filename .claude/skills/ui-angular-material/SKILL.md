---
name: ui-angular-material
description: Cómo construir la interfaz de barberia-web con Angular Material y CDK (tema oscuro del prototipo, componentes, responsive). Úsalo al crear pantallas o componentes visuales.
---

# Interfaz con Angular Material

## Librería
- **Angular Material** (`@angular/material`) para componentes y **Angular CDK** (`@angular/cdk`)
  para comportamiento (overlays, layout, a11y). No mezclar otras librerías de componentes.
- Importar cada componente que se usa (`MatButton`, `MatFormField`, `MatInput`...), no módulos completos.

## Tema
- Material 3 con tema **oscuro** definido una sola vez en `src/styles.scss` con `mat.theme(...)`,
  ajustado a la paleta del prototipo "Oscuro clásico".
- Colores, tipografía y espaciados salen de los tokens del tema (`var(--mat-sys-*)`), nunca
  valores sueltos en componentes.
- Personalizar componentes con las APIs de overrides de Material (`mat.button-overrides(...)`),
  no sobrescribiendo clases internas `.mdc-*`.

## Componentes habituales
| Necesidad | Componente |
|---|---|
| Formularios | `mat-form-field` + `matInput`, `mat-select`, `mat-checkbox` |
| Fecha de la cita | `mat-datepicker` (lunes como inicio de semana, locale `es-PE`) |
| Horarios disponibles | `mat-chip-listbox` o botones en grilla |
| Confirmaciones | `MatDialog` |
| Avisos breves | `MatSnackBar` (éxito y errores de la API) |
| Listas del admin | `mat-table` con `mat-paginator` y `mat-sort` |
| Navegación | `mat-toolbar` + `mat-sidenav` (admin y barbero) |
| Cargas | `mat-progress-bar` / `mat-progress-spinner` |

## Responsive
- Primero móvil: la mayoría de clientes reserva desde el celular.
- `BreakpointObserver` del CDK (convertido a signal) para cambiar la disposición, no media queries
  repartidas por los componentes.
- Áreas táctiles de al menos 48 px.

## Textos y formatos
- `LOCALE_ID` `es-PE`, moneda en soles (`S/ 25.00`), hora en formato de 12 h según el prototipo.
- Mensajes de error de la API: mostrar el `detail` que devuelve el backend.
