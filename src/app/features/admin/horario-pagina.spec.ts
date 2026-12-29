import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatFormFieldHarness } from '@angular/material/form-field/testing';
import { MatInputHarness } from '@angular/material/input/testing';
import { MatSlideToggleHarness } from '@angular/material/slide-toggle/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { HorarioSemanal } from '../../core/api/modelos';
import { Avisos } from '../../core/avisos/avisos';
import { autenticacionInterceptor } from '../../core/sesion/autenticacion-interceptor';
import { iniciarSesionPrueba } from '../../testing/sesion-prueba';
import { HorarioPagina } from './horario-pagina';

const URL = `${environment.apiUrl}/api/admin/configuracion/horario`;

/** Lunes a viernes 09:00-20:00, sábado 09:00-14:00, domingo cerrado. */
const HORARIO: HorarioSemanal = {
  dias: [
    { diaSemana: 1, abre: '09:00', cierra: '20:00' },
    { diaSemana: 2, abre: '09:00', cierra: '20:00' },
    { diaSemana: 3, abre: '09:00', cierra: '20:00' },
    { diaSemana: 4, abre: '09:00', cierra: '20:00' },
    { diaSemana: 5, abre: '09:00', cierra: '20:00' },
    { diaSemana: 6, abre: '09:00', cierra: '14:00' },
  ],
};

