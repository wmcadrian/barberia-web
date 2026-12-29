import { TestBed } from '@angular/core/testing';
import { DateAdapter } from '@angular/material/core';
import { provideAdaptadorFechas } from './adaptador-fechas';
import { aFechaIso, desdeFechaIso, hoyEn, sumarAnios } from './fechas';

describe('fechas', () => {
  it('hoyEn usa la fecha de Lima aunque en UTC ya sea el día siguiente', () => {
    // 2027-01-01 03:00 UTC = 2026-12-31 22:00 en Lima (UTC-5).
    expect(hoyEn('America/Lima', new Date('2027-01-01T03:00:00Z'))).toBe('2026-12-31');
    expect(hoyEn('America/Lima', new Date('2027-01-01T05:00:00Z'))).toBe('2027-01-01');
  });

  it('convierte entre Date local y yyyy-MM-dd', () => {
    expect(aFechaIso(new Date(2027, 0, 5))).toBe('2027-01-05');
    expect(aFechaIso(desdeFechaIso('2028-02-29'))).toBe('2028-02-29');
  });

  it('sumarAnios lleva el 29 de febrero al 28 si el año no es bisiesto', () => {
    expect(sumarAnios('2026-12-29', 2)).toBe('2028-12-29');
    expect(sumarAnios('2028-02-29', 2)).toBe('2030-02-28');
    expect(sumarAnios('2026-02-28', 2)).toBe('2028-02-28');
  });
});

describe('AdaptadorFechas', () => {
  const adaptador = () => {
    TestBed.configureTestingModule({ providers: [provideAdaptadorFechas()] });
    return TestBed.inject(DateAdapter<Date>);
  };

  it('empieza la semana el lunes', () => {
    expect(adaptador().getFirstDayOfWeek()).toBe(1);
  });

  it('lee fechas escritas como día/mes/año', () => {
    const fecha = adaptador().parse('5/1/2027', {}) as Date;
    expect(aFechaIso(fecha)).toBe('2027-01-05');
  });

  it('rechaza fechas que no existen o con otro formato', () => {
    const a = adaptador();
    expect(a.isValid(a.parse('31/02/2027', {}) as Date)).toBe(false);
    expect(a.isValid(a.parse('mañana', {}) as Date)).toBe(false);
    expect(a.parse('', {})).toBeNull();
  });
});
