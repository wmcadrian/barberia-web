import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { erroresDelServidor, erroresPorCampo } from './errores-formulario';

const error400 = (cuerpo: unknown) =>
  new HttpErrorResponse({ status: 400, statusText: 'Bad Request', error: cuerpo });

describe('errores de validación del servidor', () => {
  it('lee la lista errores de un 400', () => {
    const errores = [
      { campo: 'email', mensaje: 'debe ser un correo válido' },
      { campo: null, mensaje: 'general' },
    ];
    expect(erroresPorCampo(error400({ detail: 'x', errores }))).toEqual(errores);
  });

  it('devuelve una lista vacía si no hay errores o no es un 400', () => {
    expect(erroresPorCampo(error400({ detail: 'JSON mal formado' }))).toEqual([]);
    expect(
      erroresPorCampo(
        new HttpErrorResponse({ status: 409, error: { errores: [{ campo: 'a', mensaje: 'b' }] } }),
      ),
    ).toEqual([]);
    expect(erroresPorCampo(new Error('x'))).toEqual([]);
  });

  it('asigna cada error al campo del formulario con el mismo nombre', () => {
    TestBed.runInInjectionContext(() => {
      const formulario = form(signal({ email: '', contrasena: '' }));
      const resultado = erroresDelServidor(
        error400({
          errores: [
            { campo: 'email', mensaje: 'debe ser un correo válido' },
            { campo: null, mensaje: 'de todo el objeto' },
            { campo: 'noExiste', mensaje: 'se ignora' },
          ],
        }),
        formulario,
      );
      expect(resultado).toHaveLength(1);
      expect(resultado[0].fieldTree).toBe(formulario.email);
      expect(resultado[0].message).toBe('Debe ser un correo válido');
    });
  });
});
