import { Location } from '@angular/common';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatInputHarness } from '@angular/material/input/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { environment } from '../../../environments/environment';
import { Avisos } from '../../core/avisos/avisos';
import { mensajeMaximoBytes } from '../../core/api/validadores';
import { autenticacionInterceptor } from '../../core/sesion/autenticacion-interceptor';
import { SesionService } from '../../core/sesion/sesion-service';
import {
  MENSAJE_ENLACE_INVALIDO,
  RestablecerContrasenaPagina,
  tokenDelFragmento,
} from './restablecer-contrasena-pagina';

const RESTABLECER = `${environment.apiUrl}/api/publico/auth/restablecer-contrasena`;
const TOKEN = 'AbCdEfGhIjKlMnOpQrStUvWxYz0123456789-_abcde';
const DETALLE_429 =
  'Demasiadas solicitudes para recuperar la contraseña. Inténtalo de nuevo más tarde.';

@Component({ template: 'Pantalla de login' })
class LoginFalso {}

describe('tokenDelFragmento', () => {
  it('lee el token del fragmento', () => {
    expect(tokenDelFragmento(`token=${TOKEN}`)).toBe(TOKEN);
  });

  it('devuelve null si no hay token', () => {
    expect(tokenDelFragmento(null)).toBeNull();
    expect(tokenDelFragmento('')).toBeNull();
    expect(tokenDelFragmento('token=')).toBeNull();
    expect(tokenDelFragmento('otro=1')).toBeNull();
  });

  it('rechaza tokens que no tienen el formato del backend', () => {
    expect(tokenDelFragmento(`token=${TOKEN.slice(0, 42)}`)).toBeNull();
    expect(tokenDelFragmento(`token=${TOKEN}x`)).toBeNull();
    expect(tokenDelFragmento(`token=${TOKEN.slice(0, 42)}=`)).toBeNull();
    expect(tokenDelFragmento(`token=${TOKEN.slice(0, 42)}+`)).toBeNull();
    expect(tokenDelFragmento(`token=${TOKEN.slice(0, 42)}%2F`)).toBeNull();
  });
});

