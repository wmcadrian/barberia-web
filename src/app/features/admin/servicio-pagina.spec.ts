import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatFormFieldHarness } from '@angular/material/form-field/testing';
import { MatInputHarness } from '@angular/material/input/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { provideRouter, Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { BarberoResumen, Servicio } from '../../core/api/modelos';
import { Avisos } from '../../core/avisos/avisos';
import { SERVICIO_PRUEBA } from '../../testing/datos-prueba';
import { ServicioPagina } from './servicio-pagina';

const URL = `${environment.apiUrl}/api/admin/servicios`;
const URL_BARBEROS = `${environment.apiUrl}/api/admin/barberos`;
const BARBEROS: BarberoResumen[] = [
  { id: 'b-1', nombre: 'Ana', activo: true },
  { id: 'b-2', nombre: 'Luis', activo: false },
  { id: 'b-3', nombre: 'Marco', activo: true },
  { id: 'b-4', nombre: 'Pedro', activo: false },
];

describe('ServicioPagina', () => {
  let fixture: ComponentFixture<ServicioPagina>;
  let loader: HarnessLoader;
  let http: HttpTestingController;
  const avisos = { mostrar: vi.fn() };
  let navegar: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    avisos.mostrar.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Avisos, useValue: avisos },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(ServicioPagina);
    loader = TestbedHarnessEnvironment.loader(fixture);
  });

  afterEach(() => http.verify());

  const elemento = () => fixture.nativeElement as HTMLElement;
  const texto = () => (elemento().textContent ?? '').replace(/\s+/g, ' ');
  const campo = (etiqueta: string) =>
    loader.getHarness(MatFormFieldHarness.with({ floatingLabelText: etiqueta }));
  const input = async (etiqueta: string) =>
    (await (await campo(etiqueta)).getControl(MatInputHarness))!;
  const errores = async (etiqueta: string) => (await campo(etiqueta)).getTextErrors();
  /** Clic directo: el harness esperaría a que termine la petición. */
  const enviar = () => elemento().querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const esperar = (comprobar: () => void) =>
    vi.waitFor(() => {
      fixture.detectChanges();
      comprobar();
    });

  async function abrirNuevo(barberos = BARBEROS): Promise<void> {
    fixture.detectChanges();
    http.expectOne(URL_BARBEROS).flush(barberos);
    await fixture.whenStable();
  }

  async function abrirEdicion(servicio: Servicio = SERVICIO_PRUEBA): Promise<void> {
    fixture.componentRef.setInput('id', 's-1');
    fixture.detectChanges();
    http.expectOne(URL_BARBEROS).flush(BARBEROS);
    http.expectOne(`${URL}/s-1`).flush(servicio);
    await fixture.whenStable();
  }

  async function llenar(): Promise<void> {
    await (await input('Nombre')).setValue('  Corte  ');
    await (await input('Duración')).setValue('45');
    await (await input('Precio')).setValue('30,5');
  }

  it('crea un servicio, avisa si no se ofrece y vuelve a la lista', async () => {
    await abrirNuevo();
    expect(texto()).toContain('Nuevo servicio');
    expect(texto()).not.toContain('solo afectan a las citas nuevas');
    await llenar();
    const barberos = await loader.getHarness(MatSelectHarness);
    await barberos.open();
    const opciones = await barberos.getOptions();
    // Sin los inactivos: no se pueden asignar.
    expect(await Promise.all(opciones.map((o) => o.getText()))).toEqual(['Ana', 'Marco']);
    await opciones[1].click();
    await barberos.close();

    enviar().click();
    fixture.detectChanges();
    // Enfocable pero sin segundo envío, y los campos no se pueden editar.
    expect(enviar().getAttribute('aria-disabled')).toBe('true');
    expect(enviar().disabled).toBe(false);
    const campos = [...elemento().querySelectorAll<HTMLInputElement>('input, textarea')];
    expect(campos.map((c) => c.readOnly)).toEqual([true, true, true, true]);
    expect(elemento().querySelector('mat-select')?.getAttribute('aria-disabled')).toBe('true');
    expect(elemento().querySelector('[role="status"]')?.textContent).toContain('Guardando');
    enviar().click();
    const req = http.expectOne(URL);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      nombre: 'Corte',
      descripcion: null,
      duracionMin: 45,
      precio: 30.5,
      barberoIds: ['b-3'],
    });
    req.flush(
      { ...SERVICIO_PRUEBA, seOfrece: false, motivoNoSeOfrece: 'SIN_YAPE' },
      { status: 201, statusText: 'Created' },
    );
    await esperar(() => expect(navegar).toHaveBeenCalledWith('/admin/servicios'));
    expect(avisos.mostrar).toHaveBeenCalledWith(
      'Servicio creado. No se ofrece al reservar: ninguno de sus barberos activos tiene Yape registrado.',
    );
    expect(fixture.componentInstance.tieneCambiosSinGuardar()).toBe(false);
  });

  it('pide los datos obligatorios y enfoca el primero', async () => {
    await abrirNuevo();
    enviar().click();
    await fixture.whenStable();
    expect(await errores('Nombre')).toEqual(['Ingresa un nombre']);
    expect(await errores('Duración')).toEqual(['Ingresa la duración']);
    expect(await errores('Precio')).toEqual(['Ingresa el precio']);
    expect(await (await input('Nombre')).isFocused()).toBe(true);
  });

  it.each([
    ['Nombre', '   ', 'Ingresa un nombre'],
    ['Nombre', 'x'.repeat(81), 'Máximo 80 caracteres'],
    ['Descripción (opcional)', 'x'.repeat(251), 'Máximo 250 caracteres'],
    ['Duración', '0', 'Debe ser de 5 a 240 minutos, de 5 en 5'],
    ['Duración', '32', 'Debe ser de 5 a 240 minutos, de 5 en 5'],
    ['Duración', '30.5', 'Debe ser de 5 a 240 minutos, de 5 en 5'],
    ['Duración', '245', 'Debe ser de 5 a 240 minutos, de 5 en 5'],
    ['Precio', '   ', 'Escribe solo el importe, sin separador de miles (por ejemplo, 25.50)'],
    ['Precio', '9.99', 'No puede ser menor a S/ 10'],
    ['Precio', '1000000', 'No puede ser mayor a S/ 999,999.99'],
    ['Precio', '10.555', 'Usa como máximo 2 decimales, sin separador de miles'],
    ['Precio', '1.234,50', 'Escribe solo el importe, sin separador de miles (por ejemplo, 25.50)'],
  ])('rechaza %s = "%s"', async (etiqueta, valor, mensaje) => {
    await abrirNuevo();
    await llenar();
    await (await input(etiqueta)).setValue(valor);
    enviar().click();
    await fixture.whenStable();
    expect(await errores(etiqueta)).toEqual([mensaje]);
  });

  it.each([
    ['5', '10'],
    ['240', '999999.99'],
  ])('acepta los límites: %s min y S/ %s', async (duracion, precio) => {
    await abrirNuevo();
    await llenar();
    await (await input('Duración')).setValue(duracion);
    await (await input('Precio')).setValue(precio);
    enviar().click();
    const req = http.expectOne(URL);
    expect(req.request.body).toMatchObject({ duracionMin: +duracion, precio: +precio });
    req.flush(SERVICIO_PRUEBA);
    await esperar(() => expect(navegar).toHaveBeenCalled());
  });

  it('edita: carga los datos, aclara el efecto y reenvía al barbero inactivo asignado', async () => {
    await abrirEdicion();
    expect(await (await input('Nombre')).getValue()).toBe('Corte clásico');
    expect(await (await input('Precio')).getValue()).toBe('25.00');
    expect(texto()).toContain('solo afectan a las citas nuevas');
    expect(texto()).toContain('Asignados pero inactivos: Luis.');
    expect(fixture.componentInstance.tieneCambiosSinGuardar()).toBe(false);
    const barberos = await loader.getHarness(MatSelectHarness);
    expect(await barberos.getValueText()).toBe('Ana, Luis (inactivo)');

    await (await input('Precio')).setValue('28');
    expect(fixture.componentInstance.tieneCambiosSinGuardar()).toBe(true);
    enviar().click();
    const req = http.expectOne(`${URL}/s-1`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({
      nombre: 'Corte clásico',
      descripcion: 'Incluye lavado',
      duracionMin: 30,
      precio: 28,
      barberoIds: ['b-1', 'b-2'],
    });
    req.flush({ ...SERVICIO_PRUEBA, precio: 28 });
    await esperar(() => expect(avisos.mostrar).toHaveBeenCalledWith('Servicio guardado.'));
  });

  it('un barbero inactivo asignado se puede quitar, y no se ofrecen otros inactivos', async () => {
    await abrirEdicion();
    const barberos = await loader.getHarness(MatSelectHarness);
    await barberos.open();
    const opciones = await barberos.getOptions();
    expect(await Promise.all(opciones.map((o) => o.getText()))).toEqual([
      'Ana',
      'Luis (inactivo)',
      'Marco',
    ]);
    await opciones[1].click();
    await barberos.close();
    enviar().click();
    const req = http.expectOne(`${URL}/s-1`);
    expect(req.request.body.barberoIds).toEqual(['b-1']);
    req.flush(SERVICIO_PRUEBA);
    await esperar(() => expect(navegar).toHaveBeenCalled());
  });

  it('muestra el aviso de un servicio que no se ofrece', async () => {
    await abrirEdicion({ ...SERVICIO_PRUEBA, seOfrece: false, motivoNoSeOfrece: 'SIN_BARBEROS' });
    expect(texto()).toContain('No se ofrece al reservar: ningún barbero activo lo realiza.');
  });

  it('muestra el nombre repetido (409) junto al nombre y lo enfoca', async () => {
    await abrirNuevo();
    await llenar();
    enviar().click();
    const detail =
      'Ya existe un servicio con ese nombre, pero está inactivo. Reactívalo o usa otro nombre.';
    http.expectOne(URL).flush({ status: 409, detail }, { status: 409, statusText: 'Conflict' });
    await esperar(() => expect(texto()).toContain('Revisa los campos marcados.'));
    expect(await errores('Nombre')).toEqual([detail]);
    expect(await (await input('Nombre')).isFocused()).toBe(true);
    expect(fixture.componentInstance.tieneCambiosSinGuardar()).toBe(true);
    expect(await (await input('Nombre')).isReadonly()).toBe(false);
    expect(elemento().querySelector('mat-select')?.getAttribute('aria-disabled')).toBe('false');
    expect(navegar).not.toHaveBeenCalled();

    // Al corregirlo se puede volver a enviar.
    await (await input('Nombre')).setValue('Otro');
    expect(await errores('Nombre')).toEqual([]);
    enviar().click();
    http.expectOne(URL).flush(SERVICIO_PRUEBA);
    await esperar(() => expect(navegar).toHaveBeenCalled());
  });

  it.each([
    ['nombre', 'Nombre'],
    ['descripcion', 'Descripción (opcional)'],
    ['duracionMin', 'Duración'],
    ['precio', 'Precio'],
  ])('marca %s con todos sus mensajes de un 400', async (clave, etiqueta) => {
    await abrirEdicion();
    enviar().click();
    http.expectOne(`${URL}/s-1`).flush(
      {
        status: 400,
        detail: 'Revisa los datos enviados',
        errores: [
          { campo: clave, mensaje: 'primer motivo' },
          { campo: clave, mensaje: 'segundo motivo' },
        ],
      },
      { status: 400, statusText: 'Bad Request' },
    );
    await esperar(() => expect(texto()).toContain('Revisa los campos marcados.'));
    expect(await errores(etiqueta)).toEqual(['Primer motivo. Segundo motivo']);
    expect(await (await input(etiqueta)).isFocused()).toBe(true);
  });

  it('vaciar la descripción al editar envía null', async () => {
    await abrirEdicion();
    await (await input('Descripción (opcional)')).setValue('');
    enviar().click();
    const req = http.expectOne(`${URL}/s-1`);
    expect(req.request.body.descripcion).toBeNull();
    req.flush(SERVICIO_PRUEBA);
    await esperar(() => expect(navegar).toHaveBeenCalled());
  });

  it.each(['barberoIds', 'barberoIds[0]'])('marca los barberos con un 400 de %s', async (clave) => {
    await abrirEdicion();
    enviar().click();
    http.expectOne(`${URL}/s-1`).flush(
      {
        status: 400,
        detail: 'Revisa los datos enviados',
        errores: [{ campo: clave, mensaje: 'no se puede asignar un barbero inactivo' }],
      },
      { status: 400, statusText: 'Bad Request' },
    );
    await esperar(() => expect(texto()).toContain('Revisa los campos marcados.'));
    expect(await errores('Barberos que lo realizan')).toEqual([
      'No se puede asignar un barbero inactivo',
    ]);
  });

  it('muestra el detail de otros errores y le da el foco', async () => {
    await abrirEdicion();
    enviar().click();
    http
      .expectOne(`${URL}/s-1`)
      .flush({ detail: 'El servicio no existe' }, { status: 404, statusText: 'Not Found' });
    await esperar(() =>
      expect(document.activeElement?.textContent).toContain('El servicio no existe'),
    );
  });

  it('sin barberos activos lo explica y deja guardar', async () => {
    await abrirNuevo([]);
    expect(texto()).toContain('No hay barberos activos para asignar');
    await llenar();
    enviar().click();
    const req = http.expectOne(URL);
    expect(req.request.body.barberoIds).toEqual([]);
    req.flush(SERVICIO_PRUEBA);
    await esperar(() => expect(navegar).toHaveBeenCalled());
  });

  it('si no carga, muestra el error y reintenta solo lo que falló', async () => {
    fixture.componentRef.setInput('id', 's-1');
    fixture.detectChanges();
    http.expectOne(`${URL}/s-1`).flush(SERVICIO_PRUEBA);
    http
      .expectOne(URL_BARBEROS)
      .flush({ detail: 'Algo salió mal' }, { status: 500, statusText: 'Error' });
    await fixture.whenStable();
    expect(texto()).toContain('Algo salió mal');
    [...elemento().querySelectorAll('button')]
      .find((b) => b.textContent?.trim() === 'Reintentar')!
      .click();
    fixture.detectChanges();
    http.expectOne(URL_BARBEROS).flush(BARBEROS);
    await fixture.whenStable();
    expect(await (await input('Nombre')).getValue()).toBe('Corte clásico');
  });
});
