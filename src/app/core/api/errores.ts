import { HttpErrorResponse } from '@angular/common/http';
import { ProblemDetails } from './modelos';

export const MENSAJE_SIN_CONEXION =
  'No se pudo conectar con el servidor. Revisa tu conexión e intenta de nuevo.';
export const MENSAJE_ERROR_GENERICO = 'Ocurrió un error inesperado. Intenta de nuevo.';

function esProblemDetails(valor: unknown): valor is ProblemDetails {
  return typeof valor === 'object' && valor !== null;
}

/**
 * Texto para mostrar al usuario a partir de un error HTTP: el `detail` del
 * Problem Details si existe; si no, un mensaje genérico en español.
 */
export function mensajeDeError(error: unknown): string {
  if (!(error instanceof HttpErrorResponse)) {
    return MENSAJE_ERROR_GENERICO;
  }
  if (error.status === 0) {
    return MENSAJE_SIN_CONEXION;
  }
  const cuerpo: unknown = error.error;
  if (esProblemDetails(cuerpo) && typeof cuerpo.detail === 'string' && cuerpo.detail.trim()) {
    return cuerpo.detail;
  }
  return MENSAJE_ERROR_GENERICO;
}
