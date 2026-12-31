import { HttpClient, httpResource, HttpResourceRef } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { BarberoResumen, Servicio, ServicioPeticion } from '../../core/api/modelos';
import { contextoErrorEnPagina } from './configuracion-api';

/** F2-01: gestión de los servicios (solo ADMIN). */
@Service()
export class ServiciosApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/api/admin/servicios`;

  // Lecturas como `httpResource`: llamar desde el contexto de inyección de la página.

  /** Todos los servicios, también los inactivos, por nombre. */
  servicios(): HttpResourceRef<Servicio[] | undefined> {
    return httpResource<Servicio[]>(() => ({ url: this.base, context: contextoErrorEnPagina() }));
  }

  /** Un servicio; no pide nada mientras `id` no tenga valor (servicio nuevo). */
  servicio(id: () => string | undefined): HttpResourceRef<Servicio | undefined> {
    return httpResource<Servicio>(() => {
      const valor = id();
      return valor ? { url: this.ruta(valor), context: contextoErrorEnPagina() } : undefined;
    });
  }

  /** Todos los barberos, también los inactivos, por nombre. */
  barberos(): HttpResourceRef<BarberoResumen[] | undefined> {
    return httpResource<BarberoResumen[]>(() => ({
      url: `${environment.apiUrl}/api/admin/barberos`,
      context: contextoErrorEnPagina(),
    }));
  }

  crear(servicio: ServicioPeticion): Observable<Servicio> {
    return this.http.post<Servicio>(this.base, servicio, { context: contextoErrorEnPagina() });
  }

  cambiar(id: string, servicio: ServicioPeticion): Observable<Servicio> {
    return this.http.put<Servicio>(this.ruta(id), servicio, { context: contextoErrorEnPagina() });
  }

  activar(id: string): Observable<Servicio> {
    return this.accion(id, 'activar');
  }

  desactivar(id: string): Observable<Servicio> {
    return this.accion(id, 'desactivar');
  }

  private accion(id: string, accion: 'activar' | 'desactivar'): Observable<Servicio> {
    return this.http.post<Servicio>(`${this.ruta(id)}/${accion}`, null, {
      context: contextoErrorEnPagina(),
    });
  }

  private ruta(id: string): string {
    return `${this.base}/${encodeURIComponent(id)}`;
  }
}
