import { HttpErrorResponse } from '@angular/common/http';
import { FieldTree, FormFieldBinding, isFieldTree, ValidationError } from '@angular/forms/signals';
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
  return erroresEnCampos(error, (campo) => campos[campo]);
}

/**
 * Como `erroresDelServidor`, pero `buscar` decide a qué campo del formulario va cada error
 * (p. ej. `dias[0].cierra`, cuyo índice es el de la lista enviada y no el de la pantalla).
 * Los errores sin campo, o para los que `buscar` no da un campo, se omiten.
 */
export function erroresEnCampos(
  error: unknown,
  buscar: (campo: string) => unknown,
): ValidationError.WithOptionalFieldTree[] {
  return erroresPorCampo(error).flatMap(({ campo, mensaje }) => {
    const fieldTree = campo ? buscar(campo) : undefined;
    return isFieldTree(fieldTree)
      ? [{ kind: 'servidor', message: capitalizar(mensaje), fieldTree }]
      : [];
  });
}

/** El control que aparece antes en la página. */
function primeroEnPagina(a: FormFieldBinding | undefined, b: FormFieldBinding): FormFieldBinding {
  return a && !(a.element.compareDocumentPosition(b.element) & Node.DOCUMENT_POSITION_PRECEDING)
    ? a
    : b;
}

/**
 * Lleva el foco al primer control de la página (en orden del DOM) que tiene un error.
 * Devuelve `false` si ningún control visible tiene errores (la página enfoca el mensaje general).
 */
export function enfocarPrimerError<T>(formulario: FieldTree<T>): boolean {
  const primero = formulario()
    .errorSummary()
    .flatMap((error) => error.fieldTree().formFieldBindings())
    .reduce<FormFieldBinding | undefined>(primeroEnPagina, undefined);
  primero?.focus();
  return primero !== undefined;
}
