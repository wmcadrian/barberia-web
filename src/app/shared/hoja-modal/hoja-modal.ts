import { booleanAttribute, Component, inject, input, OnInit } from '@angular/core';
import {
  MatDialogActions,
  MatDialogContent,
  MatDialogRef,
  MatDialogTitle,
} from '@angular/material/dialog';

/**
 * Marco de todos los diálogos: hoja pegada abajo en móvil y diálogo centrado en escritorio.
 * Es la raíz de la plantilla de un componente abierto con `MatDialog.open()`, que se encarga
 * del foco (atraparlo y devolverlo) y de Escape. No hace falta configurar tamaño ni posición.
 *
 * Los botones llevan el atributo `accion`: primero la acción y después volver o cancelar.
 *
 * Uso:
 * ```html
 * <app-hoja-modal titulo="Borrar feriado">
 *   <p>¿Seguro?</p>
 *   <button accion matButton appBoton type="button" [mat-dialog-close]="true">Borrar</button>
 *   <button accion matButton appBoton="secundario" type="button" mat-dialog-close>Cancelar</button>
 * </app-hoja-modal>
 * ```
 */
@Component({
  selector: 'app-hoja-modal',
  imports: [MatDialogTitle, MatDialogContent, MatDialogActions],
  template: `
    <h2 mat-dialog-title>{{ titulo() }}</h2>
    <mat-dialog-content><ng-content /></mat-dialog-content>
    <mat-dialog-actions class="app-hoja-acciones">
      <ng-content select="[accion]" />
    </mat-dialog-actions>
  `,
})
export class HojaModal implements OnInit {
  private readonly dialogo = inject<MatDialogRef<unknown>>(MatDialogRef);

  readonly titulo = input.required<string>();
  /** Hasta 720px en escritorio (en vez de 560px), para contenido en dos columnas. */
  readonly ancha = input(false, { transform: booleanAttribute });

  ngOnInit(): void {
    this.dialogo.addPanelClass(
      this.ancha() ? ['app-hoja-modal', 'app-hoja-modal-ancha'] : 'app-hoja-modal',
    );
  }
}
