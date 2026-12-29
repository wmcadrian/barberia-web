import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Avisos } from '../../core/avisos/avisos';
import { RUTA_INICIO, SesionService } from '../../core/sesion/sesion-service';
import { CUENTA_RUTAS } from './cuenta.routes';
import { LoginPagina } from './login-pagina';
import { RecuperarContrasenaPagina } from './recuperar-contrasena-pagina';
import { MENSAJE_CONTRASENA_RESTABLECIDA, PARAM_CONTRASENA_RESTABLECIDA } from './rutas-cuenta';

@Component({ template: 'Inicio' })
class InicioFalso {}

describe('CUENTA_RUTAS', () => {
  function configurar(sesion?: Partial<SesionService>): void {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            { path: 'cuenta', children: CUENTA_RUTAS },
            { path: RUTA_INICIO.slice(1), component: InicioFalso },
          ],
          withComponentInputBinding(),
        ),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Avisos, useValue: { mostrar: vi.fn() } },
        ...(sesion ? [{ provide: SesionService, useValue: sesion }] : []),
      ],
    });
  }

  it('deja pedir un enlace nuevo aunque haya sesión iniciada', async () => {
    configurar({ estaAutenticado: () => true } as unknown as Partial<SesionService>);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/cuenta/recuperar-contrasena', RecuperarContrasenaPagina);
    expect(TestBed.inject(Router).url).toBe('/cuenta/recuperar-contrasena');
  });

  it('con sesión iniciada el login sigue llevando a Inicio', async () => {
    configurar({ estaAutenticado: () => true } as unknown as Partial<SesionService>);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/cuenta/login');
    expect(TestBed.inject(Router).url).toBe(RUTA_INICIO);
  });

  it('el login lee el query param de contraseña restablecida', async () => {
    configurar();
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(`/cuenta/login?${PARAM_CONTRASENA_RESTABLECIDA}=1`, LoginPagina);
    await harness.fixture.whenStable();
    const aviso = (harness.routeNativeElement as HTMLElement).querySelector('[role="status"]');
    expect(aviso?.textContent?.trim()).toBe(MENSAJE_CONTRASENA_RESTABLECIDA);
  });
});
