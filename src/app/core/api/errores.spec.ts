import { HttpErrorResponse } from '@angular/common/http';
import { MENSAJE_ERROR_GENERICO, MENSAJE_SIN_CONEXION, mensajeDeError } from './errores';

describe('mensajeDeError', () => {
  it('devuelve el detail del Problem Details', () => {
    const error = new HttpErrorResponse({
      status: 409,
      error: { title: 'Conflict', status: 409, detail: 'Ya existe una cuenta con ese correo' },
    });
    expect(mensajeDeError(error)).toBe('Ya existe una cuenta con ese correo');
  });

  it('usa un mensaje de conexión si no hubo respuesta del servidor', () => {
    expect(mensajeDeError(new HttpErrorResponse({ status: 0 }))).toBe(MENSAJE_SIN_CONEXION);
  });

  it('usa un mensaje genérico si no hay detail', () => {
    expect(mensajeDeError(new HttpErrorResponse({ status: 500, error: null }))).toBe(
      MENSAJE_ERROR_GENERICO,
    );
    expect(mensajeDeError(new Error('x'))).toBe(MENSAJE_ERROR_GENERICO);
  });
});
