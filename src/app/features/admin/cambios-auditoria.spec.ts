import { CampoAuditoria } from '../../core/api/modelos';
import { compararValores, enLinea, etiquetasDe, iguales, lineas } from './cambios-auditoria';

const CAMPOS_HORARIO: CampoAuditoria[] = [
  { clave: 'dias', etiqueta: 'Días' },
  { clave: 'diaSemana', etiqueta: 'Día', valores: { '1': 'Lunes', '2': 'Martes' } },
  { clave: 'abre', etiqueta: 'Abre' },
  { clave: 'cierra', etiqueta: 'Cierra' },
];

describe('cambios de auditoría', () => {
  it('compara valores JSON en profundidad', () => {
    expect(iguales({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] })).toBe(true);
    expect(iguales({ a: [1, { b: 2 }] }, { a: [1, { b: 3 }] })).toBe(false);
    expect(iguales({ a: 1 }, { a: 1, b: undefined })).toBe(false);
    expect(iguales([1, 2], [2, 1])).toBe(false);
    expect(iguales(null, {})).toBe(false);
  });

  it('muestra valores simples, listas y objetos anidados de forma legible', () => {
    expect(enLinea(null)).toBe('Sin valor');
    expect(enLinea(true)).toBe('Sí');
    expect(enLinea(12.5)).toBe('12.5');
    expect(enLinea([])).toBe('Ninguno');
    expect(enLinea({ dia: 1, tramos: [{ abre: '09:00' }] })).toBe(
      'dia: 1, tramos: [(abre: 09:00)]',
    );
    expect(lineas([{ diaSemana: 1, abre: '09:00' }, 'x'])).toEqual([
      'diaSemana: 1, abre: 09:00',
      'x',
    ]);
    expect(lineas({ a: 1, b: { c: 2 } })).toEqual(['a: 1', 'b: (c: 2)']);
  });

  it('marca los campos que cambiaron, en el orden del valor nuevo', () => {
    const campos = compararValores(
      { margenMin: 10, adelantoMonto: 10, quitado: 'x' },
      { adelantoMonto: 12.5, margenMin: 10 },
    );
    expect(campos.map((c) => [c.clave, c.cambio])).toEqual([
      ['adelantoMonto', true],
      ['margenMin', false],
      ['quitado', true],
    ]);
    expect(campos[0].anterior).toEqual([{ texto: '10', cambio: true }]);
    expect(campos[0].nuevo).toEqual([{ texto: '12.5', cambio: true }]);
    expect(campos[1].nuevo).toEqual([{ texto: '10', cambio: false }]);
    expect(campos[2].nuevo).toEqual([{ texto: 'Sin valor', cambio: true }]);
  });

  it('en una lista solo marca los elementos que no están en el otro lado', () => {
    const [dias] = compararValores(
      { dias: [{ d: 1 }, { d: 2 }] },
      { dias: [{ d: 1 }, { d: 2 }, { d: 3 }] },
    );
    expect(dias.cambio).toBe(true);
    expect(dias.anterior?.map((l) => l.cambio)).toEqual([false, false]);
    expect(dias.nuevo?.map((l) => l.cambio)).toEqual([false, false, true]);
  });

  it('al crear o borrar no hay comparación: un lado queda vacío y nada se marca', () => {
    const creado = compararValores(null, { fecha: '2027-07-28' });
    expect(creado).toEqual([
      {
        clave: 'fecha',
        etiqueta: 'fecha',
        anterior: null,
        nuevo: [{ texto: '2027-07-28', cambio: false }],
        cambio: false,
      },
    ]);
    const borrado = compararValores({ fecha: '2027-07-28' }, null);
    expect(borrado[0].nuevo).toBeNull();
    expect(borrado[0].cambio).toBe(false);
    expect(compararValores(null, null)).toEqual([]);
  });

  it('con el catálogo usa nombres legibles de campos y de valores enumerables', () => {
    const etiquetas = etiquetasDe(CAMPOS_HORARIO);
    const [dias] = compararValores(
      { dias: [{ diaSemana: 1, abre: '09:00', cierra: '18:00' }] },
      { dias: [{ diaSemana: 1, abre: '09:00', cierra: '20:00' }, { diaSemana: 9, abre: '10:00' }] },
      etiquetas,
    );
    expect(dias.clave).toBe('dias');
    expect(dias.etiqueta).toBe('Días');
    expect(dias.anterior?.map((l) => l.texto)).toEqual(['Lunes: Abre 09:00 · Cierra 18:00']);
    // Un valor que no está en el catálogo (día 9) se muestra tal cual.
    expect(dias.nuevo?.map((l) => l.texto)).toEqual([
      'Lunes: Abre 09:00 · Cierra 20:00',
      'Día 9 · Abre 10:00',
    ]);
    expect(lineas({ diaSemana: 2, otro: true }, etiquetas)).toEqual(['Día: Martes', 'otro: Sí']);
    expect(lineas([1, 2], etiquetas, 'diaSemana')).toEqual(['Lunes', 'Martes']);
    const [desconocido] = compararValores(null, { otro: 1 }, etiquetas);
    expect(desconocido.etiqueta).toBe('otro');
  });

  it('muestra un servicio (F2-01) con sus barberos y marca solo lo que cambió', () => {
    const etiquetas = etiquetasDe([
      { clave: 'nombre', etiqueta: 'Nombre' },
      { clave: 'descripcion', etiqueta: 'Descripción' },
      { clave: 'duracionMin', etiqueta: 'Duración (min)' },
      { clave: 'precio', etiqueta: 'Precio (S/)' },
      { clave: 'activo', etiqueta: 'Activo', valores: { true: 'Sí', false: 'No' } },
      { clave: 'barberos', etiqueta: 'Barberos que lo realizan' },
      { clave: 'barbero', etiqueta: 'Barbero' },
      { clave: 'barberoId', etiqueta: 'Id del barbero' },
    ]);
    const ana = { barbero: 'Ana', barberoId: 'b-1' };
    const antes = {
      // Orden real de la API: `jsonb` guarda las claves por longitud y luego por texto.
      activo: true,
      nombre: 'Corte',
      precio: 25,
      barberos: [],
      descripcion: null,
      duracionMin: 30,
      nuevoCampo: 'x',
    };
    const campos = compararValores(antes, { ...antes, activo: false, barberos: [ana] }, etiquetas);
    expect(campos.map((c) => [c.etiqueta, c.nuevo?.map((l) => l.texto), c.cambio])).toEqual([
      ['Nombre', ['Corte'], false],
      ['Descripción', ['Sin valor'], false],
      ['Duración (min)', ['30'], false],
      ['Precio (S/)', ['25'], false],
      ['Activo', ['No'], true],
      ['Barberos que lo realizan', ['Barbero Ana · Id del barbero b-1'], true],
      // Fuera del catálogo: al final.
      ['nuevoCampo', ['x'], false],
    ]);
    expect(campos[4].anterior).toEqual([{ texto: 'Sí', cambio: true }]);
    expect(campos[5].anterior).toEqual([{ texto: 'Ninguno', cambio: true }]);
  });

  it('sin catálogo usa los nombres técnicos', () => {
    const [dias] = compararValores(null, { dias: [{ diaSemana: 1, abre: '09:00' }] }, etiquetasDe(null));
    expect(dias.etiqueta).toBe('dias');
    expect(dias.nuevo?.map((l) => l.texto)).toEqual(['diaSemana: 1, abre: 09:00']);
  });

  it('marca los elementos repetidos que sobran o faltan (comparación por conteo)', () => {
    const [lista] = compararValores({ lista: ['a', 'a', 'b'] }, { lista: ['a', 'b'] });
    expect(lista.cambio).toBe(true);
    expect(lista.anterior?.map((l) => l.cambio)).toEqual([false, true, false]);
    expect(lista.nuevo?.map((l) => l.cambio)).toEqual([false, false]);
    // Solo reordenar: el campo cambió, pero ninguna línea falta del otro lado.
    const [orden] = compararValores({ lista: ['a', 'b'] }, { lista: ['b', 'a'] });
    expect(orden.cambio).toBe(true);
    expect(orden.nuevo?.map((l) => l.cambio)).toEqual([false, false]);
  });

  it('un valor que no es objeto se muestra como un solo campo', () => {
    expect(compararValores(1, 2)).toEqual([
      {
        clave: 'valor',
        etiqueta: 'valor',
        anterior: [{ texto: '1', cambio: true }],
        nuevo: [{ texto: '2', cambio: true }],
        cambio: true,
      },
    ]);
  });
});
