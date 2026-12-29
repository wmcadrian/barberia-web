import { RUTA_INICIO } from '../../core/sesion/sesion-service';

/**
 * Devuelve `returnUrl` solo si es una ruta interna de la app (empieza con una sola `/`);
 * si no, Inicio. Evita redirecciones abiertas hacia otros sitios.
 */
export function destinoSeguro(returnUrl: string | null | undefined): string {
  if (
    returnUrl &&
    returnUrl.startsWith('/') &&
    !returnUrl.startsWith('//') &&
    !returnUrl.includes('\\')
  ) {
    return returnUrl;
  }
  return RUTA_INICIO;
}