describe('RestablecerContrasenaPagina', () => {
  let harness: RouterTestingHarness;
  let loader: HarnessLoader;
  let http: HttpTestingController;
  let sesion: SesionService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'restablecer-contrasena', component: RestablecerContrasenaPagina },
          { path: 'cuenta/login', component: LoginFalso },
        ]),
        provideHttpClient(withInterceptors([autenticacionInterceptor])),
        provideHttpClientTesting(),
        { provide: Avisos, useValue: { mostrar: vi.fn() } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    sesion = TestBed.inject(SesionService);
  });

  afterEach(() => http.verify());

  async function abrir(url: string): Promise<void> {
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url, RestablecerContrasenaPagina);
    loader = TestbedHarnessEnvironment.loader(harness.fixture);
    await harness.fixture.whenStable();
  }

  const raiz = () => harness.routeNativeElement as HTMLElement;
  const texto = () => raiz().textContent ?? '';
  const alerta = () => raiz().querySelector('[role="alert"]')?.textContent?.trim();

  async function completar(contrasena: string, confirmacion = contrasena): Promise<void> {
    const campos = await loader.getAllHarnesses(MatInputHarness);
    await campos[0].setValue(contrasena);
    await campos[1].setValue(confirmacion);
  }

  async function guardar(): Promise<void> {
    await (await loader.getHarness(MatButtonHarness.with({ text: 'Guardar contraseña' }))).click();
  }

  it('lee el token del fragmento y lo quita de la URL', async () => {
    await abrir(`/restablecer-contrasena#token=${TOKEN}`);
    expect(TestBed.inject(Location).path(true)).toBe('/restablecer-contrasena');
    expect(texto()).toContain('Nueva contraseña');
    expect(texto()).toContain('Confirmar contraseña');
  });

  it('sin token muestra el error y el enlace para pedir uno nuevo', async () => {
    await abrir('/restablecer-contrasena');
    expect(alerta()).toBe(MENSAJE_ENLACE_INVALIDO);
    expect(raiz().querySelector('form')).toBeNull();
    const enlace = raiz().querySelector('a[href="/cuenta/recuperar-contrasena"]');
    expect(enlace?.textContent).toContain('Solicitar un enlace nuevo');
  });

  it('con un token mal formado muestra el enlace inválido sin llamar al backend', async () => {
    await abrir('/restablecer-contrasena#token=corto');
    expect(alerta()).toBe(MENSAJE_ENLACE_INVALIDO);
    expect(raiz().querySelector('form')).toBeNull();
    expect(raiz().querySelector('a[href="/cuenta/recuperar-contrasena"]')).not.toBeNull();
    expect(TestBed.inject(Location).path(true)).toBe('/restablecer-contrasena');
    http.expectNone(RESTABLECER);
  });

  it('enlaza "Volver a iniciar sesión" al login', async () => {
    await abrir(`/restablecer-contrasena#token=${TOKEN}`);
    const enlace = raiz().querySelector('a[href="/cuenta/login"]');
    expect(enlace?.textContent).toContain('Volver a iniciar sesión');
  });

  it('pide la contraseña y su confirmación', async () => {
    await abrir(`/restablecer-contrasena#token=${TOKEN}`);
    await guardar();
    await harness.fixture.whenStable();
    expect(texto()).toContain('Ingresa una contraseña');
    expect(texto()).toContain('Confirma tu contraseña');
    http.expectNone(RESTABLECER);
  });

  it('no envía si la contraseña tiene menos de 8 caracteres', async () => {
    await abrir(`/restablecer-contrasena#token=${TOKEN}`);
    await completar('corta12');
    await guardar();
    await harness.fixture.whenStable();
    expect(texto()).toContain('Debe tener entre 8 y 72 caracteres');
    http.expectNone(RESTABLECER);
  });

  it('no envía si la contraseña tiene más de 72 caracteres', async () => {
    await abrir(`/restablecer-contrasena#token=${TOKEN}`);
    await completar('x'.repeat(73));
    await guardar();
    await harness.fixture.whenStable();
    expect(texto()).toContain('Debe tener entre 8 y 72 caracteres');
    http.expectNone(RESTABLECER);
  });

  it('no envía una contraseña que pasa de 72 bytes', async () => {
    await abrir(`/restablecer-contrasena#token=${TOKEN}`);
    await completar('ñ'.repeat(40));
    await guardar();
    await harness.fixture.whenStable();
    expect(texto()).toContain(mensajeMaximoBytes(72));
    http.expectNone(RESTABLECER);
  });

  it('no envía si las contraseñas no coinciden', async () => {
    await abrir(`/restablecer-contrasena#token=${TOKEN}`);
    await completar('secreta123', 'secreta124');
    await guardar();
    await harness.fixture.whenStable();
    expect(texto()).toContain('Las contraseñas no coinciden');
    http.expectNone(RESTABLECER);
  });

  it('restablece, limpia la sesión local y lleva al login con el aviso de éxito', async () => {
    await abrir(`/restablecer-contrasena#token=${TOKEN}`);
    const limpiar = vi.spyOn(sesion, 'limpiar');
    await completar('nueva-clave-1');
    await guardar();
    const req = http.expectOne(RESTABLECER);
    expect(req.request.method).toBe('POST');
    expect(req.request.withCredentials).toBe(true);
    expect(req.request.body).toEqual({ token: TOKEN, contrasena: 'nueva-clave-1' });
    req.flush(null, { status: 204, statusText: 'No Content' });
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/cuenta/login?restablecida=1'));
    expect(limpiar).toHaveBeenCalled();
    expect(sesion.estaAutenticado()).toBe(false);
  });

  it('si el enlace venció o ya se usó (400 sin errores) muestra el aviso fijo, no el detail', async () => {
    await abrir(`/restablecer-contrasena#token=${TOKEN}`);
    await completar('nueva-clave-1');
    await guardar();
    http
      .expectOne(RESTABLECER)
      .flush(
        { status: 400, detail: 'Detalle técnico del servidor' },
        { status: 400, statusText: 'Bad Request' },
      );
    await vi.waitFor(() => {
      harness.fixture.detectChanges();
      expect(alerta()).toBe(MENSAJE_ENLACE_INVALIDO);
    });
    expect(raiz().querySelector('form')).toBeNull();
    expect(raiz().querySelector('a[href="/cuenta/recuperar-contrasena"]')).not.toBeNull();
    expect(document.activeElement).toBe(raiz().querySelector('[role="alert"]'));
  });

  it('un 400 con error en el campo token muestra el enlace inválido, no el detail', async () => {
    await abrir(`/restablecer-contrasena#token=${TOKEN}`);
    await completar('nueva-clave-1');
    await guardar();
    http.expectOne(RESTABLECER).flush(
      {
        status: 400,
        detail: 'Revisa los datos enviados. token: tamaño inválido',
        errores: [{ campo: 'token', mensaje: 'tamaño inválido' }],
      },
      { status: 400, statusText: 'Bad Request' },
    );
    await vi.waitFor(() => {
      harness.fixture.detectChanges();
      expect(alerta()).toBe(MENSAJE_ENLACE_INVALIDO);
    });
    expect(texto()).not.toContain('tamaño inválido');
    expect(raiz().querySelector('form')).toBeNull();
    expect(raiz().querySelector('a[href="/cuenta/recuperar-contrasena"]')).not.toBeNull();
  });

  it('marca la contraseña con el error de validación del servidor (400 con errores)', async () => {
    await abrir(`/restablecer-contrasena#token=${TOKEN}`);
    await completar('nueva-clave-1');
    await guardar();
    http.expectOne(RESTABLECER).flush(
      {
        status: 400,
        detail: 'Revisa los datos enviados. contrasena: debe tener entre 8 y 72 caracteres',
        errores: [{ campo: 'contrasena', mensaje: 'debe tener entre 8 y 72 caracteres' }],
      },
      { status: 400, statusText: 'Bad Request' },
    );
    await vi.waitFor(() => {
      harness.fixture.detectChanges();
      expect(alerta()).toBe('Revisa los campos marcados.');
    });
    expect(texto()).toContain('Debe tener entre 8 y 72 caracteres');
    expect(raiz().querySelector('form')).not.toBeNull();
  });

  it('muestra el detail si hay demasiadas solicitudes (429) y deja reintentar', async () => {
    await abrir(`/restablecer-contrasena#token=${TOKEN}`);
    await completar('nueva-clave-1');
    await guardar();
    http
      .expectOne(RESTABLECER)
      .flush(
        { status: 429, detail: DETALLE_429 },
        { status: 429, statusText: 'Too Many Requests', headers: { 'Retry-After': '600' } },
      );
    await vi.waitFor(() => {
      harness.fixture.detectChanges();
      expect(alerta()).toBe(DETALLE_429);
    });
    expect(raiz().querySelector('form')).not.toBeNull();
  });
});
