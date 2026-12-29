import { HttpErrorResponse } from '@angular/common/http';
import { FieldTree, isFieldTree, ValidationError } from '@angular/forms/signals';
import { ErrorCampo } from './modelos';

function esErrorCampo(valor: unknown): valor is ErrorCampo {
  if (typeof valor !== 'object' || valor === null) {
    return false;
  }
  const { campo, mensaje } = valor as Record<string, unknown>;
  return (campo === null || typeof campo === 'string') && typeof mensaje === 'string';
}

/** Lista `errores` de un 400 de validación (vacía si no viene o no es un 400). */
export function erroresPorCampo(error: unknown): ErrorCampo[] {
  if (!(error instanceof HttpErrorResponse) || error.status !== 400) {
    return [];
  }
  const cuerpo: unknown = error.error;
  if (typeof cuerpo !== 'object' || cuerpo === null) {
    return [];
  }
  const errores: unknown = (cuerpo as Record<string, unknown>)['errores'];
  return Array.isArray(errores) ? errores.filter(esErrorCampo) : [];
}

/** Mensaje general cuando los errores del servidor ya se marcaron en los campos. */
export const MENSAJE_REVISA_CAMPOS = 'Revisa los campos marcados.';

function capitalizar(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/**
 * Convierte los `errores` de un 400 en errores de Signal Forms sobre los campos del
 * formulario con el mismo nombre. Los errores sin campo, o de campos que el formulario
 * no tiene, se omiten (la página ya muestra el `detail` como mensaje general).
 * Se devuelven desde la acción de `submission` para que cada campo muestre su mensaje.
 */
export function erroresDelServidor<T extends object>(
  error: unknown,
  formulario: FieldTree<T>,
): ValidationError.WithOptionalFieldTree[] {
  const campos = formulario as unknown as Record<string, unknown>;
  return erroresPorCampo(error).flatMap(({ campo, mensaje }) => {
    const fieldTree = campo ? campos[campo] : undefined;
    return isFieldTree(fieldTree)
      ? [{ kind: 'servidor', message: capitalizar(mensaje), fieldTree }]
      : [];
  });
}
