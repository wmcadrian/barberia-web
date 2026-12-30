import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { registerLocaleData } from '@angular/common';
import localeEsPe from '@angular/common/locales/es-PE';
import { LOCALE_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatDatepickerInputHarness } from '@angular/material/datepicker/testing';
import { MatDialogHarness } from '@angular/material/dialog/testing';
import { MatFormFieldHarness } from '@angular/material/form-field/testing';
import { MatInputHarness } from '@angular/material/input/testing';
import { MatTableHarness } from '@angular/material/table/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { Feriado } from '../../core/api/modelos';
import { Avisos } from '../../core/avisos/avisos';
import { autenticacionInterceptor } from '../../core/sesion/autenticacion-interceptor';
import { aFechaIso, desdeFechaIso, hoyEn, sumarAnios } from '../../core/fechas/fechas';
import { iniciarSesionPrueba } from '../../testing/sesion-prueba';
import { FeriadosPagina } from './feriados-pagina';

const URL = `${environment.apiUrl}/api/admin/configuracion/feriados`;

/** Fecha `yyyy-MM-dd` como se escribe en el campo (día/mes/año). */
const escrita = (iso: string) => {
  const [a, m, d] = iso.split('-').map(Number);
  return `${d}/${m}/${a}`;
};
const masDias = (iso: string, dias: number) => {
  const fecha = desdeFechaIso(iso);
  fecha.setDate(fecha.getDate() + dias);
  return aFechaIso(fecha);
};

const HOY = hoyEn();
const MANANA = masDias(HOY, 1);
const FERIADOS: Feriado[] = [
  { id: 'f-1', fecha: '2027-07-28', descripcion: 'Fiestas Patrias' },
  { id: 'f-2', fecha: '2027-12-25', descripcion: 'Navidad' },
];

registerLocaleData(localeEsPe);

