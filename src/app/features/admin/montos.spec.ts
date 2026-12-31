import { aMonto, aMontoValidado, errorDeMonto } from './montos';

describe('montos', () => {
  const error = (texto: string) =>
    errorDeMonto(texto, { valor: 10, mensaje: 'poco' }, { valor: 5000, mensaje: 'mucho' })?.kind;

  it.each([
    ['25', 25],
    ['25.50', 25.5],
    ['25,50', 25.5],
    [' 25,5 ', 25.5],
    ['19.99', 19.99],
    ['10.', 10],
  ])('acepta "%s"', (texto, monto) => {
    expect(aMonto(texto)).toBe(monto);
    expect(error(texto)).toBeUndefined();
  });

  it.each(['1,234.50', '1.234,50', '1 234', '1.234.567', '12a', 'S/ 25', '1e3', '.', '--5', '   '])(
    'rechaza "%s": no es un importe claro',
    (texto) => {
      expect(aMonto(texto)).toBeNull();
      expect(() => aMontoValidado(texto)).toThrow();
      expect(error(texto)).toBe('importe');
    },
  );

  it.each([
    ['1,234', 'decimales'],
    ['1.234', 'decimales'],
    ['9.999', 'decimales'],
    ['9,99', 'minimo'],
    ['-20', 'minimo'],
    ['5000.01', 'maximo'],
    ['', undefined],
  ])('"%s" da el error %s', (texto, esperado) => {
    expect(error(texto)).toBe(esperado);
  });
});
