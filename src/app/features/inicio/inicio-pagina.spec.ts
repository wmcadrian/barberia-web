import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { provideRouter, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Avisos } from '../../core/avisos/avisos';
import { autenticacionInterceptor } from '../../core/sesion/autenticacion-interceptor';
import { sesionPrueba, USUARIO_PRUEBA } from '../../testing/datos-prueba';
import { SesionService } from '../../core/sesion/sesion-service';
import { InicioPagina } from './inicio-pagina';

const API = environment.apiUrl;

describe('InicioPagina', () => {
  let fixture: ComponentFixture<InicioPagina>;
  let http: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [InicioPagina],
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([autenticacionInterceptor])),
        provideHttpClientTesting(),
        { provide: Avisos, useValue: { mostrar: vi.fn() } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    const sesion = TestBed.inject(SesionService);
    const login = firstValueFrom(sesion.iniciarSesion({ email: 'a@b.pe', contrasena: 'x' }));
    http.expectOne(`${API}/api/publico/auth/login`).flush(sesionPrueba('tok-1'));
    await login;

    fixture = TestBed.createComponent(InicioPagina);
    // No se espera whenStable: la petición a /api/yo queda pendiente hasta que cada prueba responda.
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  it('muestra el correo y los roles del usuario (GET /api/yo con Bearer)', async () => {
    expect(fixture.nativeElement.querySelector('mat-progress-bar')).not.toBeNull();
    const req = http.expectOne(`${API}/api/yo`);
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.get('Authorization')).toBe('Bearer tok-1');
    req.flush({ ...USUARIO_PRUEBA, roles: ['ADMIN', 'BARBERO'] });
    await fixture.whenStable();

    expect(texto()).toContain('ana@correo.pe');
    expect(texto()).toContain('Roles');
    expect(texto()).toContain('Administrador, Barbero');
  });

  it('muestra un error con opción de reintentar si /api/yo falla', async () => {
    http
      .expectOne(`${API}/api/yo`)
      .flush({ detail: 'Algo salió mal' }, { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();
    expect(texto()).toContain('Algo salió mal');
    // El error se ve una sola vez: en la página, sin snackbar del interceptor.
    expect(TestBed.inject(Avisos).mostrar).not.toHaveBeenCalled();

    // Clic directo: el harness esperaría a que la app esté estable y la recarga queda pendiente.
    const reintentar = [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === 'Reintentar',
    );
    reintentar?.click();
    fixture.detectChanges();
    http.expectOne(`${API}/api/yo`).flush(USUARIO_PRUEBA);
    await fixture.whenStable();
    expect(texto()).toContain('ana@correo.pe');
    expect(texto()).toContain('Cliente');
  });

  it('cierra sesión y va al login', async () => {
    http.expectOne(`${API}/api/yo`).flush(USUARIO_PRUEBA);
    await fixture.whenStable();

    const loader = TestbedHarnessEnvironment.loader(fixture);
    await (await loader.getHarness(MatButtonHarness.with({ text: 'Cerrar sesión' }))).click();
    http
      .expectOne(`${API}/api/publico/auth/salir`)
      .flush(null, { status: 204, statusText: 'No Content' });

    await vi.waitFor(() => expect(router.navigateByUrl).toHaveBeenCalledWith('/cuenta/login'));
    expect(TestBed.inject(SesionService).estaAutenticado()).toBe(false);
  });

  it('saluda con el nombre del usuario', async () => {
    http.expectOne(`${API}/api/yo`).flush(USUARIO_PRUEBA);
    await fixture.whenStable();
    expect(texto()).toContain('Hola, Ana Pérez');
  });

  it('saluda con el correo si la cuenta no tiene nombre', async () => {
    http.expectOne(`${API}/api/yo`).flush({ ...USUARIO_PRUEBA, nombre: null, roles: ['ADMIN'] });
    await fixture.whenStable();
    expect(texto()).toContain('Hola, ana@correo.pe');
    expect(texto()).toContain('Administrador');
  });

  const enlaceConfiguracion = () =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll('a')].find(
      (a) => a.textContent?.trim() === 'Configuración del negocio',
    );

  const enlaceAuditoria = () =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll('a')].find(
      (a) => a.textContent?.trim() === 'Auditoría',
    );

  const enlaceServicios = () =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll('a')].find(
      (a) => a.textContent?.trim() === 'Servicios',
    );

  it('un cliente no ve los accesos del admin', async () => {
    http.expectOne(`${API}/api/yo`).flush(USUARIO_PRUEBA);
    await fixture.whenStable();
    expect(enlaceConfiguracion()).toBeUndefined();
    expect(enlaceAuditoria()).toBeUndefined();
    expect(enlaceServicios()).toBeUndefined();
  });

  it('el admin ve los accesos a la configuración, los servicios y la auditoría', async () => {
    http.expectOne(`${API}/api/yo`).flush(USUARIO_PRUEBA);
    const sesion = TestBed.inject(SesionService);
    const login = firstValueFrom(sesion.iniciarSesion({ email: 'a@b.pe', contrasena: 'x' }));
    http
      .expectOne(`${API}/api/publico/auth/login`)
      .flush(sesionPrueba('tok-2', 15, { ...USUARIO_PRUEBA, roles: ['ADMIN'] }));
    await login;
    await fixture.whenStable();
    expect(enlaceConfiguracion()?.getAttribute('href')).toBe('/admin/configuracion');
    expect(enlaceAuditoria()?.getAttribute('href')).toBe('/admin/auditoria');
    expect(enlaceServicios()?.getAttribute('href')).toBe('/admin/servicios');
  });
});
