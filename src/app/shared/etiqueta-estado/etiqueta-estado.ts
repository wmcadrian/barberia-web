import { Component, input } from '@angular/core';

export type TonoEtiqueta = 'dorado' | 'exito' | 'neutro' | 'peligro';

/**
 * Etiqueta corta de estado. Quien la usa decide el texto y el tono.
 *
 * Uso: `<app-etiqueta-estado texto="Confirmada" tono="dorado" />`.
 */
@Component({
  selector: 'app-etiqueta-estado',
  template: '{{ texto() }}',
  host: { '[attr.data-tono]': 'tono()' },
  styles: `
    :host {
      --color-tono: var(--mat-sys-on-surface-variant);
      display: inline-block;
      width: fit-content; /* No se estira dentro de una tarjeta. */
      padding: 3px 10px;
      border-radius: var(--mat-sys-corner-full);
      background: color-mix(in srgb, var(--color-tono) 16%, transparent);
      color: var(--color-tono);
      font: var(--mat-sys-label-small);
      white-space: nowrap;
    }
    :host([data-tono='dorado']) {
      --color-tono: var(--mat-sys-primary);
    }
    :host([data-tono='exito']) {
      --color-tono: var(--app-exito);
    }
    :host([data-tono='peligro']) {
      --color-tono: var(--app-peligro-texto);
    }
  `,
})
export class EtiquetaEstado {
  readonly texto = input.required<string>();
  readonly tono = input<TonoEtiqueta>('neutro');
}
