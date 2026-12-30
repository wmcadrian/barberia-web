import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { BreakpointObserver, BreakpointState } from '@angular/cdk/layout';
import { registerLocaleData } from '@angular/common';
import localeEsPe from '@angular/common/locales/es-PE';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatDatepickerInputHarness } from '@angular/material/datepicker/testing';
import { MatDialogHarness } from '@angular/material/dialog/testing';
import { MatFormFieldHarness } from '@angular/material/form-field/testing';
import { MatPaginatorHarness } from '@angular/material/paginator/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { MatTableHarness } from '@angular/material/table/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { BehaviorSubject } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CatalogoAuditoria, Pagina, RegistroAuditoria } from '../../core/api/modelos';
import { Avisos } from '../../core/avisos/avisos';
import { autenticacionInterceptor } from '../../core/sesion/autenticacion-interceptor';
import { aFechaIso, desdeFechaIso, hoyEn, sumarMeses } from '../../core/fechas/fechas';
import { iniciarSesionPrueba } from '../../testing/sesion-prueba';
import { AuditoriaPagina } from './auditoria-pagina';

const URL = `${environment.apiUrl}/api/admin/auditoria`;
const URL_CATALOGO = `${URL}/catalogo`;

const CATALOGO: CatalogoAuditoria = {
  entidades: [
    {
      codigo: 'REGLAS_NEGOCIO',
      etiqueta: 'Reglas del negocio',
      campos: [{ clave: 'intervaloInicioMin', etiqueta: 'Intervalo entre inicios (min)' }],
    },
    {
      codigo: 'HORARIO_APERTURA',
      etiqueta: 'Horario de apertura',
      campos: [
        { clave: 'dias', etiqueta: 'Días' },
        { clave: 'diaSemana', etiqueta: 'Día', valores: { '1': 'Lunes', '2': 'Martes' } },
        { clave: 'abre', etiqueta: 'Abre' },
        { clave: 'cierra', etiqueta: 'Cierra' },
      ],
    },
    {
      codigo: 'FERIADO',
      etiqueta: 'Feriado',
      campos: [
        { clave: 'fecha', etiqueta: 'Fecha' },
        { clave: 'descripcion', etiqueta: 'Descripción' },
      ],
    },
  ],
  acciones: [
    { codigo: 'CREAR', etiqueta: 'Creación' },
    { codigo: 'ACTUALIZAR', etiqueta: 'Modificación' },
    { codigo: 'BORRAR', etiqueta: 'Eliminación' },
  ],
  retencionMeses: 12,
};

const HORARIO: RegistroAuditoria = {
  id: 7,
  // 15:45:07 UTC = 10:45:07 a. m. en Lima.
  fecha: '2026-12-29T15:45:07Z',
  actor: 'admin@barberia.pe',
  usuarioId: '6b1f6c1e-1111-4a4a-9c9c-000000000001',
  entidad: 'HORARIO_APERTURA',
  etiquetaEntidad: 'Horario de apertura',
  entidadId: 'sede-1',
  accion: 'ACTUALIZAR',
  etiquetaAccion: 'Modificación',
  valorAnterior: {
    dias: [
      { diaSemana: 1, abre: '09:00', cierra: '18:00' },
      { diaSemana: 2, abre: '09:00', cierra: '18:00' },
    ],
  },
  valorNuevo: {
    dias: [
      { diaSemana: 1, abre: '09:00', cierra: '18:00' },
      { diaSemana: 2, abre: '10:00', cierra: '19:00' },
    ],
  },
};

const FERIADO: RegistroAuditoria = {
  id: 6,
  // 03:00 UTC del 29 = 10:00 p. m. del 28 en Lima.
  fecha: '2026-12-29T03:00:00Z',
  actor: 'Sistema',
  usuarioId: null,
  entidad: 'FERIADO',
  etiquetaEntidad: 'Feriado',
  entidadId: 'f-1',
  accion: 'CREAR',
  etiquetaAccion: 'Creación',
  valorAnterior: null,
  valorNuevo: { fecha: '2027-07-28', descripcion: 'Fiestas Patrias' },
};

const FERIADO_BORRADO: RegistroAuditoria = {
  ...FERIADO,
  id: 5,
  accion: 'BORRAR',
  etiquetaAccion: 'Eliminación',
  valorAnterior: { fecha: '2027-07-28', descripcion: 'Fiestas Patrias' },
  valorNuevo: null,
};

