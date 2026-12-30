import { TestBed } from '@angular/core/testing';
import { DateAdapter } from '@angular/material/core';
import { provideAdaptadorFechas } from './adaptador-fechas';
import {
  aFechaIso,
  desdeFechaIso,
  esFechaIso,
  fechaHoraEn,
  hoyEn,
  sumarAnios,
  sumarMeses,
} from './fechas';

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

  it('sumarMeses resta o suma meses y ajusta al último día del mes', () => {
    expect(sumarMeses('2026-12-30', -12)).toBe('2025-12-30');
    expect(sumarMeses('2027-03-31', -1)).toBe('2027-02-28');
    expect(sumarMeses('2028-03-31', -1)).toBe('2028-02-29');
    expect(sumarMeses('2026-01-15', -1)).toBe('2025-12-15');
    expect(sumarMeses('2026-11-30', 2)).toBe('2027-01-30');
  });

  it('esFechaIso acepta solo fechas yyyy-MM-dd que existen', () => {
    expect(esFechaIso('2028-02-29')).toBe(true);
    expect(esFechaIso('2026-02-29')).toBe(false);
    expect(esFechaIso('2026-1-05')).toBe(false);
    expect(esFechaIso('hoy')).toBe(false);
  });

  it('fechaHoraEn muestra un instante UTC en la hora de Lima (12 h)', () => {
    const normal = (texto: string) => texto.replace(/\s/g, ' ');
    // 2027-01-01 03:05 UTC = 2026-12-31 22:05 en Lima.
    expect(normal(fechaHoraEn('2027-01-01T03:05:09Z'))).toBe('31 dic. 2026, 10:05 p. m.');
    expect(normal(fechaHoraEn('2027-01-01T03:05:09Z', true))).toBe('31 dic. 2026, 10:05:09 p. m.');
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
