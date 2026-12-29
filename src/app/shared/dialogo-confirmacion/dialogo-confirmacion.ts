import { Component, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialogActions,
  MatDialogClose,
  MatDialogContent,
  MatDialogTitle,
} from '@angular/material/dialog';

/** Datos del diálogo de confirmación. */
export interface DatosConfirmacion {
  titulo: string;
  mensaje: string;
  /** Texto del botón que confirma (p. ej. "Borrar"). */
  confirmar: string;
  /** Texto del botón que cancela; por defecto "Cancelar". */
  cancelar?: string;
}

/**
 * Pide confirmación antes de una acción. Se cierra con `true` si se confirma; si se cancela
 * (botón o Escape), con `undefined`. El foco empieza en "Cancelar", la opción segura, y
 * al cerrar vuelve al elemento que lo abrió.
 *
 * Uso: `dialog.open(DialogoConfirmacion, { data }).afterClosed()`.
 */
@Component({
  selector: 'app-dialogo-confirmacion',
  imports: [MatDialogTitle, MatDialogContent, MatDialogActions, MatDialogClose, MatButton],
  template: `
    <h2 mat-dialog-title>{{ datos.titulo }}</h2>
    <mat-dialog-content>
      <p>{{ datos.mensaje }}</p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button matButton type="button" mat-dialog-close cdkFocusInitial>
        {{ datos.cancelar ?? 'Cancelar' }}
      </button>
      <button matButton="filled" type="button" [mat-dialog-close]="true">
        {{ datos.confirmar }}
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    button {
      min-height: 48px;
    }
  `,
})
export class DialogoConfirmacion {
  protected readonly datos = inject<DatosConfirmacion>(MAT_DIALOG_DATA);
}
