import { inject } from '@angular/core';
import { CanMatchFn, Router } from '@angular/router';
import { Rol } from '../api/modelos';
import { RUTA_INICIO, RUTA_LOGIN, SesionService } from './sesion-service';

/**
 * Rutas que exigen sesión. Sin sesión lleva al login con `returnUrl`.
 * Es comodidad de interfaz: la seguridad real la aplica el backend.
 */
export const autenticadoGuard: CanMatchFn = (_ruta, segmentos) => {
  if (inject(SesionService).estaAutenticado()) {
    return true;
  }
  const returnUrl = '/' + segmentos.map((s) => s.path).join('/');
  return inject(Router).createUrlTree([RUTA_LOGIN], { queryParams: { returnUrl } });
};

/** Login y registro: si ya hay sesión, lleva a Inicio. */
export const sinSesionGuard: CanMatchFn = () =>
  inject(SesionService).estaAutenticado() ? inject(Router).parseUrl(RUTA_INICIO) : true;

/**
 * Rutas solo para ciertos roles (basta con tener uno). Sin sesión lleva al login con
 * `returnUrl`; con sesión pero sin el rol, a Inicio. Es comodidad de interfaz: el backend
 * responde 403 a quien no tenga el rol.
 */
export function rolGuard(roles: readonly Rol[]): CanMatchFn {
  return (ruta, segmentos, actual) => {
    const sesion = inject(SesionService);
    if (!sesion.estaAutenticado()) {
      return autenticadoGuard(ruta, segmentos, actual);
    }
    return roles.some((rol) => sesion.tieneRol(rol)) ? true : inject(Router).parseUrl(RUTA_INICIO);
  };
}
