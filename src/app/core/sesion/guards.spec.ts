import { TestBed } from '@angular/core/testing';
import { PartialMatchRouteSnapshot, Route, Router, UrlSegment, UrlTree } from '@angular/router';
import { provideRouter } from '@angular/router';
import { autenticadoGuard, sinSesionGuard } from './guards';
import { SesionService } from './sesion-service';

describe('guards de sesión', () => {
  let autenticado: boolean;

  beforeEach(() => {
    autenticado = false;
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: SesionService, useValue: { estaAutenticado: () => autenticado } },
      ],
    });
  });

  const segmentos = [new UrlSegment('inicio', {})];
  const ejecutar = (guard: typeof autenticadoGuard) =>
    TestBed.runInInjectionContext(() =>
      guard({} as Route, segmentos, {} as PartialMatchRouteSnapshot),
    );

  it('autenticadoGuard deja pasar con sesión', () => {
    autenticado = true;
    expect(ejecutar(autenticadoGuard)).toBe(true);
  });

  it('autenticadoGuard sin sesión lleva al login con returnUrl', () => {
    const resultado = ejecutar(autenticadoGuard) as UrlTree;
    expect(TestBed.inject(Router).serializeUrl(resultado)).toBe(
      '/cuenta/login?returnUrl=%2Finicio',
    );
  });

  it('sinSesionGuard deja ver login y registro sin sesión', () => {
    expect(ejecutar(sinSesionGuard)).toBe(true);
  });

  it('sinSesionGuard con sesión lleva a Inicio', () => {
    autenticado = true;
    const resultado = ejecutar(sinSesionGuard) as UrlTree;
    expect(TestBed.inject(Router).serializeUrl(resultado)).toBe('/inicio');
  });
});
