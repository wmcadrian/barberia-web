import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  LoginPeticion,
  MensajeRespuesta,
  RecuperarContrasenaPeticion,
  RegistroPeticion,
  RestablecerContrasenaPeticion,
  SesionRespuesta,
} from '../api/modelos';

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

  /** F1-05: pide el enlace para restablecer la contraseña. Siempre 202 con el mismo mensaje. */
  recuperarContrasena(peticion: RecuperarContrasenaPeticion): Observable<MensajeRespuesta> {
    return this.http.post<MensajeRespuesta>(`${this.base}/recuperar-contrasena`, peticion);
  }

  /** F1-05: cambia la contraseña con el token del enlace. 204: el backend cierra todas las sesiones. */
  restablecerContrasena(peticion: RestablecerContrasenaPeticion): Observable<void> {
    return this.http.post<void>(`${this.base}/restablecer-contrasena`, peticion);
  }
}
