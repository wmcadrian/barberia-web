import { Directive, effect, inject, input } from '@angular/core';
import { MatButton } from '@angular/material/button';

export type VarianteBoton = 'primario' | 'secundario' | 'peligro' | 'neutro';

/**
 * Variante visual de un botón o enlace de Material. Ocupa todo el ancho en móvil.
 *
 * Uso: `<button matButton appBoton>` (primario) o `<a matButton appBoton="secundario">`.
 * Un botón solo de texto (acción menor) se queda con `matButton`, sin esta directiva.
 */
@Directive({
  selector: '[matButton][appBoton]',
  host: {
    class: 'app-boton',
    '[class.app-boton-peligro]': "variante() === 'peligro'",
    '[class.app-boton-neutro]': "variante() === 'neutro'",
  },
})
export class Boton {
  private readonly boton = inject(MatButton);

  readonly variante = input('primario', {
    alias: 'appBoton',
    transform: (valor: VarianteBoton | ''): VarianteBoton => valor || 'primario',
  });

  constructor() {
    effect(() => {
      const conFondo = this.variante() === 'primario' || this.variante() === 'peligro';
      this.boton.setAppearance(conFondo ? 'filled' : 'outlined');
    });
  }
}
