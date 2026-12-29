import { Service } from '@angular/core';

/**
 * Ejecuta una tarea con exclusión mutua entre pestañas del mismo origen (Web Locks API).
 *
 * Se usa para la renovación de la sesión: el refresh token rota en cada uso y reutilizar uno
 * ya rotado revoca todas las sesiones del usuario. Si dos pestañas renovaran a la vez con la
 * misma cookie, la segunda cerraría todas las sesiones; con el bloqueo, la segunda espera y
 * luego envía la cookie ya rotada.
 *
 * Si el navegador no tiene Web Locks, la tarea se ejecuta sin bloqueo (dentro de la pestaña
 * la renovación igual es única gracias a `SesionService`).
 */
@Service()
export class BloqueoEntrePestanas {
  ejecutar<T>(nombre: string, tarea: () => Promise<T>): Promise<T> {
    const locks = typeof navigator === 'undefined' ? undefined : navigator.locks;
    if (!locks) {
      return tarea();
    }
    return locks.request(nombre, () => tarea());
  }
}
