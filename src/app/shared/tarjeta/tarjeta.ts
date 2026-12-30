import { booleanAttribute, Directive, inject, input, output } from '@angular/core';
import { MatCard } from '@angular/material/card';

/**
 * Tarjeta sobre `mat-card`. Con `seleccionable` se comporta como un botón que se queda marcado
 * (servicios, barberos): emite `elegida` con clic, Enter o Espacio, y la página decide el nuevo
 * valor de `seleccionada`. Una tarjeta seleccionable no debe contener otros controles.
 *
 * Uso: `<mat-card appTarjeta seleccionable [seleccionada]="..." (elegida)="...">`.
 */
@Directive({
  selector: 'mat-card[appTarjeta]',
  host: {
    class: 'app-tarjeta',
    '[class.app-tarjeta-seleccionable]': 'seleccionable()',
    '[class.app-tarjeta-seleccionada]': 'seleccionada()',
    '[attr.role]': "seleccionable() ? 'button' : null",
    '[attr.tabindex]': 'seleccionable() ? 0 : null',
    '[attr.aria-pressed]': 'seleccionable() ? seleccionada() : null',
    '(click)': 'elegir()',
    '(keydown.enter)': 'elegir()',
    '(keydown.space)': 'elegir($event)',
  },
})
export class Tarjeta {
  readonly seleccionable = input(false, { transform: booleanAttribute });
  readonly seleccionada = input(false, { transform: booleanAttribute });
  readonly elegida = output<void>();

  constructor() {
    inject(MatCard).appearance = 'outlined';
  }

  protected elegir(evento?: Event): void {
    if (this.seleccionable()) {
      evento?.preventDefault(); // Espacio desplazaría la página.
      this.elegida.emit();
    }
  }
}
