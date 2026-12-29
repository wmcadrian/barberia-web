import { SchemaPath, validate } from '@angular/forms/signals';

/** Bytes que ocupa un texto en UTF-8 (las letras con tilde y la ñ ocupan 2). */
export function bytesUtf8(texto: string): number {
  return new TextEncoder().encode(texto).length;
}

/** Máximo de bytes de una contraseña: BCrypt solo usa los primeros 72 (`@MaximoBytes(72)`). */
export const MAXIMO_BYTES_CONTRASENA = 72;

/** Mismo mensaje que `@MaximoBytes` del backend (capitalizado, como se muestran sus errores). */
export function mensajeMaximoBytes(maximo: number): string {
  return `Es demasiado larga: máximo ${maximo} bytes (las letras con tilde y la ñ cuentan doble)`;
}

/** Rechaza un texto que ocupe más de `maximo` bytes en UTF-8 (equivale a `@MaximoBytes`). */
export function maximoBytes(campo: SchemaPath<string>, maximo: number): void {
  validate(campo, ({ value }) =>
    bytesUtf8(value()) > maximo
      ? { kind: 'maximoBytes', message: mensajeMaximoBytes(maximo) }
      : undefined,
  );
}
