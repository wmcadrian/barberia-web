import { HttpClient, HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Avisos } from '../avisos/avisos';
import { autenticacionInterceptor, ERROR_EN_PAGINA } from './autenticacion-interceptor';
import { PROBLEMA_SESION_EXPIRADA, sesionPrueba } from '../../testing/datos-prueba';
import { RUTA_LOGIN, SesionService } from './sesion-service';

const API = environment.apiUrl;
const AUTH = `${API}/api/publico/auth`;
const NO_AUTORIZADO = { status: 401, statusText: 'Unauthorized' };

describe('autenticacionInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let sesion: SesionService;
  let router: Router;
  let avisos: { mostrar: ReturnType<typeof vi.fn> };

  async function conSesion(token: string): Promise<void> {
    const login = firstValueFrom(sesion.iniciarSesion({ email: 'a@b.pe', contrasena: 'x' }));
    backend.expectOne(`${AUTH}/login`).flush(sesionPrueba(token));
    await login;
  }

  beforeEach(() => {
    avisos = { mostrar: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([autenticacionInterceptor])),
        provideHttpClientTesting(),
        { provide: Avisos, useValue: avisos },
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    sesion = TestBed.inject(SesionService);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
  });

  afterEach(() => backend.verify());

  it('agrega el Bearer a la API protegida', async () => {
    await conSesion('tok-1');
    http.get(`${API}/api/yo`).subscribe();
    const req = backend.expectOne(`${API}/api/yo`);
    expect(req.request.headers.get('Authorization')).toBe('Bearer tok-1');
    expect(req.request.withCredentials).toBe(false);
    req.flush({});
  });

  it('no agrega el Bearer a /api/publico ni a otros dominios', async () => {
    await conSesion('tok-1');
    http.get(`${API}/api/publico/servicios`).subscribe();
    http.get('https://otro.sitio/api/yo').subscribe();
    const publica = backend.expectOne(`${API}/api/publico/servicios`);
    const externa = backend.expectOne('https://otro.sitio/api/yo');
    expect(publica.request.headers.has('Authorization')).toBe(false);
    expect(publica.request.withCredentials).toBe(false);
    expect(externa.request.headers.has('Authorization')).toBe(false);
    publica.flush([]);
    externa.flush({});
  });

  it('envía credenciales (cookie) solo a /api/publico/auth', () => {
    http.post(`${AUTH}/renovar`, null).subscribe({ error: () => undefined });
    const req = backend.expectOne(`${AUTH}/renovar`);
    expect(req.request.withCredentials).toBe(true);
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush(PROBLEMA_SESION_EXPIRADA, NO_AUTORIZADO);
  });

  it('ante un 401 renueva una vez y reintenta con el token nuevo', async () => {
    await conSesion('tok-viejo');
    const respuesta = firstValueFrom(http.get<{ ok: boolean }>(`${API}/api/yo`));
    backend.expectOne(`${API}/api/yo`).flush(null, NO_AUTORIZADO);
    backend.expectOne(`${AUTH}/renovar`).flush(sesionPrueba('tok-nuevo'));

    await vi.waitFor(() => {
      const reintento = backend.expectOne(`${API}/api/yo`);
      expect(reintento.request.headers.get('Authorization')).toBe('Bearer tok-nuevo');
      reintento.flush({ ok: true });
    });
    expect(await respuesta).toEqual({ ok: true });
  });

  it('varias peticiones con 401 a la vez comparten una sola renovación', async () => {
    await conSesion('tok-viejo');
    const a = firstValueFrom(http.get(`${API}/api/a`));
    const b = firstValueFrom(http.get(`${API}/api/b`));
    backend.expectOne(`${API}/api/a`).flush(null, NO_AUTORIZADO);
    backend.expectOne(`${API}/api/b`).flush(null, NO_AUTORIZADO);

    backend.expectOne(`${AUTH}/renovar`).flush(sesionPrueba('tok-nuevo'));
    await vi.waitFor(() => {
      backend.expectOne(`${API}/api/a`).flush('A');
      backend.expectOne(`${API}/api/b`).flush('B');
    });
    expect(await a).toBe('A');
    expect(await b).toBe('B');
  });

  it('si la renovación falla con 401, cierra la sesión y lleva al login con returnUrl', async () => {
    await conSesion('tok-viejo');
    vi.spyOn(router, 'url', 'get').mockReturnValue('/inicio');
    const respuesta = firstValueFrom(http.get(`${API}/api/yo`));
    backend.expectOne(`${API}/api/yo`).flush(null, NO_AUTORIZADO);
    respuesta.catch(() => undefined);
    backend.expectOne(`${AUTH}/renovar`).flush(PROBLEMA_SESION_EXPIRADA, NO_AUTORIZADO);
    // Un único reintento de la renovación (periodo de gracia) antes de ir al login.
    await vi.waitFor(() =>
      backend.expectOne(`${AUTH}/renovar`).flush(PROBLEMA_SESION_EXPIRADA, NO_AUTORIZADO),
    );

    await expect(respuesta).rejects.toMatchObject({ status: 401 });
    expect(sesion.estaAutenticado()).toBe(false);
    expect(avisos.mostrar).toHaveBeenCalledWith('Tu sesión expiró. Inicia sesión de nuevo.');
    expect(router.navigate).toHaveBeenCalledWith([RUTA_LOGIN], {
      queryParams: { returnUrl: '/inicio' },
    });
  });

  it('si fallan varias peticiones y la renovación da 401, avisa y navega una sola vez', async () => {
    await conSesion('tok-viejo');
    const a = firstValueFrom(http.get(`${API}/api/a`));
    const b = firstValueFrom(http.get(`${API}/api/b`));
    a.catch(() => undefined);
    b.catch(() => undefined);
    backend.expectOne(`${API}/api/a`).flush(null, NO_AUTORIZADO);
    backend.expectOne(`${API}/api/b`).flush(null, NO_AUTORIZADO);
    backend.expectOne(`${AUTH}/renovar`).flush(PROBLEMA_SESION_EXPIRADA, NO_AUTORIZADO);
    await vi.waitFor(() =>
      backend.expectOne(`${AUTH}/renovar`).flush(PROBLEMA_SESION_EXPIRADA, NO_AUTORIZADO),
    );

    await expect(a).rejects.toMatchObject({ status: 401 });
    await expect(b).rejects.toMatchObject({ status: 401 });
    expect(avisos.mostrar).toHaveBeenCalledTimes(1);
    expect(router.navigate).toHaveBeenCalledTimes(1);
  });

  it('no reintenta más de una vez si el reintento también da 401', async () => {
    await conSesion('tok-viejo');
    const respuesta = firstValueFrom(http.get(`${API}/api/yo`));
    backend.expectOne(`${API}/api/yo`).flush(null, NO_AUTORIZADO);
    backend.expectOne(`${AUTH}/renovar`).flush(sesionPrueba('tok-nuevo'));
    await vi.waitFor(() => backend.expectOne(`${API}/api/yo`).flush(null, NO_AUTORIZADO));

    await expect(respuesta).rejects.toMatchObject({ status: 401 });
    backend.expectNone(`${AUTH}/renovar`);
    expect(sesion.estaAutenticado()).toBe(false);
    expect(router.navigate).toHaveBeenCalledWith([RUTA_LOGIN], expect.anything());
  });

  it('un 401 de login no intenta renovar', () => {
    http.post(`${AUTH}/login`, {}).subscribe({ error: () => undefined });
    backend.expectOne(`${AUTH}/login`).flush(null, NO_AUTORIZADO);
    backend.expectNone(`${AUTH}/renovar`);
  });

  it('avisa "No tienes permiso" ante un 403', async () => {
    await conSesion('tok-1');
    const respuesta = firstValueFrom(http.get(`${API}/api/admin/algo`));
    backend
      .expectOne(`${API}/api/admin/algo`)
      .flush(null, { status: 403, statusText: 'Forbidden' });
    await expect(respuesta).rejects.toMatchObject({ status: 403 });
    expect(avisos.mostrar).toHaveBeenCalledWith('No tienes permiso para realizar esta acción.');
  });

  it('avisa un error genérico ante un 500', async () => {
    await conSesion('tok-1');
    const respuesta = firstValueFrom(http.get(`${API}/api/yo`));
    backend.expectOne(`${API}/api/yo`).flush(null, { status: 500, statusText: 'Server Error' });
    await expect(respuesta).rejects.toMatchObject({ status: 500 });
    expect(avisos.mostrar).toHaveBeenCalledWith('Ocurrió un error inesperado. Intenta de nuevo.');
  });

  it.each([
    [500, 'Server Error'],
    [403, 'Forbidden'],
    [0, 'Unknown Error'],
  ])('no avisa ante un %i si la página muestra el error (ERROR_EN_PAGINA)', async (status, statusText) => {
    await conSesion('tok-1');
    const context = new HttpContext().set(ERROR_EN_PAGINA, true);
    const respuesta = firstValueFrom(http.get(`${API}/api/yo`, { context }));
    backend.expectOne(`${API}/api/yo`).flush(null, { status, statusText });
    await expect(respuesta).rejects.toMatchObject({ status });
    expect(avisos.mostrar).not.toHaveBeenCalled();
  });

  it('con ERROR_EN_PAGINA sigue renovando ante un 401', async () => {
    await conSesion('tok-viejo');
    const context = new HttpContext().set(ERROR_EN_PAGINA, true);
    const respuesta = firstValueFrom(http.get<{ ok: boolean }>(`${API}/api/yo`, { context }));
    backend.expectOne(`${API}/api/yo`).flush(PROBLEMA_SESION_EXPIRADA, NO_AUTORIZADO);
    backend.expectOne(`${AUTH}/renovar`).flush(sesionPrueba('tok-nuevo'));
    await vi.waitFor(() => {
      const reintento = backend.expectOne(`${API}/api/yo`);
      expect(reintento.request.headers.get('Authorization')).toBe('Bearer tok-nuevo');
      reintento.flush({ ok: true });
    });
    expect(await respuesta).toEqual({ ok: true });
  });
});
