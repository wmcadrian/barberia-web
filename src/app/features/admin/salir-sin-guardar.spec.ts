import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { firstValueFrom, isObservable, Observable, of } from 'rxjs';
import { DialogoConfirmacion } from '../../shared/dialogo-confirmacion/dialogo-confirmacion';
import {
  ConCambiosSinGuardar,
  DATOS_SALIR_SIN_GUARDAR,
  salirSinGuardarGuard,
} from './salir-sin-guardar';

describe('salirSinGuardarGuard', () => {
  const dialogo = { open: vi.fn() };

  beforeEach(() => {
    dialogo.open.mockReset();
    TestBed.configureTestingModule({ providers: [{ provide: MatDialog, useValue: dialogo }] });
  });

  function ejecutar(cambios: boolean) {
    const pagina: ConCambiosSinGuardar = { tieneCambiosSinGuardar: () => cambios };
    return TestBed.runInInjectionContext(() =>
      salirSinGuardarGuard(
        pagina,
        {} as ActivatedRouteSnapshot,
        {} as RouterStateSnapshot,
        {} as RouterStateSnapshot,
      ),
    );
  }

  it('deja salir sin preguntar si no hay cambios', () => {
    expect(ejecutar(false)).toBe(true);
    expect(dialogo.open).not.toHaveBeenCalled();
  });

  it.each([
    [true, true],
    [undefined, false],
  ])('con cambios pregunta; si el diálogo se cierra con %s, sale = %s', async (cierre, sale) => {
    dialogo.open.mockReturnValue({ afterClosed: () => of(cierre) });
    const resultado = ejecutar(true);
    expect(isObservable(resultado)).toBe(true);
    expect(await firstValueFrom(resultado as Observable<boolean>)).toBe(sale);
    expect(dialogo.open).toHaveBeenCalledWith(DialogoConfirmacion, {
      data: DATOS_SALIR_SIN_GUARDAR,
    });
  });
});
