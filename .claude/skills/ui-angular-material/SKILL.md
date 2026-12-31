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

- Lo que Material no tiene está en variables propias de `styles.scss`: `--app-exito`, `--app-velo`,
  `--app-peligro-texto` (texto rojo sobre fondo teñido) y `--app-borde-campo` (los demás bordes, `outline`).
- Textos: `headline-large` título de página, `title-large` subtítulo, `title-medium` título de tarjeta,
  `body-medium` texto base, `body-small` texto pequeño (`font: var(--mat-sys-...)`).

## Piezas base (`src/app/shared`)
Usar siempre estas piezas; no repetir sus estilos en las páginas. Las clases `app-*` las ponen las
directivas (estilos en `src/estilos/_piezas.scss`).

| Pieza | Uso |
|---|---|
| Botón | `<button matButton appBoton>` (primario), `appBoton="secundario"`, `"peligro"`, `"neutro"`; acción menor: solo `matButton` |
| Campo | `<mat-form-field appCampo>` con `mat-label`, control, `mat-hint` y `mat-error` |
| Tarjeta | `<mat-card appTarjeta>`; para elegir: `seleccionable [seleccionada]="..." (elegida)="..."` |
| Horario | `<app-selector-hora [grupos]="grupos()" [(elegida)]="hora" />` (recibe la disponibilidad ya calculada) |
| Hoja modal | `<app-hoja-modal titulo="...">` como raíz del componente que abre `MatDialog`; botones con el atributo `accion`, primero la acción y luego volver |
| Confirmación | `dialog.open(DialogoConfirmacion, { data })`; `peligro: true` si borra o no se puede deshacer |
| Etiqueta de estado | `<app-etiqueta-estado texto="Confirmada" tono="dorado" />` (`dorado`, `exito`, `neutro`, `peligro`) |

Cada directiva se agrega a los `imports` junto con el componente de Material que acompaña.

## Componentes habituales
| Necesidad | Componente |
|---|---|
| Formularios | `mat-form-field appCampo` + `matInput`, `mat-select`, `mat-checkbox` |
| Fecha de la cita | `mat-datepicker` (lunes como inicio de semana, locale `es-PE`) |
| Horarios disponibles | `app-selector-hora` |
| Confirmaciones | `DialogoConfirmacion` (`MatDialog` + `app-hoja-modal`) |
| Avisos breves | `MatSnackBar` (éxito y errores de la API) |
| Listas del admin | `mat-table` con `mat-paginator` y `mat-sort` |
| Lista con texto largo o avisos por elemento | tarjetas (ver abajo) |
| Navegación | `mat-toolbar` + `mat-sidenav` (admin y barbero) |
| Cargas | `mat-progress-bar` / `mat-progress-spinner` |

**Tarjetas en vez de tabla.** La regla para las listas del admin es `mat-table`. Se usan tarjetas
(`<ul role="list">` con `mat-card appTarjeta`) solo si la lista es corta y sin paginar, no hace falta
comparar columnas ni ordenar, y cada elemento lleva texto largo, avisos o varias acciones que no caben
en columnas a 360 px. Ejemplo: `servicios-pagina` (F2-01).

## Responsive
- Primero móvil: la mayoría de clientes reserva desde el celular.
- `BreakpointObserver` del CDK (convertido a signal) para cambiar la disposición, no media queries
  repartidas por los componentes.
- Áreas táctiles de al menos 48 px.

## Textos y formatos
- `LOCALE_ID` `es-PE`, moneda en soles (`S/ 25.00`), hora en formato de 12 h según el prototipo.
- Mensajes de error de la API: mostrar el `detail` que devuelve el backend.
