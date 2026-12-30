import { Injectable, Provider } from '@angular/core';
import { MatPaginatorIntl } from '@angular/material/paginator';

/** Textos en español del `mat-paginator` (el de Material viene en inglés). */
@Injectable()
export class PaginadorIntl extends MatPaginatorIntl {
  override itemsPerPageLabel = 'Por página';
  override nextPageLabel = 'Página siguiente';
  override previousPageLabel = 'Página anterior';
  override firstPageLabel = 'Primera página';
  override lastPageLabel = 'Última página';

  /** "1 – 20 de 45" (`pagina` empieza en 0). */
  override getRangeLabel = (pagina: number, tamano: number, total: number): string => {
    if (total === 0 || tamano === 0) {
      return `0 de ${total}`;
    }
    const inicio = pagina * tamano;
    const fin = Math.min(inicio + tamano, total);
    return inicio >= total ? `– de ${total}` : `${inicio + 1} – ${fin} de ${total}`;
  };
}

/** Proveedor del paginador en español (usar en las páginas que lo tienen). */
export function providePaginadorIntl(): Provider {
  return { provide: MatPaginatorIntl, useClass: PaginadorIntl };
}
