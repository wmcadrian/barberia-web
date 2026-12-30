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

/**
 * Suma (o resta, si es negativo) meses a una fecha `yyyy-MM-dd` como `LocalDate.plusMonths`
 * de Java: si el día no existe en el mes destino, queda en su último día (31/3 - 1 mes = 28/2).
 */
export function sumarMeses(iso: string, meses: number): string {
  const [anio, mes, dia] = iso.split('-').map(Number);
  const indice = anio * 12 + (mes - 1) + meses;
  const anioDestino = Math.floor(indice / 12);
  const mesDestino = indice - anioDestino * 12;
  const ultimoDia = new Date(anioDestino, mesDestino + 1, 0).getDate();
  return aFechaIso(new Date(anioDestino, mesDestino, Math.min(dia, ultimoDia)));
}

/** `true` si el texto es una fecha `yyyy-MM-dd` que existe (p. ej. no `2026-02-30`). */
export function esFechaIso(texto: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) {
    return false;
  }
  return aFechaIso(desdeFechaIso(texto)) === texto;
}

const FORMATOS_FECHA_HORA = new Map<string, Intl.DateTimeFormat>();

/**
 * Fecha y hora (12 h) de un instante ISO-8601 en la zona del negocio, p. ej.
 * "29 dic. 2026, 3:45 p. m."; con `conSegundos`, "29 dic. 2026, 3:45:07 p. m.".
 */
export function fechaHoraEn(
  instante: string,
  conSegundos = false,
  zona: string = ZONA_NEGOCIO,
): string {
  const clave = `${zona}|${conSegundos}`;
  let formato = FORMATOS_FECHA_HORA.get(clave);
  if (!formato) {
    formato = new Intl.DateTimeFormat('es-PE', {
      timeZone: zona,
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      second: conSegundos ? '2-digit' : undefined,
      hour12: true,
    });
    FORMATOS_FECHA_HORA.set(clave, formato);
  }
  return formato.format(new Date(instante));
}
