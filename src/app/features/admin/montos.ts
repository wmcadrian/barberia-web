/** Un importe con coma o punto decimal. Los separadores de miles no se aceptan: son ambiguos. */
const IMPORTE = /^-?(\d+[.,]?\d*|[.,]\d+)$/;

const MENSAJE_IMPORTE = 'Escribe solo el importe, sin separador de miles (por ejemplo, 25.50)';
const MENSAJE_DECIMALES = 'Usa como máximo 2 decimales, sin separador de miles';

/** Importe escrito en un campo de texto (`25.50` o `25,50`), o `null` si no lo es. */
export function aMonto(texto: string): number | null {
  const limpio = texto.trim();
  return IMPORTE.test(limpio) ? Number(limpio.replace(',', '.')) : null;
}

/**
 * Importe de un campo ya validado, para enviarlo. Si no lo es, falla en vez de enviar otro valor
 * (0 es un adelanto válido y se guardaría sin aviso).
 */
export function aMontoValidado(texto: string): number {
  const monto = aMonto(texto);
  if (monto === null) {
    throw new Error('Importe sin validar');
  }
  return monto;
}

/**
 * Valida un importe en soles escrito en un campo de texto: hasta 2 decimales y dentro de los
 * límites. Solo la cadena vacía se deja a `required`, que no rechaza los espacios.
 * Los decimales van primero: en `1,234` lo que confunde es la coma, no el límite.
 */
export function errorDeMonto(
  texto: string,
  minimo: { valor: number; mensaje: string },
  maximo: { valor: number; mensaje: string },
): { kind: string; message: string } | undefined {
  if (texto === '') {
    return undefined;
  }
  const monto = aMonto(texto);
  if (monto === null) {
    return { kind: 'importe', message: MENSAJE_IMPORTE };
  }
  if (/[.,]\d{3,}$/.test(texto.trim())) {
    return { kind: 'decimales', message: MENSAJE_DECIMALES };
  }
  if (monto < minimo.valor) {
    return { kind: 'minimo', message: minimo.mensaje };
  }
  return monto > maximo.valor ? { kind: 'maximo', message: maximo.mensaje } : undefined;
}
