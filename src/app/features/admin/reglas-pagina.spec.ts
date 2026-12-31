import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatFormFieldHarness } from '@angular/material/form-field/testing';
import { MatInputHarness } from '@angular/material/input/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { Avisos } from '../../core/avisos/avisos';
import { autenticacionInterceptor } from '../../core/sesion/autenticacion-interceptor';
import { REGLAS_PRUEBA } from '../../testing/datos-prueba';
import { iniciarSesionPrueba } from '../../testing/sesion-prueba';
import { ReglasPagina } from './reglas-pagina';

const URL = `${environment.apiUrl}/api/admin/configuracion/reglas`;

describe('ReglasPagina', () => {
  let fixture: ComponentFixture<ReglasPagina>;
  let loader: HarnessLoader;
  let http: HttpTestingController;
  const avisos = { mostrar: vi.fn() };

  beforeEach(async () => {
    avisos.mostrar.mockReset();
    TestBed.configureTestingModule({
      imports: [ReglasPagina],
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([autenticacionInterceptor])),
        provideHttpClientTesting(),
        { provide: Avisos, useValue: avisos },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    await iniciarSesionPrueba();
    fixture = TestBed.createComponent(ReglasPagina);
    loader = TestbedHarnessEnvironment.loader(fixture);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const campo = (etiqueta: string | RegExp) =>
    loader.getHarness(MatFormFieldHarness.with({ floatingLabelText: etiqueta }));
  const input = async (etiqueta: string | RegExp) =>
    (await (await campo(etiqueta)).getControl(MatInputHarness))!;
  const errores = async (etiqueta: string | RegExp) => (await campo(etiqueta)).getTextErrors();

  /** La acción de envío es asíncrona: esperar a que la página muestre el resultado. */
  const esperarTexto = (esperado: string) =>
    vi.waitFor(() => {
      fixture.detectChanges();
      expect(texto()).toContain(esperado);
    });

  async function cargar(reglas = REGLAS_PRUEBA): Promise<void> {
    http.expectOne(URL).flush(reglas);
    await fixture.whenStable();
  }

  async function guardar(): Promise<void> {
    await (await loader.getHarness(MatButtonHarness.with({ text: 'Guardar reglas' }))).click();
    await fixture.whenStable();
  }

  it('muestra la carga y luego las reglas guardadas con la zona horaria', async () => {
    expect(fixture.nativeElement.querySelector('mat-progress-bar')).not.toBeNull();
    await cargar();
    expect(texto()).toContain('America/Lima');
    expect(await (await input('Margen entre citas')).getValue()).toBe('10');
    expect(await (await input('Monto del adelanto')).getValue()).toBe('10.00');
    expect(await (await input(/Cancelar hasta/)).getValue()).toBe('24');
    const intervalo = await loader.getHarness(MatSelectHarness);
    expect(await intervalo.getValueText()).toBe('30 min');
  });

  it('ofrece solo los intervalos que acepta el backend', async () => {
    await cargar();
    const intervalo = await loader.getHarness(MatSelectHarness);
    await intervalo.open();
    const opciones = await Promise.all((await intervalo.getOptions()).map((o) => o.getText()));
    expect(opciones).toEqual([
      '5 min',
      '10 min',
      '15 min',
      '20 min',
      '30 min',
      '60 min',
      '120 min',
    ]);
  });

  it('muestra un error con opción de reintentar si no carga', async () => {
    http.expectOne(URL).flush({ detail: 'Algo salió mal' }, { status: 500, statusText: 'Error' });
    await fixture.whenStable();
    expect(texto()).toContain('Algo salió mal');
    expect(avisos.mostrar).not.toHaveBeenCalled();
    (fixture.nativeElement as HTMLElement)
      .querySelectorAll('button')
      .forEach((b) => b.textContent?.includes('Reintentar') && b.click());
    fixture.detectChanges();
    await cargar();
    expect(texto()).toContain('America/Lima');
  });

  it.each([
    ['Margen entre citas', '61', 'Debe estar entre 0 y 60'],
    ['Margen entre citas', '-1', 'Debe estar entre 0 y 60'],
    ['Margen entre citas', '2.5', 'Debe ser un número entero'],
    ['Margen entre citas', '', 'Ingresa un valor'],
    ['Anticipación mínima para reservar', '1441', 'Debe estar entre 0 y 1440'],
    [/Reservar como máximo/, '0', 'Debe estar entre 1 y 365'],
    [/Reservar como máximo/, '366', 'Debe estar entre 1 y 365'],
    ['Máximo de citas activas por cliente', '11', 'Debe estar entre 1 y 10'],
    ['Monto del adelanto', '500.01', 'Debe estar entre S/ 0.00 y S/ 500.00'],
    ['Monto del adelanto', '10.555', 'Usa como máximo 2 decimales, sin separador de miles'],
    ['Monto del adelanto', '-1', 'Debe estar entre S/ 0.00 y S/ 500.00'],
    [
      'Monto del adelanto',
      '1,234.50',
      'Escribe solo el importe, sin separador de miles (por ejemplo, 25.50)',
    ],
    ['Monto del adelanto', '', 'Ingresa un monto'],
    [
      'Monto del adelanto',
      '   ',
      'Escribe solo el importe, sin separador de miles (por ejemplo, 25.50)',
    ],
    ['Tiempo del cliente para pagar', '4', 'Debe estar entre 5 y 120'],
    ['Tiempo para validar el pago', '49', 'Debe estar entre 1 y 48'],
    [/Cancelar hasta/, '169', 'Debe estar entre 0 y 168'],
    [/Tolerancia/, '61', 'Debe estar entre 0 y 60'],
  ] as const)('rechaza %s = "%s"', async (etiqueta, valor, mensaje) => {
    await cargar();
    await (await input(etiqueta)).setValue(valor);
    await guardar();
    expect(await errores(etiqueta)).toContain(mensaje);
    http.expectNone(URL);
  });

  it('guarda todas las reglas y avisa', async () => {
    await cargar();
    await (await input('Margen entre citas')).setValue('15');
    await (await input('Monto del adelanto')).setValue('12,5');
    const intervalo = await loader.getHarness(MatSelectHarness);
    await intervalo.open();
    await intervalo.clickOptions({ text: '15 min' });
    await guardar();

    const req = http.expectOne(URL);
    expect(req.request.method).toBe('PUT');
    const { zonaHoraria: _z, ...resto } = REGLAS_PRUEBA;
    expect(req.request.body).toEqual({
      ...resto,
      intervaloInicioMin: 15,
      margenMin: 15,
      adelantoMonto: 12.5,
    });
    req.flush({ ...REGLAS_PRUEBA, intervaloInicioMin: 15, margenMin: 15, adelantoMonto: 12.5 });
    await vi.waitFor(() => expect(avisos.mostrar).toHaveBeenCalledWith('Reglas guardadas.'));
    await fixture.whenStable();
    expect(await (await input('Margen entre citas')).getValue()).toBe('15');
  });

  it('acepta los límites exactos del backend', async () => {
    await cargar();
    await (await input('Margen entre citas')).setValue('60');
    await (await input('Monto del adelanto')).setValue('500');
    await (await input(/Reservar como máximo/)).setValue('365');
    await guardar();
    const req = http.expectOne(URL);
    expect(req.request.body).toMatchObject({
      margenMin: 60,
      adelantoMonto: 500,
      diasMaxAdelante: 365,
    });
    req.flush(REGLAS_PRUEBA);
    await fixture.whenStable();
  });

  it('marca los campos con los errores de validación del servidor', async () => {
    await cargar();
    await guardar();
    http.expectOne(URL).flush(
      {
        status: 400,
        detail: 'Revisa los datos enviados',
        errores: [{ campo: 'margenMin', mensaje: 'debe ser menor que o igual a 60' }],
      },
      { status: 400, statusText: 'Bad Request' },
    );
    await esperarTexto('Revisa los campos marcados.');
    expect(await errores('Margen entre citas')).toContain('Debe ser menor que o igual a 60');
    expect(avisos.mostrar).not.toHaveBeenCalled();
  });

  it('muestra el detail si el error no es de un campo', async () => {
    await cargar();
    await guardar();
    http
      .expectOne(URL)
      .flush(
        { status: 403, detail: 'No tienes permiso' },
        { status: 403, statusText: 'Forbidden' },
      );
    await esperarTexto('No tienes permiso');
  });

  it('descarta los cambios y vuelve a lo guardado', async () => {
    await cargar();
    await (await input('Margen entre citas')).setValue('33');
    await (await loader.getHarness(MatButtonHarness.with({ text: 'Descartar cambios' }))).click();
    expect(await (await input('Margen entre citas')).getValue()).toBe('10');
    expect(fixture.componentInstance.tieneCambiosSinGuardar()).toBe(false);
  });

  const botonDescartar = () =>
    loader.getHarness(MatButtonHarness.with({ text: 'Descartar cambios' }));

  it('indica si hay cambios sin guardar (para avisar al salir)', async () => {
    await cargar();
    expect(fixture.componentInstance.tieneCambiosSinGuardar()).toBe(false);
    expect(await (await botonDescartar()).isDisabled()).toBe(true);
    await (await input('Margen entre citas')).setValue('33');
    expect(fixture.componentInstance.tieneCambiosSinGuardar()).toBe(true);
    expect(await (await botonDescartar()).isDisabled()).toBe(false);
  });

  it('tras guardar no quedan cambios pendientes y el monto se muestra con 2 decimales', async () => {
    await cargar();
    await (await input('Monto del adelanto')).setValue('12.5');
    await guardar();
    http.expectOne(URL).flush({ ...REGLAS_PRUEBA, adelantoMonto: 12.5 });
    await vi.waitFor(() => expect(avisos.mostrar).toHaveBeenCalledWith('Reglas guardadas.'));
    await fixture.whenStable();
    expect(await (await input('Monto del adelanto')).getValue()).toBe('12.50');
    expect(fixture.componentInstance.tieneCambiosSinGuardar()).toBe(false);
    expect(await (await botonDescartar()).isDisabled()).toBe(true);
  });

  it('lleva el foco al primer campo con error en el orden de la página', async () => {
    await cargar();
    // En pantalla "Máximo de citas activas" va antes que "Monto del adelanto".
    // Se escribe al final en el monto para que el foco no quede ya en el campo esperado.
    await (await input('Máximo de citas activas por cliente')).setValue('11');
    await (await input('Monto del adelanto')).setValue('600');
    expect(await (await input('Monto del adelanto')).isFocused()).toBe(true);
    await guardar();
    expect(await (await input('Máximo de citas activas por cliente')).isFocused()).toBe(true);
    http.expectNone(URL);
  });

  it('lleva el foco al campo marcado por el servidor', async () => {
    await cargar();
    await guardar();
    http.expectOne(URL).flush(
      {
        status: 400,
        detail: 'Revisa los datos enviados',
        errores: [{ campo: 'anticipacionMin', mensaje: 'debe ser menor que o igual a 1440' }],
      },
      { status: 400, statusText: 'Bad Request' },
    );
    await esperarTexto('Revisa los campos marcados.');
    await vi.waitFor(async () => {
      fixture.detectChanges();
      expect(await (await input('Anticipación mínima para reservar')).isFocused()).toBe(true);
    });
  });

  it('lleva el foco al mensaje de error si no es de un campo', async () => {
    await cargar();
    await guardar();
    http
      .expectOne(URL)
      .flush(
        { status: 409, detail: 'No se pudo guardar' },
        { status: 409, statusText: 'Conflict' },
      );
    await esperarTexto('No se pudo guardar');
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(document.activeElement?.getAttribute('role')).toBe('alert');
      expect(document.activeElement?.textContent).toContain('No se pudo guardar');
    });
  });
});
