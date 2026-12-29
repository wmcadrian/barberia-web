import { inject, Service } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';

/** Avisos breves (snackbar) para mensajes de la API que no pertenecen a una página. */
@Service()
export class Avisos {
  private readonly snackBar = inject(MatSnackBar);

  mostrar(mensaje: string): void {
    this.snackBar.open(mensaje, 'Cerrar', { duration: 6000 });
  }
}
