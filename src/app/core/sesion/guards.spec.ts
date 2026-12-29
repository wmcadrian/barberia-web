import { TestBed } from '@angular/core/testing';
import { PartialMatchRouteSnapshot, Route, Router, UrlSegment, UrlTree } from '@angular/router';
import { provideRouter } from '@angular/router';
import { Rol } from '../api/modelos';
import { autenticadoGuard, rolGuard, sinSesionGuard } from './guards';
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

describe('rolGuard', () => {
  let autenticado: boolean;
  let roles: Rol[];

  beforeEach(() => {
    autenticado = true;
    roles = ['ADMIN'];
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: SesionService,
          useValue: {
            estaAutenticado: () => autenticado,
            tieneRol: (rol: Rol) => roles.includes(rol),
          },
        },
      ],
    });
  });

  const segmentos = [new UrlSegment('admin', {}), new UrlSegment('configuracion', {})];
  const ejecutar = () =>
    TestBed.runInInjectionContext(() =>
      rolGuard(['ADMIN'])({} as Route, segmentos, {} as PartialMatchRouteSnapshot),
    );
  const url = (resultado: unknown) => TestBed.inject(Router).serializeUrl(resultado as UrlTree);

  it('deja pasar al admin', () => {
    expect(ejecutar()).toBe(true);
  });

  it('deja pasar si tiene el rol entre otros', () => {
    roles = ['BARBERO', 'ADMIN'];
    expect(ejecutar()).toBe(true);
  });

  it('lleva a Inicio a un usuario con sesión sin el rol', () => {
    roles = ['CLIENTE'];
    expect(url(ejecutar())).toBe('/inicio');
    roles = ['BARBERO'];
    expect(url(ejecutar())).toBe('/inicio');
  });

  it('sin sesión lleva al login con returnUrl', () => {
    autenticado = false;
    roles = [];
    expect(url(ejecutar())).toBe('/cuenta/login?returnUrl=%2Fadmin%2Fconfiguracion');
  });
});