describe('HorarioPagina', () => {
  let fixture: ComponentFixture<HorarioPagina>;
  let loader: HarnessLoader;
  let http: HttpTestingController;
  const avisos = { mostrar: vi.fn() };

  beforeEach(async () => {
    avisos.mostrar.mockReset();
    TestBed.configureTestingModule({
      imports: [HorarioPagina],
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([autenticacionInterceptor])),
        provideHttpClientTesting(),
        { provide: Avisos, useValue: avisos },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    await iniciarSesionPrueba();
    fixture = TestBed.createComponent(HorarioPagina);
    loader = TestbedHarnessEnvironment.loader(fixture);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  /** Interruptor de un día por su nombre accesible ("Lunes abierto"). */
  const interruptor = async (dia: string) => {
    for (const toggle of await loader.getAllHarnesses(MatSlideToggleHarness)) {
      if ((await toggle.getAriaLabel()) === `${dia} abierto`) {
        return toggle;
      }
    }
    throw new Error(`No hay interruptor para ${dia}`);
  };
  /** Campo "Abre"/"Cierra" de la fila de un día (0 = lunes). */
  const hora = async (dia: number, etiqueta: 'Abre' | 'Cierra') => {
    const filas = loader.getAllChildLoaders('li.dia');
    const fila = (await filas)[dia];
    return fila.getHarness(MatFormFieldHarness.with({ floatingLabelText: etiqueta }));
  };
  const escribirHora = async (dia: number, etiqueta: 'Abre' | 'Cierra', valor: string) =>
    (await (await hora(dia, etiqueta)).getControl(MatInputHarness))!.setValue(valor);
  const esperarTexto = (esperado: string) =>
    vi.waitFor(() => {
      fixture.detectChanges();
      expect(texto()).toContain(esperado);
    });

  async function cargar(horario = HORARIO): Promise<void> {
    http.expectOne(URL).flush(horario);
    await fixture.whenStable();
  }

  async function guardar(): Promise<void> {
    await (await loader.getHarness(MatButtonHarness.with({ text: 'Guardar horario' }))).click();
    await fixture.whenStable();
  }

  it('muestra los 7 días de lunes a domingo; el que no viene está cerrado', async () => {
    expect(fixture.nativeElement.querySelector('mat-progress-bar')).not.toBeNull();
    await cargar();
    const nombres = [...(fixture.nativeElement as HTMLElement).querySelectorAll('h3')].map((h) =>
      h.textContent?.trim(),
    );
    expect(nombres).toEqual([
      'Lunes',
      'Martes',
      'Miércoles',
      'Jueves',
      'Viernes',
      'Sábado',
      'Domingo',
    ]);
    expect(await (await interruptor('Lunes')).isChecked()).toBe(true);
    expect(await (await interruptor('Domingo')).isChecked()).toBe(false);
    expect(texto()).toContain('Cerrado todo el día');
    expect(await (await (await hora(5, 'Cierra')).getControl(MatInputHarness))!.getValue()).toBe(
      '14:00',
    );
  });

  it('muestra un error con opción de reintentar si no carga', async () => {
    http.expectOne(URL).flush({ detail: 'Algo salió mal' }, { status: 500, statusText: 'Error' });
    await fixture.whenStable();
    expect(texto()).toContain('Algo salió mal');
    expect(avisos.mostrar).not.toHaveBeenCalled();
  });

  it('envía solo los días abiertos y avisa al guardar', async () => {
    await cargar();
    await (await interruptor('Sábado')).toggle();
    await (await interruptor('Domingo')).toggle();
    await escribirHora(6, 'Abre', '10:00');
    await escribirHora(6, 'Cierra', '13:30');
    await guardar();

    const req = http.expectOne(URL);
    expect(req.request.method).toBe('PUT');
    const esperado = {
      dias: [...HORARIO.dias.slice(0, 5), { diaSemana: 7, abre: '10:00', cierra: '13:30' }],
    };
    expect(req.request.body).toEqual(esperado);
    req.flush(esperado);
    await vi.waitFor(() => expect(avisos.mostrar).toHaveBeenCalledWith('Horario guardado.'));
  });

  it('permite cerrar toda la semana', async () => {
    await cargar({ dias: [{ diaSemana: 1, abre: '09:00', cierra: '18:00' }] });
    await (await interruptor('Lunes')).toggle();
    await guardar();
    const req = http.expectOne(URL);
    expect(req.request.body).toEqual({ dias: [] });
    req.flush({ dias: [] });
    await vi.waitFor(() => expect(avisos.mostrar).toHaveBeenCalled());
  });

  it('exige las horas de un día abierto', async () => {
    await cargar();
    await (await interruptor('Domingo')).toggle();
    await guardar();
    expect(await (await hora(6, 'Abre')).getTextErrors()).toEqual(['Ingresa la hora de apertura']);
    expect(await (await hora(6, 'Cierra')).getTextErrors()).toEqual(['Ingresa la hora de cierre']);
    http.expectNone(URL);
  });

  it.each(['09:00', '08:59'])(
    'rechaza que cierre (%s) no sea posterior a la apertura',
    async (cierra) => {
      await cargar();
      await escribirHora(0, 'Cierra', cierra);
      await guardar();
      expect(await (await hora(0, 'Cierra')).getTextErrors()).toEqual([
        'Debe ser posterior a la hora de apertura',
      ]);
      http.expectNone(URL);
    },
  );

  it('marca la fila correcta con el error del servidor (índice de la lista enviada)', async () => {
    await cargar({ dias: [{ diaSemana: 3, abre: '09:00', cierra: '18:00' }] });
    await guardar();
    // dias[0] de lo enviado es el miércoles (fila 2).
    http.expectOne(URL).flush(
      {
        status: 400,
        detail: 'Revisa los datos enviados',
        errores: [{ campo: 'dias[0].cierra', mensaje: 'debe ser posterior a la hora de apertura' }],
      },
      { status: 400, statusText: 'Bad Request' },
    );
    await esperarTexto('Revisa los campos marcados.');
    expect(await (await hora(2, 'Cierra')).getTextErrors()).toEqual([
      'Debe ser posterior a la hora de apertura',
    ]);
  });

  it('muestra los errores de toda la semana', async () => {
    await cargar();
    await guardar();
    http.expectOne(URL).flush(
      {
        status: 400,
        detail: 'Revisa los datos enviados',
        errores: [{ campo: 'dias', mensaje: 'no puede repetir un día de la semana' }],
      },
      { status: 400, statusText: 'Bad Request' },
    );
    await esperarTexto('El horario no puede repetir un día de la semana.');
  });

  it('descarta los cambios', async () => {
    await cargar();
    await (await interruptor('Lunes')).toggle();
    expect(await (await interruptor('Lunes')).isChecked()).toBe(false);
    await (await loader.getHarness(MatButtonHarness.with({ text: 'Descartar cambios' }))).click();
    expect(await (await interruptor('Lunes')).isChecked()).toBe(true);
    expect(fixture.componentInstance.tieneCambiosSinGuardar()).toBe(false);
  });

  const botonDescartar = () =>
    loader.getHarness(MatButtonHarness.with({ text: 'Descartar cambios' }));

  it('indica si hay cambios sin guardar (para avisar al salir)', async () => {
    await cargar();
    expect(fixture.componentInstance.tieneCambiosSinGuardar()).toBe(false);
    await escribirHora(0, 'Cierra', '19:00');
    expect(fixture.componentInstance.tieneCambiosSinGuardar()).toBe(true);
  });

  it('tras guardar no quedan cambios pendientes', async () => {
    await cargar();
    await escribirHora(0, 'Cierra', '19:00');
    expect(await (await botonDescartar()).isDisabled()).toBe(false);
    await guardar();
    const enviado = http.expectOne(URL);
    enviado.flush(enviado.request.body);
    await vi.waitFor(() => expect(avisos.mostrar).toHaveBeenCalledWith('Horario guardado.'));
    await fixture.whenStable();
    expect(fixture.componentInstance.tieneCambiosSinGuardar()).toBe(false);
    expect(await (await botonDescartar()).isDisabled()).toBe(true);
    const cierra = (await (await hora(0, 'Cierra')).getControl(MatInputHarness))!;
    expect(await cierra.getValue()).toBe('19:00');
  });

  it('lleva el foco al primer campo con error', async () => {
    await cargar();
    await escribirHora(4, 'Cierra', '08:00');
    await escribirHora(1, 'Cierra', '08:00');
    // El último campo escrito (viernes) no es el primero con error (martes).
    await escribirHora(4, 'Abre', '09:30');
    await guardar();
    const martes = (await (await hora(1, 'Cierra')).getControl(MatInputHarness))!;
    expect(await martes.isFocused()).toBe(true);
    http.expectNone(URL);
  });

  it('lleva el foco al campo marcado por el servidor', async () => {
    await cargar({ dias: [{ diaSemana: 3, abre: '09:00', cierra: '18:00' }] });
    await guardar();
    http.expectOne(URL).flush(
      {
        status: 400,
        detail: 'Revisa los datos enviados',
        errores: [
          { campo: 'dias[0].abre', mensaje: 'debe tener el formato HH:mm (00:00 a 23:59)' },
        ],
      },
      { status: 400, statusText: 'Bad Request' },
    );
    await esperarTexto('Revisa los campos marcados.');
    const abre = (await (await hora(2, 'Abre')).getControl(MatInputHarness))!;
    await vi.waitFor(async () => {
      fixture.detectChanges();
      expect(await abre.isFocused()).toBe(true);
    });
  });

  it.each([
    [
      'dias[0].diaSemana',
      'debe ser menor que o igual a 7',
      'El día de la semana debe ser menor que o igual a 7.',
    ],
    ['dias[1]', 'no debe ser nulo', 'Un día del horario no debe ser nulo.'],
  ])(
    'muestra como mensaje general el error de %s y lo enfoca',
    async (campo, mensaje, esperado) => {
      await cargar();
      await guardar();
      http
        .expectOne(URL)
        .flush(
          { status: 400, detail: 'Revisa los datos enviados', errores: [{ campo, mensaje }] },
          { status: 400, statusText: 'Bad Request' },
        );
      await esperarTexto(esperado);
      await vi.waitFor(() => {
        fixture.detectChanges();
        expect(document.activeElement?.textContent).toContain(esperado);
      });
    },
  );
});
