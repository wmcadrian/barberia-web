import { inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { CanDeactivateFn } from '@angular/router';
import { map, Observable, of, switchMap } from 'rxjs';
import { SesionService } from '../../core/sesion/sesion-service';
import {
  DatosConfirmacion,
  DialogoConfirmacion,
} from '../../shared/dialogo-confirmacion/dialogo-confirmacion';

/** Página con un formulario que puede tener cambios sin guardar. */
export interface ConCambiosSinGuardar {
  tieneCambiosSinGuardar(): boolean;
  /**
   * El envío que está en marcha (emite una vez si se guardó), o `null`. Solo lo necesita una página
   * que navega al guardar: si no, el diálogo quedaría abierto sobre la página siguiente.
   */
  envioEnCurso?(): Observable<boolean> | null;
}

export const DATOS_SALIR_SIN_GUARDAR: DatosConfirmacion = {
  titulo: 'Cambios sin guardar',
  mensaje: 'Tienes cambios sin guardar. ¿Salir sin guardar?',
  confirmar: 'Salir sin guardar',
  cancelar: 'Seguir editando',
};

/**
 * Antes de salir de la página, pide confirmación si hay cambios sin guardar. Con un envío en marcha
 * espera a que termine: si se guardó, deja salir; si falló, se queda para mostrar el error.
 */
export const salirSinGuardarGuard: CanDeactivateFn<ConCambiosSinGuardar> = (pagina) => {
  const dialogo = inject(MatDialog);
  const confirmar = () =>
    !pagina.tieneCambiosSinGuardar() ||
    dialogo
      .open<DialogoConfirmacion, DatosConfirmacion, boolean>(DialogoConfirmacion, {
        data: DATOS_SALIR_SIN_GUARDAR,
      })
      .afterClosed()
      .pipe(map((confirmado) => confirmado === true));

  const envio = pagina.envioEnCurso?.();
  if (!envio) {
    return confirmar();
  }
  const sesion = inject(SesionService);
  return envio.pipe(
    switchMap((guardado) => {
      if (guardado || sesion.estaAutenticado()) {
        return of(guardado);
      }
      // Falló porque expiró la sesión: la salida es hacia el login.
      const resultado = confirmar();
      return typeof resultado === 'boolean' ? of(resultado) : resultado;
    }),
  );
};
