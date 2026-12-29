import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatInputHarness } from '@angular/material/input/testing';
import { provideRouter, Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { Avisos } from '../../core/avisos/avisos';
import { autenticacionInterceptor } from '../../core/sesion/autenticacion-interceptor';
import { mensajeMaximoBytes } from '../../core/api/validadores';
import { CUERPO_INVALIDO, sesionPrueba } from '../../testing/datos-prueba';
import { SesionService } from '../../core/sesion/sesion-service';
import { LoginPagina } from './login-pagina';
import { PARAM_CONTRASENA_RESTABLECIDA } from './rutas-cuenta';

const LOGIN = `${environment.apiUrl}/api/publico/auth/login`;

describe('LoginPagina', () => {
  let fixture: ComponentFixture<LoginPagina>;
  let loader: HarnessLoader;
  let http: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [LoginPagina],
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([autenticacionInterceptor])),
        provideHttpClientTesting(),
        { provide: Avisos, useValue: { mostrar: vi.fn() } },
      ],
    });
    fixture = TestBed.createComponent(LoginPagina);
    loader = TestbedHarnessEnvironment.loader(fixture);
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const alerta = () =>
    (fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent?.trim();

  async function completar(email: string, contrasena: string): Promise<void> {
    await (
      await loader.getHarness(MatInputHarness.with({ selector: '[type="email"]' }))
    ).setValue(email);
    await (
      await loader.getHarness(MatInputHarness.with({ selector: '[type="password"]' }))
    ).setValue(contrasena);
  }

  async function ingresar(): Promise<void> {
    await (await loader.getHarness(MatButtonHarness.with({ text: 'Ingresar' }))).click();
  }

  it('muestra los campos de correo y contraseña y el enlace para crear cuenta', async () => {
    expect(texto()).toContain('Iniciar sesión');
    expect(texto()).toContain('Correo');
    expect(texto()).toContain('Contraseña');
    const enlace = (fixture.nativeElement as HTMLElement).querySelector(
      'a[href="/cuenta/registro"]',
    );
    expect(enlace?.textContent).toContain('Crear cuenta');
  });

  it('enlaza a la pantalla para recuperar la contraseña', () => {
    const enlace = (fixture.nativeElement as HTMLElement).querySelector(
      'a[href="/cuenta/recuperar-contrasena"]',
    );
    expect(enlace?.textContent).toContain('¿Olvidaste tu contraseña?');
  });

  it('no muestra el aviso de contraseña restablecida si no viene el parámetro', () => {
    expect((fixture.nativeElement as HTMLElement).querySelector('[role="status"]')).toBeNull();
  });

  it('muestra el aviso de éxito al llegar tras restablecer la contraseña', async () => {
    fixture.componentRef.setInput(PARAM_CONTRASENA_RESTABLECIDA, '1');
    await fixture.whenStable();
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[role="status"]')?.textContent?.trim(),
    ).toBe('Tu contraseña se cambió. Inicia sesión con tu nueva contraseña.');
  });

  it('no envía y muestra errores si los campos están vacíos', async () => {
    await ingresar();
    await fixture.whenStable();
    expect(texto()).toContain('Ingresa tu correo');
    expect(texto()).toContain('Ingresa tu contraseña');
    http.expectNone(LOGIN);
  });

  it('valida el formato del correo', async () => {
    await completar('no-es-correo', 'secreta123');
    await ingresar();
    await fixture.whenStable();
    expect(texto()).toContain('Ingresa un correo válido');
    http.expectNone(LOGIN);
  });

  it('inicia sesión y va a Inicio', async () => {
    await completar(' ana@correo.pe ', 'secreta123');
    await ingresar();
    const req = http.expectOne(LOGIN);
    expect(req.request.body).toEqual({ email: 'ana@correo.pe', contrasena: 'secreta123' });
    req.flush(sesionPrueba('tok-1'));
    await vi.waitFor(() => expect(router.navigateByUrl).toHaveBeenCalledWith('/inicio'));
    expect(TestBed.inject(SesionService).estaAutenticado()).toBe(true);
  });

  it('vuelve a la ruta de returnUrl si es interna', async () => {
    fixture.componentRef.setInput('returnUrl', '/barbero/agenda');
    await completar('ana@correo.pe', 'secreta123');
    await ingresar();
    http.expectOne(LOGIN).flush(sesionPrueba('tok-1'));
    await vi.waitFor(() => expect(router.navigateByUrl).toHaveBeenCalledWith('/barbero/agenda'));
  });

  it('ignora un returnUrl hacia otro sitio', async () => {
    fixture.componentRef.setInput('returnUrl', '//sitio-malo.com');
    await completar('ana@correo.pe', 'secreta123');
    await ingresar();
    http.expectOne(LOGIN).flush(sesionPrueba('tok-1'));
    await vi.waitFor(() => expect(router.navigateByUrl).toHaveBeenCalledWith('/inicio'));
  });

  it('muestra el error del servidor si las credenciales son incorrectas', async () => {
    await completar('ana@correo.pe', 'mala-clave');
    await ingresar();
    http
      .expectOne(LOGIN)
      .flush(
        { status: 401, title: 'Unauthorized', detail: 'Correo o contraseña incorrectos' },
        { status: 401, statusText: 'Unauthorized' },
      );
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(alerta()).toBe('Correo o contraseña incorrectos');
    });
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('muestra el mensaje del servidor si hay demasiados intentos (429)', async () => {
    await completar('ana@correo.pe', 'mala-clave');
    await ingresar();
    http.expectOne(LOGIN).flush(
      {
        status: 429,
        detail:
          'Demasiados intentos de inicio de sesión. Espera unos minutos e inténtalo de nuevo.',
      },
      { status: 429, statusText: 'Too Many Requests', headers: { 'Retry-After': '900' } },
    );
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(alerta()).toBe(
        'Demasiados intentos de inicio de sesión. Espera unos minutos e inténtalo de nuevo.',
      );
    });
  });

  it('marca cada campo con su error de validación del servidor (400) y un mensaje general corto', async () => {
    await completar('ana@correo.pe', 'secreta123');
    await ingresar();
    http.expectOne(LOGIN).flush(
      {
        status: 400,
        title: 'Bad Request',
        detail: 'Revisa los datos enviados. email: debe ser un correo válido',
        errores: [
          { campo: 'email', mensaje: 'debe ser un correo válido' },
          { campo: null, mensaje: 'error general' },
        ],
      },
      { status: 400, statusText: 'Bad Request' },
    );
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(alerta()).toBe('Revisa los campos marcados.');
    });
    const campoEmail = await loader.getHarness(
      MatInputHarness.with({ selector: '[type="email"]' }),
    );
    expect(await (await campoEmail.host()).getAttribute('aria-invalid')).toBe('true');
    expect(texto()).toContain('Debe ser un correo válido');

    // Al corregir el campo se puede volver a enviar.
    await campoEmail.setValue('ana2@correo.pe');
    await ingresar();
    http.expectOne(LOGIN).flush(sesionPrueba('tok-1'));
    await vi.waitFor(() => expect(router.navigateByUrl).toHaveBeenCalledWith('/inicio'));
  });

  it('muestra solo el detail si el 400 no trae errores por campo', async () => {
    await completar('ana@correo.pe', 'secreta123');
    await ingresar();
    http
      .expectOne(LOGIN)
      .flush({ status: 400, detail: CUERPO_INVALIDO }, { status: 400, statusText: 'Bad Request' });
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(alerta()).toBe(CUERPO_INVALIDO);
    });
  });

  it('no envía una contraseña de 72 caracteres o menos que pasa de 72 bytes', async () => {
    // 40 caracteres, 80 bytes en UTF-8.
    await completar('ana@correo.pe', 'ñ'.repeat(40));
    await ingresar();
    await fixture.whenStable();
    expect(texto()).toContain(mensajeMaximoBytes(72));
    http.expectNone(LOGIN);
  });

  it('acepta una contraseña con tildes de hasta 72 bytes', async () => {
    // 36 caracteres, 72 bytes.
    await completar('ana@correo.pe', 'ñ'.repeat(36));
    await ingresar();
    http.expectOne(LOGIN).flush(sesionPrueba('tok-1'));
    await vi.waitFor(() => expect(router.navigateByUrl).toHaveBeenCalledWith('/inicio'));
  });

  it('no envía una contraseña de más de 72 caracteres', async () => {
    await completar('ana@correo.pe', 'x'.repeat(73));
    await ingresar();
    await fixture.whenStable();
    expect(texto()).toContain('Máximo 72 caracteres');
    http.expectNone(LOGIN);
  });
});
