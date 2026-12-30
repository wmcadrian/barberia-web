import { Component, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogClose } from '@angular/material/dialog';
import { Boton } from '../boton/boton';
import { HojaModal } from '../hoja-modal/hoja-modal';

/** Datos del diálogo de confirmación. */
export interface DatosConfirmacion {
  titulo: string;
  mensaje: string;
  /** Texto del botón que confirma (p. ej. "Borrar"). */
  confirmar: string;
  /** Texto del botón que cancela; por defecto "Cancelar". */
  cancelar?: string;
  /** `true` si la acción borra o no se puede deshacer: el botón que confirma va en rojo. */
  peligro?: boolean;
}

/**
 * Pide confirmación antes de una acción. Se cierra con `true` si se confirma; si no, con un valor
 * falso (`''` con el botón de cancelar, `undefined` con Escape): comparar con `true`. El foco empieza en "Cancelar", la opción segura, y
 * al cerrar vuelve al elemento que lo abrió.
 *
 * Uso: `dialog.open(DialogoConfirmacion, { data }).afterClosed()`.
 */
@Component({
  selector: 'app-dialogo-confirmacion',
  imports: [HojaModal, MatDialogClose, MatButton, Boton],
  template: `
    <app-hoja-modal [titulo]="datos.titulo">
      <p>{{ datos.mensaje }}</p>
      <button
        accion
        matButton
        [appBoton]="datos.peligro ? 'peligro' : 'primario'"
        type="button"
        [mat-dialog-close]="true"
      >
        {{ datos.confirmar }}
      </button>
      <button accion matButton appBoton="secundario" type="button" mat-dialog-close cdkFocusInitial>
        {{ datos.cancelar ?? 'Cancelar' }}
      </button>
    </app-hoja-modal>
  `,
})
export class DialogoConfirmacion {
  protected readonly datos = inject<DatosConfirmacion>(MAT_DIALOG_DATA);
}
