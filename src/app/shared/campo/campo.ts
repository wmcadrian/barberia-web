import { Directive, inject } from '@angular/core';
import { MatFormField } from '@angular/material/form-field';

/**
 * Campo de formulario con la etiqueta encima de la caja. Dentro va lo mismo que en cualquier
 * `mat-form-field`: `mat-label` (obligatorio), control, `mat-hint` y `mat-error`.
 *
 * Uso: `<mat-form-field appCampo><mat-label>Correo</mat-label><input matInput ... /></mat-form-field>`.
 */
@Directive({ selector: 'mat-form-field[appCampo]', host: { class: 'app-campo' } })
export class Campo {
  constructor() {
    const campo = inject(MatFormField);
    campo.appearance = 'fill';
    campo.floatLabel = 'always';
    // El espacio de ayudas y errores crece con el texto: en móvil pueden ocupar varias líneas.
    campo.subscriptSizing = 'dynamic';
  }
}
