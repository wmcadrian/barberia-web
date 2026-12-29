import {
  HttpContextToken,
  HttpErrorResponse,
  HttpHandlerFn,
  HttpInterceptorFn,
  HttpRequest,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, of, switchMap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { MENSAJE_ERROR_GENERICO, MENSAJE_SIN_CONEXION } from '../api/errores';
import { Avisos } from '../avisos/avisos';
import { RUTA_AUTH } from './auth-api';
import { SesionService } from './sesion-service';

const MENSAJE_SIN_PERMISO = 'No tienes permiso para realizar esta acción.';

/**
 * Marca una petición cuyo error ya muestra la página: el interceptor no avisa con snackbar
 * (403, sin conexión ni 5xx), para que el usuario no vea el mismo error dos veces.
 * La renovación ante un 401 y el aviso de sesión expirada siguen igual.
 */
export const ERROR_EN_PAGINA = new HttpContextToken<boolean>(() => false);

function conToken(peticion: HttpRequest<unknown>, token: string | null): HttpRequest<unknown> {
  return token ? peticion.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : peticion;
}

/**
 * - `/api/publico/auth/*`: sin token y con `withCredentials` (cookie del refresh token).
 * - Resto de `/api/publico/**`: sin token.
 * - Resto de la API: `Authorization: Bearer <token>`. Ante un 401 renueva una sola vez
 *   (renovación compartida) y reintenta; si no se puede renovar, lleva al login.
 *   403 y errores de red o del servidor se avisan con un snackbar.
 * - Peticiones fuera de `apiUrl`: no se tocan.
 */
export const autenticacionInterceptor: HttpInterceptorFn = (peticion, siguiente) => {
  const api = environment.apiUrl;
  if (!peticion.url.startsWith(`${api}/`)) {
    return siguiente(peticion);
  }
  const ruta = peticion.url.slice(api.length);
  if (ruta.startsWith(`${RUTA_AUTH}/`)) {
    return siguiente(peticion.clone({ withCredentials: true }));
  }
  if (ruta.startsWith('/api/publico/')) {
    return siguiente(peticion);
  }
  return conSesion(peticion, siguiente);
};

function conSesion(peticion: HttpRequest<unknown>, siguiente: HttpHandlerFn) {
  const sesion = inject(SesionService);
  const avisos = inject(Avisos);
  const tokenUsado = sesion.token();

  const avisar = (error: unknown) => {
    if (error instanceof HttpErrorResponse && !peticion.context.get(ERROR_EN_PAGINA)) {
      if (error.status === 403) {
        avisos.mostrar(MENSAJE_SIN_PERMISO);
      } else if (error.status === 0) {
        avisos.mostrar(MENSAJE_SIN_CONEXION);
      } else if (error.status >= 500) {
        avisos.mostrar(MENSAJE_ERROR_GENERICO);
      }
    }
    return throwError(() => error);
  };

  return siguiente(conToken(peticion, tokenUsado)).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401) {
        return avisar(error);
      }
      // Otra petición ya renovó mientras esta viajaba: reintentar con el token actual.
      const actual = sesion.token();
      const tokenNuevo$ = actual && actual !== tokenUsado ? of(actual) : sesion.renovar();
      return tokenNuevo$.pipe(
        catchError((errorRenovacion: unknown) => {
          if (errorRenovacion instanceof HttpErrorResponse && errorRenovacion.status === 401) {
            sesion.sesionExpirada(errorRenovacion);
            return throwError(() => error);
          }
          return avisar(errorRenovacion);
        }),
        switchMap((token) =>
          siguiente(conToken(peticion, token)).pipe(
            catchError((errorReintento: unknown) => {
              if (errorReintento instanceof HttpErrorResponse && errorReintento.status === 401) {
                // Con un token recién emitido sigue sin autorizar (p. ej. cuenta desactivada).
                sesion.sesionExpirada();
              }
              return avisar(errorReintento);
            }),
          ),
        ),
      );
    }),
  );
}