function pagina(
  contenido: RegistroAuditoria[],
  extra: Partial<Pagina<RegistroAuditoria>> = {},
): Pagina<RegistroAuditoria> {
  return {
    contenido,
    pagina: 0,
    tamano: 20,
    totalElementos: contenido.length,
    totalPaginas: contenido.length ? 1 : 0,
    ...extra,
  };
}

/** Fecha `yyyy-MM-dd` como se escribe en el campo (día/mes/año). */
const escrita = (iso: string) => {
  const [a, m, d] = iso.split('-').map(Number);
  return `${d}/${m}/${a}`;
};

registerLocaleData(localeEsPe);

describe('AuditoriaPagina', () => {
  let harness: RouterTestingHarness;
  let loader: HarnessLoader;
  let documento: HarnessLoader;
  let http: HttpTestingController;
  let router: Router;
  const avisos = { mostrar: vi.fn() };
  const estrecho = new BehaviorSubject<BreakpointState>({ matches: false, breakpoints: {} });

  async function abrir(url = '/admin/auditoria'): Promise<void> {
    avisos.mostrar.mockReset();
    estrecho.next({ matches: false, breakpoints: {} });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'admin/auditoria', component: AuditoriaPagina }]),
        provideHttpClient(withInterceptors([autenticacionInterceptor])),
        provideHttpClientTesting(),
        { provide: Avisos, useValue: avisos },
        { provide: LOCALE_ID, useValue: 'es-PE' },
        { provide: BreakpointObserver, useValue: { observe: () => estrecho } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    await iniciarSesionPrueba();
    harness = await RouterTestingHarness.create();
    // Sin esperar estabilidad: las peticiones quedan pendientes hasta que cada prueba responda.
    void harness.navigateByUrl(url);
    await vi.waitFor(() => expect(harness.routeNativeElement).not.toBeNull());
    harness.detectChanges();
    loader = TestbedHarnessEnvironment.loader(harness.fixture);
    documento = TestbedHarnessEnvironment.documentRootLoader(harness.fixture);
  }

  afterEach(() => http.verify());

  const texto = () => harness.routeNativeElement?.textContent ?? '';
  const peticionRegistros = () => http.expectOne((req) => req.url === URL && req.method === 'GET');
  const parametros = (req: TestRequest) =>
    Object.fromEntries(req.request.params.keys().map((k) => [k, req.request.params.get(k)]));

  async function responder(
    respuesta: Pagina<RegistroAuditoria> = pagina([HORARIO, FERIADO]),
    catalogo = true,
  ): Promise<TestRequest> {
    if (catalogo) {
      http.expectOne(URL_CATALOGO).flush(CATALOGO);
    }
    const req = peticionRegistros();
    req.flush(respuesta);
    await harness.fixture.whenStable();
    return req;
  }

  /**
   * Una acción de harness que consulta de nuevo no termina hasta que la app está estable, y
   * con la petición pendiente no lo está: se espera la petición, se responde y luego la acción.
   */
  async function conConsulta(
    accion: Promise<unknown>,
    respuesta: Pagina<RegistroAuditoria> = pagina([HORARIO]),
  ): Promise<TestRequest> {
    const req = await vi.waitFor(() => {
      harness.detectChanges();
      return peticionRegistros();
    });
    req.flush(respuesta);
    await accion;
    await harness.fixture.whenStable();
    return req;
  }

  async function filas(): Promise<string[][]> {
    const tabla = await loader.getHarness(MatTableHarness);
    return tabla.getCellTextByIndex();
  }

  const boton = (texto: string) => loader.getHarness(MatButtonHarness.with({ text: texto }));
  const select = async (etiqueta: string) =>
    (await (
      await loader.getHarness(MatFormFieldHarness.with({ floatingLabelText: etiqueta }))
    ).getControl(MatSelectHarness))!;
  const campoFecha = (etiqueta: string) =>
    loader.getHarness(MatFormFieldHarness.with({ floatingLabelText: etiqueta }));
  const inputFecha = async (etiqueta: string) =>
    (await (await campoFecha(etiqueta)).getControl(MatDatepickerInputHarness))!;

  it('carga el catálogo y la primera página, con la fecha y la hora de Lima', async () => {
    await abrir();
    expect(harness.routeNativeElement?.querySelector('mat-progress-bar')).not.toBeNull();
    const req = await responder();
    expect(parametros(req)).toEqual({ pagina: '0', tamano: '20' });
    expect(texto()).toContain('Se conservan los últimos 12 meses.');
    expect(texto()).toContain('2 registros');
    const [primera, segunda] = await filas();
    expect(primera.slice(0, 5)).toEqual([
      '29 dic. 2026, 10:45 a. m.',
      'admin@barberia.pe',
      'Horario de apertura',
      'Modificación',
      'sede-1',
    ]);
    expect(segunda.slice(0, 5)).toEqual([
      '28 dic. 2026, 10:00 p. m.',
      'Sistema',
      'Feriado',
      'Creación',
      'f-1',
    ]);
    expect(avisos.mostrar).not.toHaveBeenCalled();
  });

  it('las opciones de los filtros salen del catálogo', async () => {
    await abrir();
    await responder();
    const entidad = await select('Entidad');
    await entidad.open();
    expect(await Promise.all((await entidad.getOptions()).map((o) => o.getText()))).toEqual([
      'Todas',
      'Reglas del negocio',
      'Horario de apertura',
      'Feriado',
    ]);
    await entidad.close();
    const accion = await select('Acción');
    await accion.open();
    expect(await Promise.all((await accion.getOptions()).map((o) => o.getText()))).toEqual([
      'Todas',
      'Creación',
      'Modificación',
      'Eliminación',
    ]);
  });

  it('lee los filtros de la URL y los envía sin los vacíos', async () => {
    const desde = sumarMeses(hoyEn(), -1);
    await abrir(`/admin/auditoria?entidad=FERIADO&accion=&desde=${desde}&pagina=2&tamano=50`);
    const req = await responder(pagina([FERIADO], { pagina: 2, tamano: 50, totalElementos: 101 }));
    expect(parametros(req)).toEqual({
      entidad: 'FERIADO',
      desde,
      pagina: '2',
      tamano: '50',
    });
    expect(await (await select('Entidad')).getValueText()).toBe('Feriado');
    expect(await (await inputFecha('Desde')).getValue()).toBe(escrita(desde));
    const paginador = await loader.getHarness(MatPaginatorHarness);
    expect(await paginador.getRangeLabel()).toBe('101 – 101 de 101');
    expect(await paginador.getPageSize()).toBe(50);
  });

  it('ignora en la URL una fecha mal escrita y una página o un tamaño fuera de rango', async () => {
    await abrir('/admin/auditoria?desde=2026-02-30&hasta=ayer&pagina=-1&tamano=500');
    const req = await responder();
    expect(parametros(req)).toEqual({ pagina: '0', tamano: '20' });
  });

  it('ignora en la URL fechas fuera de los meses que se conservan o posteriores a hoy', async () => {
    const hoy = hoyEn();
    const manana = desdeFechaIso(hoy);
    manana.setDate(manana.getDate() + 1);
    // Hace 12 meses y medio: dentro de lo que acepta el backend (13), fuera de lo que se conserva.
    const antigua = desdeFechaIso(sumarMeses(hoy, -12));
    antigua.setDate(antigua.getDate() - 15);
    await abrir(`/admin/auditoria?desde=${aFechaIso(antigua)}&hasta=${aFechaIso(manana)}`);
    // Antes del catálogo se acota con los 13 meses del backend: "desde" aún vale.
    const primera = peticionRegistros();
    expect(parametros(primera)).toEqual({ desde: aFechaIso(antigua), pagina: '0', tamano: '20' });
    http.expectOne(URL_CATALOGO).flush(CATALOGO);
    // Con los 12 meses que se conservan se descarta y se vuelve a consultar sin fechas.
    const req = await vi.waitFor(() => {
      harness.detectChanges();
      expect(primera.cancelled).toBe(true);
      return peticionRegistros();
    });
    req.flush(pagina([]));
    await harness.fixture.whenStable();
    expect(parametros(req)).toEqual({ pagina: '0', tamano: '20' });
    expect(await (await inputFecha('Desde')).getValue()).toBe('');
    expect(await (await inputFecha('Hasta')).getValue()).toBe('');
  });

  it('al filtrar guarda los filtros en la URL, vuelve a la primera página y consulta', async () => {
    await abrir('/admin/auditoria?pagina=3');
    await responder(pagina([HORARIO], { pagina: 3, totalElementos: 61 }));

    await (await select('Entidad')).clickOptions({ text: 'Horario de apertura' });
    await (await select('Acción')).clickOptions({ text: 'Modificación' });
    const hoy = hoyEn();
    const haceUnMes = sumarMeses(hoy, -1);
    await (await inputFecha('Desde')).setValue(escrita(haceUnMes));
    await (await inputFecha('Hasta')).setValue(escrita(hoy));
    const req = await conConsulta((await boton('Filtrar')).click());

    expect(router.url).toBe(
      `/admin/auditoria?entidad=HORARIO_APERTURA&accion=ACTUALIZAR&desde=${haceUnMes}&hasta=${hoy}`,
    );
    expect(parametros(req)).toEqual({
      entidad: 'HORARIO_APERTURA',
      accion: 'ACTUALIZAR',
      desde: haceUnMes,
      hasta: hoy,
      pagina: '0',
      tamano: '20',
    });
    expect(texto()).toContain('1 registro');
  });

  it('no filtra si la fecha hasta es anterior a la fecha desde', async () => {
    await abrir();
    await responder();
    const hoy = hoyEn();
    await (await inputFecha('Desde')).setValue(escrita(hoy));
    await (await inputFecha('Hasta')).setValue(escrita(sumarMeses(hoy, -1)));
    await (await boton('Filtrar')).click();
    expect(await (await campoFecha('Hasta')).getTextErrors()).toEqual([
      'No puede ser anterior a la fecha desde',
    ]);
    expect(router.url).toBe('/admin/auditoria');
  });

  it('limita las fechas a los meses que se conservan y a hoy (en Lima)', async () => {
    await abrir();
    await responder();
    const hoy = hoyEn();
    const desde = await inputFecha('Desde');
    expect(await desde.getMin()).toBe(sumarMeses(hoy, -12));
    expect(await desde.getMax()).toBe(hoy);

    const anterior = desdeFechaIso(sumarMeses(hoy, -12));
    anterior.setDate(anterior.getDate() - 1);
    await desde.setValue(escrita(aFechaIso(anterior)));
    await desde.blur();
    const [error] = await (await campoFecha('Desde')).getTextErrors();
    expect(error).toMatch(/^Se conservan los últimos 12 meses: elige desde el /);
  });

  it('limpiar filtros deja la URL sin filtros', async () => {
    await abrir('/admin/auditoria?accion=BORRAR&tamano=10');
    await responder(pagina([]));
    expect(texto()).toContain('No hay registros con estos filtros.');
    expect(await (await select('Acción')).getValueText()).toBe('Eliminación');
    const req = await conConsulta((await boton('Limpiar filtros')).click(), pagina([]));
    expect(router.url).toBe('/admin/auditoria?tamano=10');
    expect(parametros(req)).toEqual({ pagina: '0', tamano: '10' });
    expect(await (await select('Acción')).getValueText()).toBe('Todas');
    expect(texto()).toContain('Todavía no hay registros de auditoría.');
  });

  it('filtrar sin cambios vuelve a consultar la misma página', async () => {
    await abrir('/admin/auditoria?entidad=FERIADO&pagina=0');
    await responder(pagina([FERIADO]));
    const req = await conConsulta((await boton('Filtrar')).click(), pagina([HORARIO, FERIADO]));
    expect(router.url).toBe('/admin/auditoria?entidad=FERIADO&pagina=0');
    expect(parametros(req)).toEqual({ entidad: 'FERIADO', pagina: '0', tamano: '20' });
    expect(texto()).toContain('2 registros');
  });

  it('mientras carga otra página sigue mostrando la tabla y el paginador', async () => {
    await abrir();
    await responder(pagina([HORARIO, FERIADO], { totalElementos: 45, totalPaginas: 3 }));
    const siguiente = harness.routeNativeElement!.querySelector<HTMLButtonElement>(
      'button[aria-label="Página siguiente"]',
    )!;
    siguiente.click();
    await vi.waitFor(() => expect(router.url).toBe('/admin/auditoria?pagina=1'));
    harness.detectChanges();
    const el = harness.routeNativeElement!;
    expect(el.querySelector('mat-progress-bar')).not.toBeNull();
    expect(el.querySelector('table')).not.toBeNull();
    expect(el.querySelector('button[aria-label="Página siguiente"]')).toBe(siguiente);
    peticionRegistros().flush(pagina([FERIADO], { pagina: 1, totalElementos: 45 }));
    await harness.fixture.whenStable();
  });

  it('cambia de página y de tamaño desde el paginador, guardándolos en la URL', async () => {
    await abrir('/admin/auditoria?entidad=FERIADO');
    await responder(pagina([HORARIO, FERIADO], { totalElementos: 45, totalPaginas: 3 }));
    const paginador = await loader.getHarness(MatPaginatorHarness);
    expect(await paginador.getRangeLabel()).toBe('1 – 20 de 45');

    let req = await conConsulta(
      paginador.goToNextPage(),
      pagina([FERIADO], { pagina: 1, totalElementos: 45, totalPaginas: 3 }),
    );
    expect(router.url).toBe('/admin/auditoria?entidad=FERIADO&pagina=1');
    expect(parametros(req)).toEqual({ entidad: 'FERIADO', pagina: '1', tamano: '20' });
    expect(await paginador.getRangeLabel()).toBe('21 – 40 de 45');

    req = await conConsulta(
      paginador.setPageSize(50),
      pagina([FERIADO], { tamano: 50, totalElementos: 45, totalPaginas: 1 }),
    );
    expect(router.url).toBe('/admin/auditoria?entidad=FERIADO&tamano=50');
    expect(parametros(req)).toEqual({ entidad: 'FERIADO', pagina: '0', tamano: '50' });
  });

  it('una página sin registros ofrece volver a la primera', async () => {
    await abrir('/admin/auditoria?pagina=9');
    await responder(pagina([], { pagina: 9, totalElementos: 3, totalPaginas: 1 }));
    expect(texto()).toContain('No hay registros en esta página.');
    const req = await conConsulta((await boton('Ir a la primera página')).click());
    expect(router.url).toBe('/admin/auditoria');
    expect(parametros(req)).toEqual({ pagina: '0', tamano: '20' });
  });

  it('muestra el estado vacío sin filtros', async () => {
    await abrir();
    await responder(pagina([]));
    expect(texto()).toContain('Todavía no hay registros de auditoría.');
    expect(await loader.getAllHarnesses(MatPaginatorHarness)).toEqual([]);
  });

  it('muestra el detalle del error con Reintentar', async () => {
    await abrir('/admin/auditoria?accion=OTRA');
    http.expectOne(URL_CATALOGO).flush(CATALOGO);
    peticionRegistros().flush(
      {
        detail: "El parámetro 'accion' tiene un tipo incorrecto",
        errores: [{ campo: 'accion', mensaje: 'tiene un tipo incorrecto' }],
      },
      { status: 400, statusText: 'Bad Request' },
    );
    await harness.fixture.whenStable();
    expect(texto()).toContain("El parámetro 'accion' tiene un tipo incorrecto");
    expect(avisos.mostrar).not.toHaveBeenCalled();

    // Clic directo: el harness esperaría a que la app esté estable y la recarga queda pendiente.
    const reintentar = [...harness.routeNativeElement!.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === 'Reintentar',
    );
    reintentar!.click();
    harness.detectChanges();
    peticionRegistros().flush(pagina([HORARIO]));
    await harness.fixture.whenStable();
    expect(texto()).toContain('1 registro');
  });

  it('si el catálogo no carga, lo muestra con Reintentar y la lista sigue', async () => {
    await abrir();
    http
      .expectOne(URL_CATALOGO)
      .flush({ detail: 'Algo salió mal' }, { status: 500, statusText: 'Error' });
    peticionRegistros().flush(pagina([FERIADO]));
    await harness.fixture.whenStable();
    expect(texto()).toContain('Algo salió mal');
    expect(texto()).toContain('1 registro');
    expect(texto()).not.toContain('Se conservan');
    expect(avisos.mostrar).not.toHaveBeenCalled();

    const reintentar = [...harness.routeNativeElement!.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === 'Reintentar',
    );
    reintentar!.click();
    harness.detectChanges();
    http.expectOne(URL_CATALOGO).flush(CATALOGO);
    await harness.fixture.whenStable();
    expect(texto()).toContain('Se conservan los últimos 12 meses.');
  });

  it('el detalle muestra el valor anterior y el nuevo y resalta lo que cambió', async () => {
    await abrir();
    await responder();
    await (
      await loader.getHarness(
        MatButtonHarness.with({
          selector:
            '[aria-label="Ver cambios: Modificación de Horario de apertura, 29 dic. 2026, 10:45 a. m."]',
        }),
      )
    ).click();
    const dialogo = await documento.getHarness(MatDialogHarness);
    expect(await dialogo.getTitleText()).toBe('Modificación · Horario de apertura');
    const contenido = await dialogo.getContentText();
    expect(contenido).toContain('29 dic. 2026, 10:45:07 a. m.');
    expect(contenido).toContain('admin@barberia.pe');
    expect(contenido).toContain('Cambió 1 de 1 campo.');

    const campo = document.querySelector('mat-dialog-container section[aria-label="Días"]')!;
    expect(campo.querySelector('h3')?.textContent).toContain('Días');
    expect(campo.textContent).toContain('Cambió');
    const [antes, despues] = [...campo.querySelectorAll('ul')].map((ul) =>
      [...ul.querySelectorAll('li')].map((li) => ({
        texto: li.textContent!.replace('(cambió)', '').trim(),
        marcada: li.classList.contains('linea-cambio'),
      })),
    );
    expect(antes).toEqual([
      { texto: 'Lunes: Abre 09:00 · Cierra 18:00', marcada: false },
      { texto: 'Martes: Abre 09:00 · Cierra 18:00', marcada: true },
    ]);
    expect(despues).toEqual([
      { texto: 'Lunes: Abre 09:00 · Cierra 18:00', marcada: false },
      { texto: 'Martes: Abre 10:00 · Cierra 19:00', marcada: true },
    ]);
    // Lo que cambió también se anuncia con texto, no solo con color.
    expect(campo.querySelectorAll('.linea-cambio .cdk-visually-hidden').length).toBe(2);
    await dialogo.close();
  });

  it('el detalle de una creación muestra solo el valor nuevo', async () => {
    await abrir();
    await responder();
    const botones = await loader.getAllHarnesses(MatButtonHarness.with({ text: 'Ver cambios' }));
    await botones[1].click();
    const dialogo = await documento.getHarness(MatDialogHarness);
    const contenido = await dialogo.getContentText();
    expect(contenido).toContain('Valor nuevo');
    expect(contenido).not.toContain('Valor anterior');
    expect(contenido).not.toContain('Cambió');
    expect(contenido).toContain('Fecha');
    expect(contenido).toContain('Descripción');
    expect(contenido).toContain('2027-07-28');
    expect(contenido).toContain('Fiestas Patrias');
    await dialogo.close();
  });

  it('el detalle de un borrado muestra solo el valor anterior', async () => {
    await abrir();
    await responder(pagina([FERIADO_BORRADO]));
    await (await boton('Ver cambios')).click();
    const dialogo = await documento.getHarness(MatDialogHarness);
    expect(await dialogo.getTitleText()).toBe('Eliminación · Feriado');
    const contenido = await dialogo.getContentText();
    expect(contenido).toContain('Valor anterior');
    expect(contenido).not.toContain('Valor nuevo');
    expect(contenido).not.toContain('Cambió');
    expect(contenido).toContain('Descripción');
    expect(contenido).toContain('Fiestas Patrias');
    expect(document.querySelectorAll('mat-dialog-container .linea-cambio').length).toBe(0);
    await dialogo.close();
  });

  it('si el catálogo no cargó, el detalle usa los nombres técnicos', async () => {
    await abrir();
    http
      .expectOne(URL_CATALOGO)
      .flush({ detail: 'Error' }, { status: 400, statusText: 'Bad Request' });
    peticionRegistros().flush(pagina([HORARIO]));
    await harness.fixture.whenStable();
    await (await boton('Ver cambios')).click();
    const dialogo = await documento.getHarness(MatDialogHarness);
    const campo = document.querySelector('mat-dialog-container section[aria-label="dias"]')!;
    expect(campo.textContent).toContain('diaSemana: 1, abre: 09:00, cierra: 18:00');
    await dialogo.close();
  });

  it('en pantallas angostas muestra cada registro en una sola columna', async () => {
    await abrir();
    await responder();
    estrecho.next({ matches: true, breakpoints: {} });
    await harness.fixture.whenStable();
    const tabla = await loader.getHarness(MatTableHarness);
    expect(await (await tabla.getHeaderRows())[0].getCellTextByIndex()).toEqual([
      'Registro',
      'Detalle',
    ]);
    const [primera] = await filas();
    expect(primera[0]).toContain('Modificación · Horario de apertura');
    expect(primera[0]).toContain('29 dic. 2026, 10:45 a. m.');
    expect(primera[0]).toContain('admin@barberia.pe');
    expect(primera[0]).toContain('Id: sede-1');
  });
});
