import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Avisos } from '../../core/avisos/avisos';
import {
  autenticacionInterceptor,
  ERROR_EN_PAGINA,
} from '../../core/sesion/autenticacion-interceptor';
import { iniciarSesionPrueba } from '../../testing/sesion-prueba';
import { ConfiguracionApi } from './configuracion-api';
import { REGLAS_PRUEBA } from '../../testing/datos-prueba';

const BASE = `${environment.apiUrl}/api/admin/configuracion`;

describe('ConfiguracionApi', () => {
  let api: ConfiguracionApi;
  let http: HttpTestingController;
  const avisos = { mostrar: vi.fn() };

  beforeEach(async () => {
    avisos.mostrar.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([autenticacionInterceptor])),
        provideHttpClientTesting(),
        { provide: Avisos, useValue: avisos },
      ],
    });
    api = TestBed.inject(ConfiguracionApi);
    http = TestBed.inject(HttpTestingController);
    await iniciarSesionPrueba(['ADMIN'], 'tok-admin');
  });

  afterEach(() => http.verify());

  it('lee reglas, horario y feriados con el token y sin aviso del interceptor', async () => {
    const [reglas, horario, feriados] = TestBed.runInInjectionContext(() => [
      api.reglas(),
      api.horario(),
      api.feriados(),
    ]);
    TestBed.tick();

    const reqReglas = http.expectOne(`${BASE}/reglas`);
    expect(reqReglas.request.method).toBe('GET');
    expect(reqReglas.request.headers.get('Authorization')).toBe('Bearer tok-admin');
    expect(reqReglas.request.context.get(ERROR_EN_PAGINA)).toBe(true);
    reqReglas.flush(REGLAS_PRUEBA);

    http.expectOne(`${BASE}/horario`).flush({ dias: [] });
    http.expectOne(`${BASE}/feriados`).flush({ status: 500 }, { status: 500, statusText: 'Error' });
    await TestBed.inject(ApplicationRef).whenStable();

    expect(reglas.value()).toEqual(REGLAS_PRUEBA);
    expect(horario.value()).toEqual({ dias: [] });
    expect(feriados.error()).toBeTruthy();
    expect(avisos.mostrar).not.toHaveBeenCalled();
  });

  it('guarda las reglas con PUT', async () => {
    const { zonaHoraria: _z, ...cuerpo } = REGLAS_PRUEBA;
    const respuesta = firstValueFrom(api.guardarReglas(cuerpo));
    const req = http.expectOne(`${BASE}/reglas`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(cuerpo);
    req.flush(REGLAS_PRUEBA);
    expect(await respuesta).toEqual(REGLAS_PRUEBA);
  });

  it('reemplaza el horario con PUT', async () => {
    const horario = { dias: [{ diaSemana: 1 as const, abre: '09:00', cierra: '18:00' }] };
    const respuesta = firstValueFrom(api.guardarHorario(horario));
    const req = http.expectOne(`${BASE}/horario`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(horario);
    req.flush(horario);
    expect(await respuesta).toEqual(horario);
  });

  it('crea un feriado con POST y lo borra con DELETE', async () => {
    const creado = firstValueFrom(
      api.crearFeriado({ fecha: '2027-01-01', descripcion: 'Año Nuevo' }),
    );
    const post = http.expectOne(`${BASE}/feriados`);
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual({ fecha: '2027-01-01', descripcion: 'Año Nuevo' });
    post.flush(
      { id: 'f-1', fecha: '2027-01-01', descripcion: 'Año Nuevo' },
      { status: 201, statusText: 'Created' },
    );
    expect((await creado).id).toBe('f-1');

    const borrado = firstValueFrom(api.borrarFeriado('f-1'), { defaultValue: undefined });
    const del = http.expectOne(`${BASE}/feriados/f-1`);
    expect(del.request.method).toBe('DELETE');
    del.flush(null, { status: 204, statusText: 'No Content' });
    await borrado;
  });
});
