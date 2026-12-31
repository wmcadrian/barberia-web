import { registerLocaleData } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import localeEsPe from '@angular/common/locales/es-PE';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { LOCALE_ID } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatDialogHarness } from '@angular/material/dialog/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { Servicio } from '../../core/api/modelos';
import { Avisos } from '../../core/avisos/avisos';
import { SERVICIO_PRUEBA } from '../../testing/datos-prueba';
import { ServiciosPagina } from './servicios-pagina';

const URL = `${environment.apiUrl}/api/admin/servicios`;
const INACTIVO: Servicio = {
  ...SERVICIO_PRUEBA,
  id: 's-2',
  nombre: 'Barba',
  descripcion: null,
  activo: false,
  seOfrece: false,
  motivoNoSeOfrece: 'INACTIVO',
  barberos: [],
};

registerLocaleData(localeEsPe);

describe('ServiciosPagina', () => {
  let fixture: ComponentFixture<ServiciosPagina>;
  let raiz: HarnessLoader;
  let http: HttpTestingController;
  const avisos = { mostrar: vi.fn() };

  beforeEach(() => {
    avisos.mostrar.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Avisos, useValue: avisos },
        { provide: LOCALE_ID, useValue: 'es-PE' },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ServiciosPagina);
    raiz = TestbedHarnessEnvironment.documentRootLoader(fixture);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  const elemento = () => fixture.nativeElement as HTMLElement;
  const texto = () => (elemento().textContent ?? '').replace(/\s+/g, ' ');
  const tarjeta = (nombre: string) =>
    [...elemento().querySelectorAll('li')].find((li) => li.textContent?.includes(nombre))!;
  const boton = (nombre: string) =>
    [...elemento().querySelectorAll('button')].find(
      (b) => b.getAttribute('aria-label') === nombre,
    )!;

  async function cargar(servicios: Servicio[]): Promise<void> {
    http.expectOne(URL).flush(servicios);
    await fixture.whenStable();
  }

  async function responderDialogo(opcion: string): Promise<string> {
    const dialogo = await raiz.getHarness(MatDialogHarness);
    const contenido = await dialogo.getContentText();
    await (await dialogo.getHarness(MatButtonHarness.with({ text: opcion }))).click();
    // El diálogo avisa su resultado al terminar de cerrarse.
    await vi.waitFor(async () => {
      expect(await raiz.getAllHarnesses(MatDialogHarness)).toEqual([]);
    });
    return contenido;
  }

  it('muestra todos los servicios con duración, precio, barberos y estado', async () => {
    expect(elemento().querySelector('mat-progress-bar')).not.toBeNull();
    await cargar([INACTIVO, SERVICIO_PRUEBA]);
    const corte = tarjeta('Corte clásico').textContent!.replace(/\s+/g, ' ');
    expect(corte).toContain('30 min · S/ 25.00');
    expect(corte).toContain('Incluye lavado');
    expect(corte).toContain('Ana, Luis (inactivo)');
    expect(corte).toContain('Activo');
    expect(corte).not.toContain('No se ofrece');
    const barba = tarjeta('Barba').textContent!;
    expect(barba).toContain('Inactivo');
    expect(barba).toContain('ninguno');
    expect(barba).toContain('No se ofrece al reservar: está inactivo.');
    expect(boton('Reactivar Barba')).toBeTruthy();
    expect(
      elemento().querySelector('[aria-label="Editar Corte clásico"]')?.getAttribute('href'),
    ).toBe('/admin/servicios/s-1');
  });

  it.each([
    ['SIN_BARBEROS', 'ningún barbero activo lo realiza'],
    ['SIN_YAPE', 'ninguno de sus barberos activos tiene Yape registrado'],
  ] as const)('avisa si un servicio activo no se ofrece por %s', async (motivo, esperado) => {
    await cargar([{ ...SERVICIO_PRUEBA, seOfrece: false, motivoNoSeOfrece: motivo }]);
    expect(texto()).toContain(`No se ofrece al reservar: ${esperado}`);
  });

  it('muestra el estado vacío', async () => {
    await cargar([]);
    expect(texto()).toContain('Todavía no hay servicios');
  });

  it('muestra el error de carga con Reintentar', async () => {
    http.expectOne(URL).flush({ detail: 'Algo salió mal' }, { status: 500, statusText: 'Error' });
    await fixture.whenStable();
    expect(elemento().querySelector('[role="alert"]')?.textContent).toBe('Algo salió mal');
    [...elemento().querySelectorAll('button')]
      .find((b) => b.textContent?.trim() === 'Reintentar')!
      .click();
    fixture.detectChanges();
    await cargar([SERVICIO_PRUEBA]);
    expect(texto()).toContain('Corte clásico');
  });

  it('pide confirmación al desactivar y aclara que las citas se mantienen', async () => {
    await cargar([SERVICIO_PRUEBA]);
    boton('Desactivar Corte clásico').click();
    expect(await responderDialogo('Cancelar')).toContain('Las citas ya reservadas se mantienen');
    http.expectNone(`${URL}/s-1/desactivar`);

    boton('Desactivar Corte clásico').click();
    await responderDialogo('Desactivar');
    http
      .expectOne(`${URL}/s-1/desactivar`)
      .flush({ ...SERVICIO_PRUEBA, activo: false, seOfrece: false, motivoNoSeOfrece: 'INACTIVO' });
    await fixture.whenStable();
    expect(avisos.mostrar).toHaveBeenCalledWith('Servicio desactivado.');
    expect(boton('Reactivar Corte clásico')).toBeTruthy();
  });

  it('reactiva una sola vez aunque se pulse dos veces, y avisa si aún no se ofrece', async () => {
    await cargar([INACTIVO]);
    boton('Reactivar Barba').click();
    boton('Reactivar Barba').click();
    fixture.detectChanges();
    expect(boton('Reactivar Barba').getAttribute('aria-disabled')).toBe('true');
    http
      .expectOne(`${URL}/s-2/activar`)
      .flush({ ...INACTIVO, activo: true, motivoNoSeOfrece: 'SIN_BARBEROS' });
    await fixture.whenStable();
    expect(avisos.mostrar).toHaveBeenCalledWith(
      'Servicio reactivado. No se ofrece al reservar: ningún barbero activo lo realiza.',
    );
    expect(boton('Desactivar Barba').getAttribute('aria-disabled')).toBeNull();
  });

  it('si no se puede reactivar, muestra el error en la tarjeta y deja reintentar', async () => {
    await cargar([INACTIVO, SERVICIO_PRUEBA]);
    boton('Reactivar Barba').click();
    http
      .expectOne(`${URL}/s-2/activar`)
      .flush({ detail: 'Algo salió mal' }, { status: 500, statusText: 'Error' });
    await fixture.whenStable();
    expect(tarjeta('Barba').querySelector('[role="alert"]')?.textContent).toBe('Algo salió mal');
    expect(boton('Reactivar Barba').getAttribute('aria-disabled')).toBeNull();
    expect(avisos.mostrar).not.toHaveBeenCalled();
  });

  it('si el servicio ya no existe, recarga la lista sin perder el mensaje ni el foco', async () => {
    await cargar([INACTIVO, SERVICIO_PRUEBA]);
    boton('Reactivar Barba').click();
    http
      .expectOne(`${URL}/s-2/activar`)
      .flush({ detail: 'El servicio no existe' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    await cargar([SERVICIO_PRUEBA]);
    expect(tarjeta('Barba')).toBeUndefined();
    expect(document.activeElement?.getAttribute('role')).toBe('alert');
    expect(document.activeElement?.textContent).toBe(
      '"Barba": El servicio no existe. Volvimos a cargar la lista.',
    );
  });
});
