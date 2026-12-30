import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef, Injector, runInInjectionContext, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { FiltroAuditoria } from '../../core/api/modelos';
import { ERROR_EN_PAGINA } from '../../core/sesion/autenticacion-interceptor';
import { AuditoriaApi, parametrosAuditoria } from './auditoria-api';

const URL = `${environment.apiUrl}/api/admin/auditoria`;
const SIN_FILTROS: FiltroAuditoria = {
  entidad: '',
  accion: '',
  desde: '',
  hasta: '',
  pagina: 0,
  tamano: 20,
};

describe('AuditoriaApi', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const enContexto = <T>(fn: () => T) => runInInjectionContext(TestBed.inject(Injector), fn);

  it('no envía los filtros vacíos; la página y el tamaño siempre', () => {
    expect(parametrosAuditoria(SIN_FILTROS)).toEqual({ pagina: '0', tamano: '20' });
    expect(
      parametrosAuditoria({ ...SIN_FILTROS, entidad: 'FERIADO', hasta: '2026-12-31', pagina: 3 }),
    ).toEqual({ entidad: 'FERIADO', hasta: '2026-12-31', pagina: '3', tamano: '20' });
  });

  it('consulta los registros con los filtros y vuelve a consultar si cambian', async () => {
    const filtro = signal(SIN_FILTROS);
    const registros = enContexto(() => TestBed.inject(AuditoriaApi).registros(filtro));
    TestBed.inject(ApplicationRef).tick();
    let req = http.expectOne(`${URL}?pagina=0&tamano=20`);
    expect(req.request.method).toBe('GET');
    // La página muestra el error: el interceptor no repite el aviso.
    expect(req.request.context.get(ERROR_EN_PAGINA)).toBe(true);
    req.flush({ contenido: [], pagina: 0, tamano: 20, totalElementos: 0, totalPaginas: 0 });
    await TestBed.inject(ApplicationRef).whenStable();
    expect(registros.value()?.totalElementos).toBe(0);

    filtro.set({ ...SIN_FILTROS, accion: 'BORRAR', tamano: 50 });
    TestBed.inject(ApplicationRef).tick();
    req = http.expectOne(`${URL}?accion=BORRAR&pagina=0&tamano=50`);
    req.flush({ contenido: [], pagina: 0, tamano: 50, totalElementos: 0, totalPaginas: 0 });
  });

  it('pide el catálogo', () => {
    enContexto(() => TestBed.inject(AuditoriaApi).catalogo());
    TestBed.inject(ApplicationRef).tick();
    const req = http.expectOne(`${URL}/catalogo`);
    expect(req.request.method).toBe('GET');
    expect(req.request.context.get(ERROR_EN_PAGINA)).toBe(true);
    req.flush({ entidades: [], acciones: [], retencionMeses: 12 });
  });
});