describe('FeriadosPagina', () => {
  let fixture: ComponentFixture<FeriadosPagina>;
  let loader: HarnessLoader;
  let documento: HarnessLoader;
  let http: HttpTestingController;
  const avisos = { mostrar: vi.fn() };

  beforeEach(async () => {
    avisos.mostrar.mockReset();
    TestBed.configureTestingModule({
      imports: [FeriadosPagina],
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([autenticacionInterceptor])),
        provideHttpClientTesting(),
        { provide: Avisos, useValue: avisos },
        { provide: LOCALE_ID, useValue: 'es-PE' },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    await iniciarSesionPrueba();
    fixture = TestBed.createComponent(FeriadosPagina);
    loader = TestbedHarnessEnvironment.loader(fixture);
    documento = TestbedHarnessEnvironment.documentRootLoader(fixture);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const esperarTexto = (esperado: string) =>
    vi.waitFor(() => {
      fixture.detectChanges();
      expect(texto()).toContain(esperado);
    });
  const campoFecha = () =>
    loader.getHarness(MatFormFieldHarness.with({ floatingLabelText: 'Fecha' }));
  const campoDescripcion = () =>
    loader.getHarness(MatFormFieldHarness.with({ floatingLabelText: 'Descripción' }));

  async function cargar(feriados = FERIADOS): Promise<void> {
    const req = http.expectOne(URL);
    expect(req.request.method).toBe('GET');
    req.flush(feriados);
    await fixture.whenStable();
  }

  async function completar(fechaIso: string, descripcion: string): Promise<void> {
    const fecha = await loader.getHarness(MatDatepickerInputHarness);
    await fecha.setValue(escrita(fechaIso));
    await fecha.blur();
    const desc = (await (await campoDescripcion()).getControl(MatInputHarness))!;
    await desc.setValue(descripcion);
  }

  async function agregar(): Promise<void> {
    await (await loader.getHarness(MatButtonHarness.with({ text: 'Agregar feriado' }))).click();
    await fixture.whenStable();
  }

  async function filas(): Promise<string[][]> {
    const tabla = await loader.getHarness(MatTableHarness);
    return (await tabla.getCellTextByIndex()).map((fila) => fila.slice(0, 2));
  }

  it('lista los feriados desde hoy con su fecha', async () => {
    expect(fixture.nativeElement.querySelector('mat-progress-bar')).not.toBeNull();
    await cargar();
    expect(await filas()).toEqual([
      ['mié 28 jul. 2027', 'Fiestas Patrias'],
      ['sáb 25 dic. 2027', 'Navidad'],
    ]);
    const borrar = await loader.getHarness(
      MatButtonHarness.with({
        selector: '[aria-label="Borrar feriado del miércoles, 28 de julio de 2027"]',
      }),
    );
    expect(await borrar.getText()).toBe('Borrar');
  });

  it('muestra el estado vacío', async () => {
    await cargar([]);
    expect(texto()).toContain('No hay feriados registrados desde hoy.');
  });

  it('muestra un error si la lista no carga', async () => {
    http.expectOne(URL).flush({ detail: 'Algo salió mal' }, { status: 500, statusText: 'Error' });
    await fixture.whenStable();
    expect(texto()).toContain('Algo salió mal');
    expect(avisos.mostrar).not.toHaveBeenCalled();
  });

  it('limita el datepicker de hoy (en Lima) a dentro de 2 años', async () => {
    await cargar();
    const fecha = await loader.getHarness(MatDatepickerInputHarness);
    expect(await fecha.getMin()).toBe(HOY);
    expect(await fecha.getMax()).toBe(sumarAnios(HOY, 2));
  });

  it('recalcula "hoy" si la página sigue abierta al día siguiente', async () => {
    await cargar();
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(Date.now() + 24 * 60 * 60 * 1000);
      const fecha = await loader.getHarness(MatDatepickerInputHarness);
      await fecha.openCalendar();
      expect(await fecha.getMin()).toBe(MANANA);
      expect(await fecha.getMax()).toBe(sumarAnios(MANANA, 2));
      await fecha.closeCalendar();

      // La fecha que al abrir la página era "hoy" ya está en el pasado.
      await completar(HOY, 'Ayer');
      await agregar();
      expect(await (await campoFecha()).getTextErrors()).toEqual([
        'La fecha del feriado no puede estar en el pasado',
      ]);
      http.expectNone(URL);
    } finally {
      vi.useRealTimers();
    }
  });

  it('exige fecha y descripción', async () => {
    await cargar();
    await agregar();
    expect(await (await campoFecha()).getTextErrors()).toEqual([
      'Elige una fecha válida (día/mes/año)',
    ]);
    expect(await (await campoDescripcion()).getTextErrors()).toEqual(['Ingresa una descripción']);
    http.expectNone(URL);
  });

  it('rechaza una fecha pasada o a más de 2 años', async () => {
    await cargar();
    await completar(masDias(HOY, -1), 'Ayer');
    await agregar();
    expect(await (await campoFecha()).getTextErrors()).toEqual([
      'La fecha del feriado no puede estar en el pasado',
    ]);

    await completar(masDias(sumarAnios(HOY, 2), 1), 'Lejos');
    await agregar();
    expect(await (await campoFecha()).getTextErrors()).toEqual([
      'La fecha del feriado no puede ser de más de 2 años en el futuro',
    ]);
    http.expectNone(URL);
  });

  it('rechaza una descripción de más de 120 caracteres o solo con espacios', async () => {
    await cargar();
    await completar(MANANA, 'x'.repeat(121));
    await agregar();
    expect(await (await campoDescripcion()).getTextErrors()).toEqual(['Máximo 120 caracteres']);
    await completar(MANANA, '   ');
    await agregar();
    expect(await (await campoDescripcion()).getTextErrors()).toEqual(['Ingresa una descripción']);
    http.expectNone(URL);
  });

  it('agrega el feriado, lo ordena en la lista, limpia el formulario y avisa', async () => {
    await cargar();
    await completar('2027-12-08', '  Inmaculada Concepción ');
    await agregar();
    const req = http.expectOne(URL);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ fecha: '2027-12-08', descripcion: 'Inmaculada Concepción' });
    req.flush(
      { id: 'f-3', fecha: '2027-12-08', descripcion: 'Inmaculada Concepción' },
      { status: 201, statusText: 'Created' },
    );
    await vi.waitFor(() => expect(avisos.mostrar).toHaveBeenCalledWith('Feriado agregado.'));
    await fixture.whenStable();
    expect((await filas()).map((f) => f[1])).toEqual([
      'Fiestas Patrias',
      'Inmaculada Concepción',
      'Navidad',
    ]);
    expect(await (await loader.getHarness(MatDatepickerInputHarness)).getValue()).toBe('');
  });

  it.each([
    [409, 'Ya hay un feriado registrado para esa fecha'],
    [400, 'La fecha del feriado no puede estar en el pasado'],
  ])('muestra el detail del backend (%i)', async (status, detail) => {
    await cargar();
    await completar(MANANA, 'Feriado');
    await agregar();
    http.expectOne(URL).flush({ status, detail }, { status, statusText: 'Error' });
    await esperarTexto(detail);
    expect(avisos.mostrar).not.toHaveBeenCalled();
  });

  it('marca la descripción con el error de validación del servidor', async () => {
    await cargar();
    await completar(MANANA, 'Feriado');
    await agregar();
    http.expectOne(URL).flush(
      {
        status: 400,
        detail: 'Revisa los datos enviados',
        errores: [{ campo: 'descripcion', mensaje: 'debe tener como máximo 120 caracteres' }],
      },
      { status: 400, statusText: 'Bad Request' },
    );
    await esperarTexto('Revisa los campos marcados.');
    expect(await (await campoDescripcion()).getTextErrors()).toEqual([
      'Debe tener como máximo 120 caracteres',
    ]);
  });

  async function pedirBorrar(): Promise<MatDialogHarness> {
    await (await loader.getAllHarnesses(MatButtonHarness.with({ text: 'Borrar' })))[0].click();
    return documento.getHarness(MatDialogHarness);
  }

  it('pide confirmación con el foco en Cancelar y no borra si se cancela', async () => {
    await cargar();
    const dialogo = await pedirBorrar();
    expect(await dialogo.getTitleText()).toBe('Borrar feriado');
    expect(await dialogo.getContentText()).toContain('miércoles, 28 de julio de 2027');
    expect(await dialogo.getContentText()).toContain('Fiestas Patrias');
    const borrar = await dialogo.getHarness(MatButtonHarness.with({ text: 'Borrar' }));
    expect(await (await borrar.host()).hasClass('app-boton-peligro')).toBe(true);
    // El foco inicial va a Cancelar (cdkFocusInitial); jsdom no tiene layout para enfocarlo de verdad.
    expect(
      document.querySelector('mat-dialog-container [cdkFocusInitial]')?.textContent?.trim(),
    ).toBe('Cancelar');

    await (await dialogo.getHarness(MatButtonHarness.with({ text: 'Cancelar' }))).click();
    await fixture.whenStable();
    await vi.waitFor(() => expect(document.querySelector('mat-dialog-container')).toBeNull());
    http.expectNone(`${URL}/f-1`);
    expect(await filas()).toHaveLength(2);
  });

  it('borra tras confirmar, quita la fila y avisa', async () => {
    await cargar();
    const dialogo = await pedirBorrar();
    await (await dialogo.getHarness(MatButtonHarness.with({ text: 'Borrar' }))).click();
    const req = await vi.waitFor(() => http.expectOne(`${URL}/f-1`));
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
    await fixture.whenStable();
    expect(avisos.mostrar).toHaveBeenCalledWith('Feriado borrado.');
    expect((await filas()).map((f) => f[1])).toEqual(['Navidad']);
    await vi.waitFor(() => expect(document.activeElement?.id).toBe('titulo-lista'));
  });

  it('muestra el detail si no se puede borrar (409) y deja la fila', async () => {
    await cargar();
    const dialogo = await pedirBorrar();
    await (await dialogo.getHarness(MatButtonHarness.with({ text: 'Borrar' }))).click();
    (await vi.waitFor(() => http.expectOne(`${URL}/f-1`))).flush(
      { status: 409, detail: 'No se puede borrar un feriado que ya pasó' },
      { status: 409, statusText: 'Conflict' },
    );
    await esperarTexto('No se puede borrar un feriado que ya pasó');
    expect(await filas()).toHaveLength(2);
  });

  it('si el feriado ya no existe (404) muestra el detail y lo quita', async () => {
    await cargar();
    const dialogo = await pedirBorrar();
    await (await dialogo.getHarness(MatButtonHarness.with({ text: 'Borrar' }))).click();
    (await vi.waitFor(() => http.expectOne(`${URL}/f-1`))).flush(
      { status: 404, detail: 'El feriado no existe' },
      { status: 404, statusText: 'Not Found' },
    );
    await esperarTexto('El feriado no existe');
    expect((await filas()).map((f) => f[1])).toEqual(['Navidad']);
  });
});
