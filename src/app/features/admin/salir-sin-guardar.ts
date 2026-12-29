import { inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { CanDeactivateFn } from '@angular/router';
import { map } from 'rxjs';
import {
  DatosConfirmacion,
  DialogoConfirmacion,
} from '../../shared/dialogo-confirmacion/dialogo-confirmacion';

/** Página con un formulario que puede tener cambios sin guardar. */
export interface ConCambiosSinGuardar {
  tieneCambiosSinGuardar(): boolean;
}

export const DATOS_SALIR_SIN_GUARDAR: DatosConfirmacion = {
  titulo: 'Cambios sin guardar',
  mensaje: 'Tienes cambios sin guardar. ¿Salir sin guardar?',
  confirmar: 'Salir sin guardar',
  cancelar: 'Seguir editando',
};

/** Antes de salir de la página, pide confirmación si hay cambios sin guardar. */
export const salirSinGuardarGuard: CanDeactivateFn<ConCambiosSinGuardar> = (pagina) =>
  !pagina.tieneCambiosSinGuardar() ||
  inject(MatDialog)
    .open<DialogoConfirmacion, DatosConfirmacion, boolean>(DialogoConfirmacion, {
      data: DATOS_SALIR_SIN_GUARDAR,
    })
    .afterClosed()
    .pipe(map((confirmado) => confirmado === true));
