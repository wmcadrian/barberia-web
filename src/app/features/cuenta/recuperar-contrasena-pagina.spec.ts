import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatInputHarness } from '@angular/material/input/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { Avisos } from '../../core/avisos/avisos';
import { MENSAJE_SIN_CONEXION } from '../../core/api/errores';
import { autenticacionInterceptor } from '../../core/sesion/autenticacion-interceptor';
import { RecuperarContrasenaPagina } from './recuperar-contrasena-pagina';

const RECUPERAR = `${environment.apiUrl}/api/publico/auth/recuperar-contrasena`;
const MENSAJE_202 =
  'Si el correo pertenece a una cuenta, te enviamos un enlace para restablecer tu contraseña. Revisa tu bandeja de entrada y la carpeta de spam.';
const DETALLE_429 =
  'Demasiadas solicitudes para recuperar la contraseña. Inténtalo de nuevo más tarde.';

describe('RecuperarContrasenaPagina', () => {
  let fixture: ComponentFixture<RecuperarContrasenaPagina>;
  let loader: HarnessLoader;
  let http: HttpTestingController;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [RecuperarContrasenaPagina],
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([autenticacionInterceptor])),
        provideHttpClientTesting(),
        { provide: Avisos, useValue: { mostrar: vi.fn() } },
      ],
    });
    fixture = TestBed.createComponent(RecuperarContrasenaPagina);
    loader = TestbedHarnessEnvironment.loader(fixture);
    http = TestBed.inject(HttpTestingController);
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  const raiz = () => fixture.nativeElement as HTMLElement;
  const texto = () => raiz().textContent ?? '';
  const alerta = () => raiz().querySelector('[role="alert"]')?.textContent?.trim();
  const estado = () => raiz().querySelector('[role="status"]');

  async function escribirCorreo(email: string): Promise<void> {
    await (
      await loader.getHarness(MatInputHarness.with({ selector: '[type="email"]' }))
    ).setValue(email);
  }

  async function enviar(): Promise<void> {
    await (await loader.getHarness(MatButtonHarness.with({ text: 'Enviar enlace' }))).click();
  }

  it('muestra el formulario de correo y el enlace para volver al login', () => {
    expect(texto()).toContain('¿Olvidaste tu contraseña?');
    expect(texto()).toContain('Correo');
    const enlace = raiz().querySelector('a[href="/cuenta/login"]');
    expect(enlace?.textContent).toContain('Volver a iniciar sesión');
  });

  it('no envía y pide el correo si está vacío', async () => {
    await enviar();
    await fixture.whenStable();
    expect(texto()).toContain('Ingresa tu correo');
    http.expectNone(RECUPERAR);
  });

  it('valida el formato del correo', async () => {
    await escribirCorreo('no-es-correo');
    await enviar();
    await fixture.whenStable();
    expect(texto()).toContain('Ingresa un correo válido');
    http.expectNone(RECUPERAR);
  });

  it('no envía un correo de más de 254 caracteres', async () => {
    // 257 caracteres con formato válido (partes de hasta 60).
    const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((letra) => letra.repeat(60));
    await escribirCorreo(`${a}@${b}.${c}.${d}.${'e'.repeat(10)}.pe`);
    await enviar();
    await fixture.whenStable();
    expect(texto()).toContain('Máximo 254 caracteres');
    http.expectNone(RECUPERAR);
  });

  it('envía el correo sin espacios y muestra el mensaje del servidor, que no revela si existe', async () => {
    await escribirCorreo('  ana@correo.pe ');
    await enviar();
    const req = http.expectOne(RECUPERAR);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ email: 'ana@correo.pe' });
    req.flush({ mensaje: MENSAJE_202 }, { status: 202, statusText: 'Accepted' });
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(estado()?.textContent?.trim()).toBe(MENSAJE_202);
    });
    // El formulario desaparece y el foco pasa al mensaje.
    expect(raiz().querySelector('form')).toBeNull();
    expect(document.activeElement).toBe(estado());
  });

  it('muestra el detail si hay demasiadas solicitudes (429)', async () => {
    await escribirCorreo('ana@correo.pe');
    await enviar();
    http
      .expectOne(RECUPERAR)
      .flush(
        { status: 429, detail: DETALLE_429 },
        { status: 429, statusText: 'Too Many Requests', headers: { 'Retry-After': '3600' } },
      );
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(alerta()).toBe(DETALLE_429);
    });
    expect(raiz().querySelector('form')).not.toBeNull();
  });

  it('marca el correo con el error de validación del servidor (400)', async () => {
    await escribirCorreo('ana@correo.pe');
    await enviar();
    http.expectOne(RECUPERAR).flush(
      {
        status: 400,
        detail: 'Revisa los datos enviados. email: debe ser un correo válido',
        errores: [{ campo: 'email', mensaje: 'debe ser un correo válido' }],
      },
      { status: 400, statusText: 'Bad Request' },
    );
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(alerta()).toBe('Revisa los campos marcados.');
    });
    expect(texto()).toContain('Debe ser un correo válido');
  });

  it('avisa si no hay conexión', async () => {
    await escribirCorreo('ana@correo.pe');
    await enviar();
    http.expectOne(RECUPERAR).error(new ProgressEvent('error'), { status: 0 });
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(alerta()).toBe(MENSAJE_SIN_CONEXION);
    });
  });
});
