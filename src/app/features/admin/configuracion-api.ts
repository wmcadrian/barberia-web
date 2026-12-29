import { HttpClient, HttpContext, httpResource, HttpResourceRef } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  Feriado,
  FeriadoPeticion,
  HorarioSemanal,
  ReglasNegocio,
  ReglasNegocioPeticion,
} from '../../core/api/modelos';
import { ERROR_EN_PAGINA } from '../../core/sesion/autenticacion-interceptor';

/** Ruta base de la configuración del negocio (solo ADMIN). */
export const RUTA_CONFIGURACION = '/api/admin/configuracion';

/** Las páginas muestran el error (con el `detail`): el interceptor no repite el aviso. */
export function contextoErrorEnPagina(): HttpContext {
  return new HttpContext().set(ERROR_EN_PAGINA, true);
}

/** F1-06: reglas, horario semanal y feriados del negocio. */
@Service()
export class ConfiguracionApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}${RUTA_CONFIGURACION}`;

  // Lecturas como `httpResource`: llamar desde el contexto de inyección de la página.

  reglas(): HttpResourceRef<ReglasNegocio | undefined> {
    return httpResource<ReglasNegocio>(() => ({
      url: `${this.base}/reglas`,
      context: contextoErrorEnPagina(),
    }));
  }

  horario(): HttpResourceRef<HorarioSemanal | undefined> {
    return httpResource<HorarioSemanal>(() => ({
      url: `${this.base}/horario`,
      context: contextoErrorEnPagina(),
    }));
  }

  /** Feriados desde hoy (en Lima, lo decide el backend), ordenados por fecha. */
  feriados(): HttpResourceRef<Feriado[] | undefined> {
    return httpResource<Feriado[]>(() => ({
      url: `${this.base}/feriados`,
      context: contextoErrorEnPagina(),
    }));
  }

  guardarReglas(reglas: ReglasNegocioPeticion): Observable<ReglasNegocio> {
    return this.http.put<ReglasNegocio>(`${this.base}/reglas`, reglas, {
      context: contextoErrorEnPagina(),
    });
  }

  guardarHorario(horario: HorarioSemanal): Observable<HorarioSemanal> {
    return this.http.put<HorarioSemanal>(`${this.base}/horario`, horario, {
      context: contextoErrorEnPagina(),
    });
  }

  crearFeriado(feriado: FeriadoPeticion): Observable<Feriado> {
    return this.http.post<Feriado>(`${this.base}/feriados`, feriado, {
      context: contextoErrorEnPagina(),
    });
  }

  borrarFeriado(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/feriados/${encodeURIComponent(id)}`, {
      context: contextoErrorEnPagina(),
    });
  }
}
