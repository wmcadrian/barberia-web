import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { LoginPeticion, RegistroPeticion, SesionRespuesta } from '../api/modelos';

/** Ruta base de los endpoints de autenticación (usan la cookie httpOnly del refresh token). */
export const RUTA_AUTH = '/api/publico/auth';

/**
 * Llamadas a `/api/publico/auth/*`. El interceptor les agrega `withCredentials`
 * para que el navegador envíe y guarde la cookie del refresh token.
 */
@Service()
export class AuthApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}${RUTA_AUTH}`;

  login(peticion: LoginPeticion): Observable<SesionRespuesta> {
    return this.http.post<SesionRespuesta>(`${this.base}/login`, peticion);
  }

  registro(peticion: RegistroPeticion): Observable<SesionRespuesta> {
    return this.http.post<SesionRespuesta>(`${this.base}/registro`, peticion);
  }

  renovar(): Observable<SesionRespuesta> {
    return this.http.post<SesionRespuesta>(`${this.base}/renovar`, null);
  }

  salir(): Observable<void> {
    return this.http.post<void>(`${this.base}/salir`, null);
  }
}
