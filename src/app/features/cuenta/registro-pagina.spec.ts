import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatCheckboxHarness } from '@angular/material/checkbox/testing';
import { MatInputHarness } from '@angular/material/input/testing';
import { provideRouter, Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { Avisos } from '../../core/avisos/avisos';
import { autenticacionInterceptor } from '../../core/sesion/autenticacion-interceptor';
import { sesionPrueba } from '../../testing/datos-prueba';
import { SesionService } from '../../core/sesion/sesion-service';
import { mensajeMaximoBytes } from '../../core/api/validadores';
import { RegistroPagina } from './registro-pagina';

const REGISTRO = `${environment.apiUrl}/api/publico/auth/registro`;

interface Datos {
  nombre: string;
  email: string;
  telefono: string;
  contrasena: string;
  fechaNacimiento: string;
  privacidad: boolean;
  marketing: boolean;
}

const VALIDOS: Datos = {
  nombre: 'Ana Pérez',
  email: 'ana@correo.pe',
  telefono: '987654321',
  contrasena: 'secreta123',
  fechaNacimiento: '',
  privacidad: true,
  marketing: false,
};

describe('RegistroPagina', () => {
  let fixture: ComponentFixture<RegistroPagina>;
  let loader: HarnessLoader;
  let http: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [RegistroPagina],
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([autenticacionInterceptor])),
        provideHttpClientTesting(),
        { provide: Avisos, useValue: { mostrar: vi.fn() } },
      ],
    });
    fixture = TestBed.createComponent(RegistroPagina);
    loader = TestbedHarnessEnvironment.loader(fixture);
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  const campo = async (selector: string) => loader.getHarness(MatInputHarness.with({ selector }));

  async function completar(datos: Partial<Datos>): Promise<void> {
    const d = { ...VALIDOS, ...datos };
    await (await campo('[autocomplete="name"]')).setValue(d.nombre);
    await (await campo('[type="email"]')).setValue(d.email);
    await (await campo('[type="tel"]')).setValue(d.telefono);
    await (await campo('[type="password"]')).setValue(d.contrasena);
    await (await campo('[type="date"]')).setValue(d.fechaNacimiento);
    const privacidad = await loader.getHarness(
      MatCheckboxHarness.with({ label: /política de privacidad/ }),
    );
    if (d.privacidad) await privacidad.check();
    const marketing = await loader.getHarness(MatCheckboxHarness.with({ label: /promociones/ }));
    if (d.marketing) await marketing.check();
  }

  async function crearCuenta(): Promise<void> {
    await (await loader.getHarness(MatButtonHarness.with({ text: 'Crear cuenta' }))).click();
    await fixture.whenStable();
  }

  it('muestra los errores de los campos obligatorios', async () => {
    await crearCuenta();
    expect(texto()).toContain('Ingresa tu nombre');
    expect(texto()).toContain('Ingresa tu correo');
    expect(texto()).toContain('Ingresa tu celular');
    expect(texto()).toContain('Ingresa una contraseña');
    expect(texto()).toContain('Debes aceptar la política de privacidad');
    http.expectNone(REGISTRO);
  });

  it.each(['887654321', '98765432', '9876543210', '98765432a'])(
    'rechaza el celular %s',
    async (telefono) => {
      await completar({ telefono });
      await crearCuenta();
      expect(texto()).toContain('Debe ser un celular de 9 dígitos que empieza con 9');
      http.expectNone(REGISTRO);
    },
  );

  it('exige una contraseña de 8 a 72 caracteres', async () => {
    await completar({ contrasena: '1234567' });
    await crearCuenta();
    expect(texto()).toContain('Debe tener entre 8 y 72 caracteres');
    http.expectNone(REGISTRO);

    await (await campo('[type="password"]')).setValue('x'.repeat(73));
    await crearCuenta();
    expect(texto()).toContain('Debe tener entre 8 y 72 caracteres');
    http.expectNone(REGISTRO);
  });

  it('rechaza una contraseña de 72 caracteres o menos que pasa de 72 bytes', async () => {
    // 72 caracteres con una ñ: 73 bytes.
    await completar({ contrasena: 'ñ' + 'x'.repeat(71) });
    await crearCuenta();
    expect(texto()).toContain(mensajeMaximoBytes(72));
    expect(texto()).not.toContain('Debe tener entre 8 y 72 caracteres');
    http.expectNone(REGISTRO);
  });

  it('exige aceptar la política de privacidad', async () => {
    await completar({ privacidad: false });
    await crearCuenta();
    expect(texto()).toContain('Debes aceptar la política de privacidad');
    http.expectNone(REGISTRO);
  });

  it('exige que la fecha de nacimiento sea pasada', async () => {
    await completar({ fechaNacimiento: '2999-01-01' });
    await crearCuenta();
    expect(texto()).toContain('La fecha debe ser anterior a hoy');
    http.expectNone(REGISTRO);
  });

  it('crea la cuenta, inicia sesión y va a Inicio', async () => {
    await completar({ fechaNacimiento: '1995-05-20', marketing: true });
    await crearCuenta();
    const req = http.expectOne(REGISTRO);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      nombre: 'Ana Pérez',
      email: 'ana@correo.pe',
      telefono: '987654321',
      contrasena: 'secreta123',
      fechaNacimiento: '1995-05-20',
      aceptaPrivacidad: true,
      aceptaMarketing: true,
    });
    req.flush(sesionPrueba('tok-1'), { status: 201, statusText: 'Created' });
    await vi.waitFor(() => expect(router.navigateByUrl).toHaveBeenCalledWith('/inicio'));
    expect(TestBed.inject(SesionService).estaAutenticado()).toBe(true);
  });

  it('envía la fecha de nacimiento como null si no se llena', async () => {
    await completar({});
    await crearCuenta();
    const req = http.expectOne(REGISTRO);
    expect(req.request.body.fechaNacimiento).toBeNull();
    expect(req.request.body.aceptaMarketing).toBe(false);
    req.flush(sesionPrueba('tok-1'), { status: 201, statusText: 'Created' });
  });

  it('muestra el error del servidor si el correo ya existe', async () => {
    await completar({});
    await crearCuenta();
    http
      .expectOne(REGISTRO)
      .flush(
        { status: 409, title: 'Conflict', detail: 'Ya existe una cuenta con ese correo' },
        { status: 409, statusText: 'Conflict' },
      );
    await vi.waitFor(() => {
      fixture.detectChanges();
      const alerta = (fixture.nativeElement as HTMLElement).querySelector('p[role="alert"]');
      expect(alerta?.textContent?.trim()).toBe('Ya existe una cuenta con ese correo');
    });
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  const alertaGeneral = () =>
    (fixture.nativeElement as HTMLElement).querySelector('p.error-servidor')?.textContent?.trim();

  it('marca los campos con los errores de validación del servidor (400)', async () => {
    await completar({});
    await crearCuenta();
    http.expectOne(REGISTRO).flush(
      {
        status: 400,
        detail:
          'Revisa los datos enviados. telefono: debe ser un celular de 9 dígitos que empieza con 9',
        errores: [
          { campo: 'telefono', mensaje: 'debe ser un celular de 9 dígitos que empieza con 9' },
          { campo: 'desconocido', mensaje: 'no se muestra en ningún campo' },
        ],
      },
      { status: 400, statusText: 'Bad Request' },
    );
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(alertaGeneral()).toBe('Revisa los campos marcados.');
    });
    const telefono = await campo('[type="tel"]');
    expect(await (await telefono.host()).getAttribute('aria-invalid')).toBe('true');
    expect(texto()).toContain('Debe ser un celular de 9 dígitos que empieza con 9');
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('muestra el mensaje del servidor si hay demasiados registros (429)', async () => {
    await completar({});
    await crearCuenta();
    http.expectOne(REGISTRO).flush(
      {
        status: 429,
        detail: 'Demasiados registros desde tu conexión. Inténtalo de nuevo más tarde.',
      },
      { status: 429, statusText: 'Too Many Requests', headers: { 'Retry-After': '3600' } },
    );
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(alertaGeneral()).toBe(
        'Demasiados registros desde tu conexión. Inténtalo de nuevo más tarde.',
      );
    });
  });

  it('mantiene el detail si ningún error del 400 corresponde a un campo del formulario', async () => {
    await completar({});
    await crearCuenta();
    http.expectOne(REGISTRO).flush(
      {
        status: 400,
        detail: 'Revisa los datos enviados. error de todo el objeto',
        errores: [{ campo: null, mensaje: 'error de todo el objeto' }],
      },
      { status: 400, statusText: 'Bad Request' },
    );
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(alertaGeneral()).toBe('Revisa los datos enviados. error de todo el objeto');
    });
  });

  it('no acepta un nombre con solo espacios', async () => {
    await completar({ nombre: '   ' });
    await crearCuenta();
    expect(texto()).toContain('Ingresa tu nombre');
    http.expectNone(REGISTRO);
  });

  it('une el error de privacidad a la casilla con aria-describedby', async () => {
    await completar({ privacidad: false });
    await crearCuenta();
    const error = (fixture.nativeElement as HTMLElement).querySelector('#error-privacidad');
    expect(error?.textContent).toContain('Debes aceptar la política de privacidad');
    const casilla = (fixture.nativeElement as HTMLElement).querySelector(
      'mat-checkbox input[type="checkbox"]',
    );
    expect(casilla?.getAttribute('aria-describedby')).toContain('error-privacidad');
  });
});
