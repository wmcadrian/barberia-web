import { Params, ParamMap } from '@angular/router';
import { FiltroAuditoria } from '../../core/api/modelos';
import { esFechaIso } from '../../core/fechas/fechas';

/** Mismos valores por defecto que el backend. */
export const TAMANO_POR_DEFECTO = 20;
export const TAMANO_MAXIMO = 100;
export const TAMANOS_PAGINA = [10, 20, 50, 100];
/** Página máxima que acepta el backend. */
export const PAGINA_MAXIMA = 10000;
/** Largo máximo del código de entidad que acepta el backend. */
export const LARGO_MAXIMO_ENTIDAD = 40;
/**
 * Meses hacia atrás que acepta el backend en `desde`/`hasta`. Se usa para leer la URL mientras
 * el catálogo (con los meses que se conservan) no cargó.
 */
export const MESES_MAXIMOS_URL = 13;

/** Fechas `yyyy-MM-dd` (ambas inclusive) que se aceptan en la URL. */
export interface LimitesFechas {
  minimo: string;
  maximo: string;
}

function entero(texto: string | null, minimo: number, maximo: number, porDefecto: number): number {
  if (texto === null || !/^\d+$/.test(texto)) {
    return porDefecto;
  }
  const valor = Number(texto);
  return valor >= minimo && valor <= maximo ? valor : porDefecto;
}

/** Las fechas ISO se comparan como texto. */
function fecha(texto: string | null, limites: LimitesFechas | null): string {
  if (!texto || !esFechaIso(texto)) {
    return '';
  }
  return !limites || (texto >= limites.minimo && texto <= limites.maximo) ? texto : '';
}

/**
 * Filtro a partir de los parámetros de la URL. Se ignoran (no llegan al backend, que respondería
 * 400): una página o un tamaño fuera de rango, una fecha mal escrita o fuera de `limites`, una
 * entidad de más de 40 caracteres y una fecha `hasta` anterior a `desde` (se vacía `hasta`).
 * Una entidad que no está en el catálogo sí se envía: el backend solo valida su largo y responde
 * una lista vacía. La acción la valida el backend.
 */
export function filtroDesdeUrl(
  parametros: ParamMap,
  limites: LimitesFechas | null = null,
): FiltroAuditoria {
  const entidad = parametros.get('entidad')?.trim() ?? '';
  const desde = fecha(parametros.get('desde'), limites);
  const hasta = fecha(parametros.get('hasta'), limites);
  return {
    entidad: entidad.length > LARGO_MAXIMO_ENTIDAD ? '' : entidad,
    accion: parametros.get('accion')?.trim() ?? '',
    desde,
    hasta: desde && hasta && hasta < desde ? '' : hasta,
    pagina: entero(parametros.get('pagina'), 0, PAGINA_MAXIMA, 0),
    tamano: entero(parametros.get('tamano'), 1, TAMANO_MAXIMO, TAMANO_POR_DEFECTO),
  };
}

/** Parámetros de la URL de un filtro: sin los vacíos ni los valores por defecto. */
export function urlDesdeFiltro(filtro: FiltroAuditoria): Params {
  const parametros: Params = {};
  for (const clave of ['entidad', 'accion', 'desde', 'hasta'] as const) {
    if (filtro[clave]) {
      parametros[clave] = filtro[clave];
    }
  }
  if (filtro.pagina > 0) {
    parametros['pagina'] = filtro.pagina;
  }
  if (filtro.tamano !== TAMANO_POR_DEFECTO) {
    parametros['tamano'] = filtro.tamano;
  }
  return parametros;
}

export function mismoFiltro(a: FiltroAuditoria, b: FiltroAuditoria): boolean {
  return (
    a.entidad === b.entidad &&
    a.accion === b.accion &&
    a.desde === b.desde &&
    a.hasta === b.hasta &&
    a.pagina === b.pagina &&
    a.tamano === b.tamano
  );
}
