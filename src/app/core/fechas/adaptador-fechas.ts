import { Injectable, Provider } from '@angular/core';
import { DateAdapter, NativeDateAdapter, provideNativeDateAdapter } from '@angular/material/core';

/** Fecha escrita como `d/M/yyyy` (formato es-PE que muestra el datepicker). */
const FECHA_ESCRITA = /^\s*(\d{1,2})\/(\d{1,2})\/(\d{4})\s*$/;

/**
 * Adaptador de fechas del datepicker: semana de lunes a domingo y lectura de fechas
 * escritas como día/mes/año (el adaptador nativo las leería como mes/día/año).
 */
@Injectable()
export class AdaptadorFechas extends NativeDateAdapter {
  override getFirstDayOfWeek(): number {
    return 1;
  }

  override parse(valor: unknown, formato: object): Date | null {
    if (typeof valor === 'string') {
      const coincidencia = FECHA_ESCRITA.exec(valor);
      if (!coincidencia) {
        return valor.trim() ? this.invalid() : null;
      }
      const [dia, mes, anio] = coincidencia.slice(1).map(Number);
      const fecha = new Date(anio, mes - 1, dia);
      // Rechaza fechas que no existen (31/02/2027 no pasa a marzo).
      return fecha.getMonth() === mes - 1 && fecha.getDate() === dia ? fecha : this.invalid();
    }
    return super.parse(valor, formato);
  }
}

/** Proveedores del datepicker (usar en las páginas que lo tienen). */
export function provideAdaptadorFechas(): Provider[] {
  return [
    ...(provideNativeDateAdapter() as Provider[]),
    { provide: DateAdapter, useClass: AdaptadorFechas },
  ];
}
