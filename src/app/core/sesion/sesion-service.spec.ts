import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Avisos } from '../avisos/avisos';
import { autenticacionInterceptor } from './autenticacion-interceptor';
import { BloqueoEntrePestanas } from './bloqueo-entre-pestanas';
import { PROBLEMA_SESION_EXPIRADA, sesionPrueba, USUARIO_PRUEBA } from '../../testing/datos-prueba';
import {
  BLOQUEO_RENOVACION,
  MARGEN_RENOVACION_MS,
  TIEMPO_MAXIMO_RENOVACION_MS,
  RUTA_LOGIN,
  SesionService,
} from './sesion-service';

const NO_AUTORIZADO = { status: 401, statusText: 'Unauthorized' };
const AUTH = `${environment.apiUrl}/api/publico/auth`;

describe('SesionService', () => {
  let sesion: SesionService;
  let http: HttpTestingController;
  let router: Router;
  let avisos: { mostrar: ReturnType<typeof vi.fn> };
  let bloqueo: { ejecutar: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    avisos = { mostrar: vi.fn() };
    bloqueo = { ejecutar: vi.fn((_nombre: string, tarea: () => Promise<unknown>) => tarea()) };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([autenticacionInterceptor])),
        provideHttpClientTesting(),
        { provide: Avisos, useValue: avisos },
        { provide: BloqueoEntrePestanas, useValue: bloqueo },
      ],
    });
    sesion = TestBed.inject(SesionService);
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
  });

  /** El backend responde 401 a la renovación y al único reintento. */
  async function rechazarRenovacionDosVeces(): Promise<void> {
    http.expectOne(`${AUTH}/renovar`).flush(PROBLEMA_SESION_EXPIRADA, NO_AUTORIZADO);
    await vi.waitFor(() =>
      http.expectOne(`${AUTH}/renovar`).flush(PROBLEMA_SESION_EXPIRADA, NO_AUTORIZADO),
    );
  }

  async function conSesion(token = 'tok-1'): Promise<void> {
    const login = firstValueFrom(sesion.iniciarSesion({ email: 'a@b.pe', contrasena: 'x' }));
    http.expectOne(`${AUTH}/login`).flush(sesionPrueba(token));
    await login;
  }

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
  });

  it('empieza sin sesión', () => {
    expect(sesion.estaAutenticado()).toBe(false);
    expect(sesion.usuario()).toBeNull();
  });

  it('inicia sesión con POST /login con credenciales y guarda token y usuario en memoria', async () => {
    const resultado = firstValueFrom(
      sesion.iniciarSesion({ email: 'ana@correo.pe', contrasena: 'secreta123' }),
    );
    const req = http.expectOne(`${AUTH}/login`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ email: 'ana@correo.pe', contrasena: 'secreta123' });
    expect(req.request.withCredentials).toBe(true);
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush(sesionPrueba('tok-1'));

    expect(await resultado).toEqual(USUARIO_PRUEBA);
    expect(sesion.token()).toBe('tok-1');
    expect(sesion.estaAutenticado()).toBe(true);
    expect(sesion.tieneRol('CLIENTE')).toBe(true);
    expect(sesion.tieneRol('ADMIN')).toBe(false);
  });

  it('no guarda el token en localStorage ni sessionStorage', async () => {
    const resultado = firstValueFrom(sesion.iniciarSesion({ email: 'a@b.pe', contrasena: 'x' }));
    http.expectOne(`${AUTH}/login`).flush(sesionPrueba('tok-secreto'));
    await resultado;
    const almacenado = JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage });
    expect(almacenado).not.toContain('tok-secreto');
  });

  it('el registro envía los datos a POST /registro e inicia sesión', async () => {
    const datos = {
      nombre: 'Ana',
      email: 'ana@correo.pe',
      telefono: '987654321',
      contrasena: 'secreta123',
      fechaNacimiento: null,
      aceptaPrivacidad: true,
      aceptaMarketing: false,
    };
    const resultado = firstValueFrom(sesion.registrarse(datos));
    const req = http.expectOne(`${AUTH}/registro`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(datos);
    expect(req.request.withCredentials).toBe(true);
    req.flush(sesionPrueba('tok-reg'), { status: 201, statusText: 'Created' });
    await resultado;
    expect(sesion.token()).toBe('tok-reg');
  });

  it('comparte una sola renovación aunque se pida varias veces a la vez', async () => {
    const a = firstValueFrom(sesion.renovar());
    const b = firstValueFrom(sesion.renovar());
    const c = firstValueFrom(sesion.restaurar());

    const req = http.expectOne(`${AUTH}/renovar`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBeNull();
    expect(req.request.withCredentials).toBe(true);
    req.flush(sesionPrueba('tok-nuevo'));

    expect(await a).toBe('tok-nuevo');
    expect(await b).toBe('tok-nuevo');
    await c;
    expect(bloqueo.ejecutar).toHaveBeenCalledTimes(1);
    expect(bloqueo.ejecutar).toHaveBeenCalledWith(BLOQUEO_RENOVACION, expect.any(Function));
    expect(sesion.token()).toBe('tok-nuevo');
  });

  it('terminada una renovación, la siguiente hace una petición nueva', async () => {
    const primera = firstValueFrom(sesion.renovar());
    http.expectOne(`${AUTH}/renovar`).flush(sesionPrueba('tok-1'));
    await primera;
    const segunda = firstValueFrom(sesion.renovar());
    http.expectOne(`${AUTH}/renovar`).flush(sesionPrueba('tok-2'));
    expect(await segunda).toBe('tok-2');
  });

  it('si la renovación responde 401, limpia la sesión y propaga el error', async () => {
    const login = firstValueFrom(sesion.iniciarSesion({ email: 'a@b.pe', contrasena: 'x' }));
    http.expectOne(`${AUTH}/login`).flush(sesionPrueba('tok-1'));
    await login;

    const renovacion = firstValueFrom(sesion.renovar());
    renovacion.catch(() => undefined);
    await rechazarRenovacionDosVeces();
    await expect(renovacion).rejects.toMatchObject({ status: 401 });
    expect(sesion.estaAutenticado()).toBe(false);
  });

  it('ante un 401 de renovación (periodo de gracia) reintenta una vez tras el bloqueo y recupera la sesión', async () => {
    await conSesion();
    bloqueo.ejecutar.mockClear();
    const renovacion = firstValueFrom(sesion.renovar());
    http.expectOne(`${AUTH}/renovar`).flush(PROBLEMA_SESION_EXPIRADA, NO_AUTORIZADO);
    await vi.waitFor(() => http.expectOne(`${AUTH}/renovar`).flush(sesionPrueba('tok-2')));

    expect(await renovacion).toBe('tok-2');
    expect(sesion.estaAutenticado()).toBe(true);
    expect(bloqueo.ejecutar).toHaveBeenCalledTimes(2);
  });

  it('el reintento de la renovación es único aunque haya varios interesados', async () => {
    await conSesion();
    bloqueo.ejecutar.mockClear();
    const a = firstValueFrom(sesion.renovar());
    a.catch(() => undefined);
    const b = firstValueFrom(sesion.restaurar());
    await rechazarRenovacionDosVeces();
    await expect(a).rejects.toMatchObject({ status: 401 });
    await b;
    http.expectNone(`${AUTH}/renovar`);
    expect(bloqueo.ejecutar).toHaveBeenCalledTimes(2);
  });

  it('restaurar sin sesión (visita anónima) hace una sola llamada y no falla ante un 401', async () => {
    const restaurada = firstValueFrom(sesion.restaurar());
    http.expectOne(`${AUTH}/renovar`).flush(PROBLEMA_SESION_EXPIRADA, NO_AUTORIZADO);
    await expect(restaurada).resolves.toBeUndefined();
    http.expectNone(`${AUTH}/renovar`);
    expect(sesion.estaAutenticado()).toBe(false);
  });

  it('la renovación se corta si el servidor no responde a tiempo', async () => {
    vi.useFakeTimers();
    const restaurada = firstValueFrom(sesion.restaurar());
    const req = http.expectOne(`${AUTH}/renovar`);
    await vi.advanceTimersByTimeAsync(TIEMPO_MAXIMO_RENOVACION_MS + 1);
    await expect(restaurada).resolves.toBeUndefined();
    expect(req.cancelled).toBe(true);
    // Una renovación posterior hace una petición nueva (la anterior ya no está "en curso").
    sesion.renovar().subscribe({ error: () => undefined });
    http.expectOne(`${AUTH}/renovar`).flush(sesionPrueba('tok-2'));
  });

  it('sesionExpirada avisa y navega una sola vez aunque se llame varias veces', async () => {
    await conSesion();
    sesion.sesionExpirada();
    sesion.sesionExpirada();
    expect(avisos.mostrar).toHaveBeenCalledTimes(1);
    expect(router.navigate).toHaveBeenCalledTimes(1);

    // Con una sesión nueva vuelve a avisar.
    await conSesion('tok-2');
    sesion.sesionExpirada();
    expect(avisos.mostrar).toHaveBeenCalledTimes(2);
  });

  it('renueva sola un poco antes de que venza el token', async () => {
    vi.useFakeTimers();
    const login = firstValueFrom(sesion.iniciarSesion({ email: 'a@b.pe', contrasena: 'x' }));
    http.expectOne(`${AUTH}/login`).flush(sesionPrueba('tok-1', 15));
    await login;

    vi.advanceTimersByTime(15 * 60_000 - MARGEN_RENOVACION_MS - 1000);
    http.expectNone(`${AUTH}/renovar`);
    vi.advanceTimersByTime(2000);
    http.expectOne(`${AUTH}/renovar`).flush(sesionPrueba('tok-2', 15));
    await vi.waitFor(() => expect(sesion.token()).toBe('tok-2'));
  });

  it('si la renovación programada responde 401, avisa y lleva al login', async () => {
    vi.useFakeTimers();
    const login = firstValueFrom(sesion.iniciarSesion({ email: 'a@b.pe', contrasena: 'x' }));
    http.expectOne(`${AUTH}/login`).flush(sesionPrueba('tok-1', 15));
    await login;

    vi.advanceTimersByTime(15 * 60_000 - MARGEN_RENOVACION_MS + 1);
    await rechazarRenovacionDosVeces();
    await vi.waitFor(() =>
      expect(router.navigate).toHaveBeenCalledWith([RUTA_LOGIN], expect.anything()),
    );
    expect(avisos.mostrar).toHaveBeenCalledWith('Tu sesión expiró. Inicia sesión de nuevo.');
    expect(sesion.estaAutenticado()).toBe(false);
  });

  it('cerrar sesión llama a POST /salir, descarta el token y va al login', async () => {
    const login = firstValueFrom(sesion.iniciarSesion({ email: 'a@b.pe', contrasena: 'x' }));
    http.expectOne(`${AUTH}/login`).flush(sesionPrueba('tok-1'));
    await login;

    const salida = firstValueFrom(sesion.cerrarSesion());
    const req = http.expectOne(`${AUTH}/salir`);
    expect(req.request.method).toBe('POST');
    expect(req.request.withCredentials).toBe(true);
    req.flush(null, { status: 204, statusText: 'No Content' });
    await salida;

    expect(sesion.estaAutenticado()).toBe(false);
    expect(router.navigateByUrl).toHaveBeenCalledWith(RUTA_LOGIN);
  });

  it('cerrar sesión limpia el estado aunque /salir falle', async () => {
    const salida = firstValueFrom(sesion.cerrarSesion());
    http.expectOne(`${AUTH}/salir`).error(new ProgressEvent('error'));
    await salida;
    expect(sesion.estaAutenticado()).toBe(false);
    expect(router.navigateByUrl).toHaveBeenCalledWith(RUTA_LOGIN);
  });
});
