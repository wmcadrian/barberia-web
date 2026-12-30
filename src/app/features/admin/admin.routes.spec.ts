import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatFormFieldHarness } from '@angular/material/form-field/testing';
import { MatInputHarness } from '@angular/material/input/testing';
import { provideRouter, Route, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { Rol } from '../../core/api/modelos';
import { Avisos } from '../../core/avisos/avisos';
import { RUTA_INICIO, SesionService } from '../../core/sesion/sesion-service';
import { REGLAS_PRUEBA } from '../../testing/datos-prueba';
import { environment } from '../../../environments/environment';
import { ADMIN_RUTAS } from './admin.routes';
import { ConfiguracionPagina } from './configuracion-pagina';
import { salirSinGuardarGuard } from './salir-sin-guardar';

@Component({ template: 'Pantalla falsa' })
class PaginaFalsa {}

/** La ruta `admin` real de la app (con su `rolGuard`). */
const RUTA_ADMIN = routes.find((r) => r.path === 'admin') as Route;

describe('rutas del admin', () => {
  function configurar(autenticado: boolean, roles: Rol[]): void {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          RUTA_ADMIN,
          { path: RUTA_INICIO.slice(1), component: PaginaFalsa },
          { path: 'cuenta/login', component: PaginaFalsa },
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Avisos, useValue: { mostrar: vi.fn() } },
        {
          provide: SesionService,
          useValue: {
            estaAutenticado: () => autenticado,
            tieneRol: (rol: Rol) => roles.includes(rol),
          },
        },
      ],
    });
  }

  it('el admin entra a la configuración y empieza en Reglas', async () => {
    configurar(true, ['ADMIN']);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/admin', ConfiguracionPagina);
    expect(TestBed.inject(Router).url).toBe('/admin/configuracion/reglas');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(`${environment.apiUrl}/api/admin/configuracion/reglas`).flush(REGLAS_PRUEBA);
    await harness.fixture.whenStable();
    const pestanas = [
      ...(harness.routeNativeElement as HTMLElement).querySelectorAll('a[mat-tab-link]'),
    ];
    expect(pestanas.map((a) => a.textContent?.trim())).toEqual(['Reglas', 'Horario', 'Feriados']);
    expect(pestanas[0].getAttribute('aria-selected')).toBe('true');
    expect(pestanas[1].getAttribute('aria-selected')).toBe('false');
  });

  it('al salir de Reglas con cambios sin guardar pide confirmación', async () => {
    configurar(true, ['ADMIN']);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/admin/configuracion/reglas');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(`${environment.apiUrl}/api/admin/configuracion/reglas`).flush(REGLAS_PRUEBA);
    await harness.fixture.whenStable();
    const loader = TestbedHarnessEnvironment.loader(harness.fixture);
    const campo = await loader.getHarness(
      MatFormFieldHarness.with({ floatingLabelText: 'Margen entre citas' }),
    );
    await (await campo.getControl(MatInputHarness))!.setValue('33');
    const router = TestBed.inject(Router);

    // Con la navegación pendiente la app no queda "estable", así que aquí no sirven los
    // harness (esperan estabilidad): se lee el diálogo del DOM.
    const dialogo = () =>
      vi.waitFor(() => {
        harness.fixture.detectChanges();
        const contenedor = document.querySelector('mat-dialog-container');
        expect(contenedor).not.toBeNull();
        return contenedor as HTMLElement;
      });
    const pulsar = (contenedor: HTMLElement, texto: string) =>
      [...contenedor.querySelectorAll('button')]
        .find((b) => b.textContent?.trim() === texto)!
        .click();

    // "Seguir editando": se queda en Reglas.
    const primera = router.navigateByUrl('/admin/configuracion/horario');
    let contenedor = await dialogo();
    expect(contenedor.querySelector('h2')?.textContent?.trim()).toBe('Cambios sin guardar');
    expect(contenedor.querySelector('mat-dialog-content')?.textContent?.trim()).toBe(
      'Tienes cambios sin guardar. ¿Salir sin guardar?',
    );
    pulsar(contenedor, 'Seguir editando');
    expect(await primera).toBe(false);
    expect(router.url).toBe('/admin/configuracion/reglas');
    await vi.waitFor(() => {
      harness.fixture.detectChanges();
      expect(document.querySelector('mat-dialog-container')).toBeNull();
    });

    // "Salir sin guardar": navega.
    const segunda = router.navigateByUrl('/admin/configuracion/horario');
    contenedor = await dialogo();
    pulsar(contenedor, 'Salir sin guardar');
    expect(await segunda).toBe(true);
    expect(router.url).toBe('/admin/configuracion/horario');
    harness.fixture.detectChanges();
    http.expectOne(`${environment.apiUrl}/api/admin/configuracion/horario`).flush({ dias: [] });
  });

  it('el admin entra a la auditoría', async () => {
    configurar(true, ['ADMIN']);
    const harness = await RouterTestingHarness.create();
    void harness.navigateByUrl('/admin/auditoria?accion=BORRAR');
    const http = TestBed.inject(HttpTestingController);
    await vi.waitFor(() => {
      harness.detectChanges();
      http.expectOne(`${environment.apiUrl}/api/admin/auditoria/catalogo`).flush({
        entidades: [],
        acciones: [],
        retencionMeses: 12,
      });
    });
    http
      .expectOne(`${environment.apiUrl}/api/admin/auditoria?accion=BORRAR&pagina=0&tamano=20`)
      .flush({ contenido: [], pagina: 0, tamano: 20, totalElementos: 0, totalPaginas: 0 });
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/admin/auditoria?accion=BORRAR');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('Auditoría');
  });

  it.each([['CLIENTE'], ['BARBERO']] as const)(
    'un %s no entra a la auditoría (va a Inicio)',
    async (rol) => {
      configurar(true, [rol]);
      const harness = await RouterTestingHarness.create();
      await harness.navigateByUrl('/admin/auditoria');
      expect(TestBed.inject(Router).url).toBe('/inicio');
    },
  );

  it('Reglas y Horario avisan al salir con cambios sin guardar', () => {
    const hijos = ADMIN_RUTAS[0].children ?? [];
    const conAviso = hijos.filter((r) => r.canDeactivate?.includes(salirSinGuardarGuard));
    expect(conAviso.map((r) => r.path)).toEqual(['reglas', 'horario']);
  });

  it.each([['CLIENTE'], ['BARBERO']] as const)('un %s va a Inicio', async (rol) => {
    configurar(true, [rol]);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/admin/configuracion/horario');
    expect(TestBed.inject(Router).url).toBe('/inicio');
  });

  it('sin sesión lleva al login con returnUrl', async () => {
    configurar(false, []);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/admin/configuracion/feriados');
    expect(TestBed.inject(Router).url).toBe(
      '/cuenta/login?returnUrl=%2Fadmin%2Fconfiguracion%2Fferiados',
    );
  });
});
