import { PaginadorIntl } from './paginador-intl';

describe('PaginadorIntl', () => {
  it('muestra el rango en español', () => {
    const intl = new PaginadorIntl();
    expect(intl.itemsPerPageLabel).toBe('Por página');
    expect(intl.getRangeLabel(0, 20, 45)).toBe('1 – 20 de 45');
    expect(intl.getRangeLabel(2, 20, 45)).toBe('41 – 45 de 45');
    expect(intl.getRangeLabel(0, 20, 0)).toBe('0 de 0');
    expect(intl.getRangeLabel(9, 20, 45)).toBe('– de 45');
  });
});
