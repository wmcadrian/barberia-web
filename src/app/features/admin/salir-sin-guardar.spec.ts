import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { firstValueFrom, isObservable, Observable, of } from 'rxjs';
import { SesionService } from '../../core/sesion/sesion-service';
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

  it.each([
    ['se guardó', true, true, true, 0],
    ['falló', false, true, false, 0],
    ['falló porque expiró la sesión (pregunta antes de ir al login)', false, false, true, 1],
  ])('con un envío en marcha espera: %s', async (_caso, guardado, conSesion, sale, dialogos) => {
    dialogo.open.mockReturnValue({ afterClosed: () => of(true) });
    TestBed.overrideProvider(SesionService, { useValue: { estaAutenticado: () => conSesion } });
    const pagina: ConCambiosSinGuardar = {
      tieneCambiosSinGuardar: () => true,
      envioEnCurso: () => of(guardado),
    };
    const resultado = TestBed.runInInjectionContext(() =>
      salirSinGuardarGuard(
        pagina,
        {} as ActivatedRouteSnapshot,
        {} as RouterStateSnapshot,
        {} as RouterStateSnapshot,
      ),
    );
    expect(await firstValueFrom(resultado as Observable<boolean>)).toBe(sale);
    expect(dialogo.open).toHaveBeenCalledTimes(dialogos);
  });
});
