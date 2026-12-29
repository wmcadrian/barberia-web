/** Zona horaria del negocio: las fechas "de hoy" se calculan en Lima, no en la del navegador. */
export const ZONA_NEGOCIO = 'America/Lima';

/** Fecha `yyyy-MM-dd` de un `Date` según sus campos locales (como los crea el datepicker). */
export function aFechaIso(fecha: Date): string {
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${fecha.getFullYear()}-${mes}-${dia}`;
}

/** Fecha `yyyy-MM-dd` de hoy en la zona del negocio (o en `zona`). */
export function hoyEn(zona: string = ZONA_NEGOCIO, ahora: Date = new Date()): string {
  // en-CA da el formato yyyy-MM-dd.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: zona,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(ahora);
}

/** `Date` a medianoche local de una fecha `yyyy-MM-dd` (para el datepicker). */
export function desdeFechaIso(iso: string): Date {
  const [anio, mes, dia] = iso.split('-').map(Number);
  return new Date(anio, mes - 1, dia);
}

/**
 * Suma años a una fecha `yyyy-MM-dd` como `LocalDate.plusYears` de Java:
 * el 29 de febrero pasa al 28 si el año destino no es bisiesto.
 */
export function sumarAnios(iso: string, anios: number): string {
  const [anio, mes, dia] = iso.split('-').map(Number);
  const destino = anio + anios;
  const ultimoDia = new Date(destino, mes, 0).getDate();
  return aFechaIso(new Date(destino, mes - 1, Math.min(dia, ultimoDia)));
}
