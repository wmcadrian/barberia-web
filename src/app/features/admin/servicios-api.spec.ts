import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { ServicioPeticion } from '../../core/api/modelos';
import { ERROR_EN_PAGINA } from '../../core/sesion/autenticacion-interceptor';
import { SERVICIO_PRUEBA } from '../../testing/datos-prueba';
import { ServiciosApi } from './servicios-api';

const BASE = `${environment.apiUrl}/api/admin/servicios`;
const PETICION: ServicioPeticion = {
  nombre: 'Corte',
  descripcion: null,
  duracionMin: 30,
  precio: 25,
  barberoIds: ['b-1'],
};

describe('ServiciosApi', () => {
  let api: ServiciosApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(ServiciosApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lee los servicios y los barberos, y un servicio solo si hay id', async () => {
    const [lista, barberos, uno] = TestBed.runInInjectionContext(() => [
      api.servicios(),
      api.barberos(),
      api.servicio(() => 's-1'),
      api.servicio(() => undefined),
    ]);
    TestBed.tick();
    const req = http.expectOne(BASE);
    expect(req.request.context.get(ERROR_EN_PAGINA)).toBe(true);
    req.flush([SERVICIO_PRUEBA]);
    http.expectOne(`${environment.apiUrl}/api/admin/barberos`).flush([]);
    http.expectOne(`${BASE}/s-1`).flush(SERVICIO_PRUEBA);
    await TestBed.inject(ApplicationRef).whenStable();
    expect(lista.value()).toEqual([SERVICIO_PRUEBA]);
    expect(barberos.value()).toEqual([]);
    expect(uno.value()).toEqual(SERVICIO_PRUEBA);
  });

  it.each([
    ['crear', 'POST', BASE, PETICION],
    ['cambiar', 'PUT', `${BASE}/s-1`, PETICION],
    ['activar', 'POST', `${BASE}/s-1/activar`, null],
    ['desactivar', 'POST', `${BASE}/s-1/desactivar`, null],
  ] as const)('%s usa %s %s', (accion, metodo, url, cuerpo) => {
    const llamada = {
      crear: () => api.crear(PETICION),
      cambiar: () => api.cambiar('s-1', PETICION),
      activar: () => api.activar('s-1'),
      desactivar: () => api.desactivar('s-1'),
    }[accion];
    const respuesta = vi.fn();
    llamada().subscribe(respuesta);
    const req = http.expectOne(url);
    expect(req.request.method).toBe(metodo);
    expect(req.request.body).toEqual(cuerpo);
    expect(req.request.context.get(ERROR_EN_PAGINA)).toBe(true);
    req.flush(SERVICIO_PRUEBA);
    expect(respuesta).toHaveBeenCalledWith(SERVICIO_PRUEBA);
  });
});
