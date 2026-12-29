import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { bytesUtf8, maximoBytes, mensajeMaximoBytes } from './validadores';

describe('validadores', () => {
  it('cuenta los bytes en UTF-8 (tilde y ñ cuentan doble)', () => {
    expect(bytesUtf8('abc')).toBe(3);
    expect(bytesUtf8('ñá')).toBe(4);
  });

  it('maximoBytes rechaza un texto con pocos caracteres pero demasiados bytes', () => {
    const modelo = signal({ contrasena: 'a'.repeat(72) });
    const formulario = TestBed.runInInjectionContext(() =>
      form(modelo, (campo) => maximoBytes(campo.contrasena, 72)),
    );
    expect(formulario.contrasena().valid()).toBe(true);

    // 37 caracteres, 74 bytes.
    modelo.set({ contrasena: 'ñ'.repeat(37) });
    expect(
      formulario
        .contrasena()
        .errors()
        .map((e) => e.message),
    ).toEqual([mensajeMaximoBytes(72)]);
  });
});
