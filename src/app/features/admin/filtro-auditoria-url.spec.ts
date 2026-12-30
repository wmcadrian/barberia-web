import { convertToParamMap } from '@angular/router';
import { filtroDesdeUrl, urlDesdeFiltro } from './filtro-auditoria-url';

describe('filtro de auditoría en la URL', () => {
  it('sin parámetros usa la primera página de 20', () => {
    expect(filtroDesdeUrl(convertToParamMap({}))).toEqual({
      entidad: '',
      accion: '',
      desde: '',
      hasta: '',
      pagina: 0,
      tamano: 20,
    });
  });

  it('lee los filtros y descarta fechas, páginas y tamaños no válidos', () => {
    expect(
      filtroDesdeUrl(
        convertToParamMap({
          entidad: ' FERIADO ',
          accion: 'CREAR',
          desde: '2026-02-29',
          hasta: '2026-12-31',
          pagina: '1.5',
          tamano: '0',
        }),
      ),
    ).toEqual({
      entidad: 'FERIADO',
      accion: 'CREAR',
      desde: '',
      hasta: '2026-12-31',
      pagina: 0,
      tamano: 20,
    });
    expect(filtroDesdeUrl(convertToParamMap({ pagina: '4', tamano: '100' }))).toMatchObject({
      pagina: 4,
      tamano: 100,
    });
    expect(filtroDesdeUrl(convertToParamMap({ tamano: '101' })).tamano).toBe(20);
  });

  it('acepta páginas hasta 10000, como el backend', () => {
    expect(filtroDesdeUrl(convertToParamMap({ pagina: '10000' })).pagina).toBe(10000);
    expect(filtroDesdeUrl(convertToParamMap({ pagina: '10001' })).pagina).toBe(0);
  });

  it('descarta las fechas fuera de los límites y una entidad de más de 40 caracteres', () => {
    const limites = { minimo: '2025-12-30', maximo: '2026-12-30' };
    expect(
      filtroDesdeUrl(
        convertToParamMap({ desde: '2025-12-29', hasta: '2026-12-31', entidad: 'X'.repeat(41) }),
        limites,
      ),
    ).toMatchObject({ desde: '', hasta: '', entidad: '' });
    expect(
      filtroDesdeUrl(
        convertToParamMap({ desde: '2025-12-30', hasta: '2026-12-30', entidad: 'X'.repeat(40) }),
        limites,
      ),
    ).toMatchObject({ desde: '2025-12-30', hasta: '2026-12-30', entidad: 'X'.repeat(40) });
  });

  it('si hasta es anterior a desde, vacía hasta', () => {
    expect(
      filtroDesdeUrl(convertToParamMap({ desde: '2026-12-10', hasta: '2026-12-09' })),
    ).toMatchObject({ desde: '2026-12-10', hasta: '' });
  });

  it('escribe en la URL solo los filtros con valor y lo que no es por defecto', () => {
    expect(
      urlDesdeFiltro({
        entidad: '',
        accion: 'BORRAR',
        desde: '',
        hasta: '',
        pagina: 0,
        tamano: 20,
      }),
    ).toEqual({ accion: 'BORRAR' });
    expect(
      urlDesdeFiltro({
        entidad: 'FERIADO',
        accion: '',
        desde: '2026-12-01',
        hasta: '2026-12-31',
        pagina: 2,
        tamano: 50,
      }),
    ).toEqual({
      entidad: 'FERIADO',
      desde: '2026-12-01',
      hasta: '2026-12-31',
      pagina: 2,
      tamano: 50,
    });
  });
});
