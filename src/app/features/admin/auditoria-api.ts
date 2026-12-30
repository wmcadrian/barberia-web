import { httpResource, HttpResourceRef } from '@angular/common/http';
import { Service } from '@angular/core';
import { environment } from '../../../environments/environment';
import {
  CatalogoAuditoria,
  FiltroAuditoria,
  Pagina,
  RegistroAuditoria,
} from '../../core/api/modelos';
import { contextoErrorEnPagina } from './configuracion-api';

/** Ruta base de la consulta de auditoría (solo ADMIN). */
export const RUTA_AUDITORIA = '/api/admin/auditoria';

/** Parámetros de la consulta: solo los filtros con valor (uno vacío no filtra). */
export function parametrosAuditoria(filtro: FiltroAuditoria): Record<string, string> {
  const parametros: Record<string, string> = {};
  for (const clave of ['entidad', 'accion', 'desde', 'hasta'] as const) {
    if (filtro[clave]) {
      parametros[clave] = filtro[clave];
    }
  }
  parametros['pagina'] = String(filtro.pagina);
  parametros['tamano'] = String(filtro.tamano);
  return parametros;
}

/** F1-07: consulta del registro de auditoría. Lecturas como `httpResource` (contexto de inyección). */
@Service()
export class AuditoriaApi {
  private readonly base = `${environment.apiUrl}${RUTA_AUDITORIA}`;

  /** Entidades y acciones para los filtros, y meses que se conservan los registros. */
  catalogo(): HttpResourceRef<CatalogoAuditoria | undefined> {
    return httpResource<CatalogoAuditoria>(() => ({
      url: `${this.base}/catalogo`,
      context: contextoErrorEnPagina(),
    }));
  }

  /** Registros con los filtros dados, del más reciente al más antiguo. Se recarga si cambia `filtro`. */
  registros(filtro: () => FiltroAuditoria): HttpResourceRef<Pagina<RegistroAuditoria> | undefined> {
    return httpResource<Pagina<RegistroAuditoria>>(() => ({
      url: this.base,
      params: parametrosAuditoria(filtro()),
      context: contextoErrorEnPagina(),
    }));
  }
}
