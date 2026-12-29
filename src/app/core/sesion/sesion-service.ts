import { HttpErrorResponse } from '@angular/common/http';
import { computed, DestroyRef, inject, Service, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  catchError,
  defer,
  finalize,
  firstValueFrom,
  from,
  map,
  Observable,
  of,
  shareReplay,
  tap,
  throwError,
  timeout,
} from 'rxjs';
import { mensajeDeError } from '../api/errores';
import { LoginPeticion, RegistroPeticion, Rol, SesionRespuesta, Usuario } from '../api/modelos';
import { Avisos } from '../avisos/avisos';
import { AuthApi } from './auth-api';
import { BloqueoEntrePestanas } from './bloqueo-entre-pestanas';

/** Ruta de la pantalla de login. */
export const RUTA_LOGIN = '/cuenta/login';
/** Página protegida a la que se llega tras iniciar sesión. */
export const RUTA_INICIO = '/inicio';

/** Nombre del bloqueo entre pestañas que serializa las renovaciones. */
export const BLOQUEO_RENOVACION = 'barberia-renovar-sesion';
/** Se renueva este tiempo antes de que venza el access token. */
export const MARGEN_RENOVACION_MS = 60_000;
/** Espera mínima entre renovaciones programadas (protege de relojes desfasados). */
export const ESPERA_MINIMA_RENOVACION_MS = 30_000;
/** Tiempo máximo de una petición de renovación: un cuelgue no deja esperando al arranque ni a otras pestañas. */
export const TIEMPO_MAXIMO_RENOVACION_MS = 10_000;

/**
 * Estado de la sesión.
 *
 * - El access token vive solo en memoria (signals); nunca en localStorage ni sessionStorage.
 * - El refresh token está en una cookie httpOnly que JavaScript no ve; se usa vía `renovar()`.
 * - Solo hay una renovación en curso a la vez dentro de la pestaña (observable compartido) y,
 *   entre pestañas, se serializan con Web Locks.
 */
@Service()
export class SesionService {
  private readonly api = inject(AuthApi);
  private readonly bloqueo = inject(BloqueoEntrePestanas);
  private readonly router = inject(Router);
  private readonly avisos = inject(Avisos);

  private readonly _token = signal<string | null>(null);
  private readonly _expiraEn = signal<number | null>(null);
  private readonly _usuario = signal<Usuario | null>(null);

  readonly token = this._token.asReadonly();
  readonly usuario = this._usuario.asReadonly();
  readonly estaAutenticado = computed(() => this._token() !== null);

  private renovacionEnCurso: Observable<string> | null = null;
  private temporizador: ReturnType<typeof setTimeout> | null = null;
  /** Evita avisar y navegar varias veces si fallan varias peticiones a la vez. */
  private expiracionNotificada = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.cancelarRenovacionProgramada());
  }

  tieneRol(rol: Rol): boolean {
    return this._usuario()?.roles.includes(rol) ?? false;
  }

  iniciarSesion(peticion: LoginPeticion): Observable<Usuario> {
    return this.api.login(peticion).pipe(map((respuesta) => this.establecer(respuesta)));
  }

  /** El registro también inicia sesión (el backend devuelve una sesión nueva). */
  registrarse(peticion: RegistroPeticion): Observable<Usuario> {
    return this.api.registro(peticion).pipe(map((respuesta) => this.establecer(respuesta)));
  }

  /**
   * Pide un access token nuevo con la cookie del refresh token y lo devuelve.
   * Si ya hay una renovación en curso, devuelve esa misma (nunca dos en paralelo).
   *
   * Periodo de gracia del backend: si dos renovaciones se cruzan (p. ej. de otra pestaña),
   * la segunda recibe 401 sin revocar nada y la cookie nueva ya llegó con la primera. Por eso,
   * ante un 401 se reintenta UNA vez, tras volver a tomar el bloqueo entre pestañas (es decir,
   * cuando la renovación de la otra pestaña ya terminó). Si el reintento también da 401, la
   * sesión se limpia y el error se propaga (incluye la sesión vencida a los 30 días del login).
   * El reintento solo se hace si ya había sesión: una visita anónima (arranque sin cookie) hace
   * una sola llamada.
   */
  renovar(): Observable<string> {
    if (!this.renovacionEnCurso) {
      const habiaSesion = this.estaAutenticado();
      const intentar = () =>
        defer(() =>
          from(
            this.bloqueo.ejecutar(BLOQUEO_RENOVACION, () =>
              firstValueFrom(this.api.renovar().pipe(timeout(TIEMPO_MAXIMO_RENOVACION_MS))),
            ),
          ),
        );
      this.renovacionEnCurso = intentar().pipe(
        catchError((error: unknown) =>
          habiaSesion && error instanceof HttpErrorResponse && error.status === 401
            ? intentar()
            : throwError(() => error),
        ),
        map((respuesta) => {
          this.establecer(respuesta);
          return respuesta.token;
        }),
        catchError((error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 401) {
            this.limpiar();
          }
          return throwError(() => error);
        }),
        finalize(() => (this.renovacionEnCurso = null)),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
    }
    return this.renovacionEnCurso;
  }

  /** Al cargar la app: intenta recuperar la sesión con la cookie. Nunca falla. */
  restaurar(): Observable<void> {
    return this.renovar().pipe(
      map(() => undefined),
      catchError(() => of(undefined)),
    );
  }

  /** Cierra la sesión en el backend (siempre 204), descarta el token y va al login. */
  cerrarSesion(): Observable<void> {
    return this.api.salir().pipe(
      catchError(() => of(undefined)),
      tap(() => {
        this.limpiar();
        void this.router.navigateByUrl(RUTA_LOGIN);
      }),
      map(() => undefined),
    );
  }

  /**
   * La sesión ya no se puede renovar: limpia el estado, avisa al usuario y lo lleva al login
   * con `returnUrl` para volver a donde estaba. Si varias peticiones fallan a la vez, solo la
   * primera avisa y navega; se rearma al establecer una sesión nueva.
   */
  sesionExpirada(error?: unknown): void {
    this.limpiar();
    if (this.expiracionNotificada) {
      return;
    }
    this.expiracionNotificada = true;
    this.avisos.mostrar(
      error ? mensajeDeError(error) : 'Tu sesión expiró. Inicia sesión de nuevo.',
    );
    const actual = this.router.url;
    const returnUrl = actual && !actual.startsWith(RUTA_LOGIN) && actual !== '/' ? actual : null;
    void this.router.navigate([RUTA_LOGIN], {
      queryParams: returnUrl ? { returnUrl } : {},
    });
  }

  limpiar(): void {
    this.cancelarRenovacionProgramada();
    this._token.set(null);
    this._expiraEn.set(null);
    this._usuario.set(null);
  }

  private establecer(respuesta: SesionRespuesta): Usuario {
    this.expiracionNotificada = false;
    this._token.set(respuesta.token);
    this._expiraEn.set(Date.parse(respuesta.expiraEn));
    this._usuario.set(respuesta.usuario);
    this.programarRenovacion();
    return respuesta.usuario;
  }

  private programarRenovacion(): void {
    this.cancelarRenovacionProgramada();
    const expira = this._expiraEn();
    if (expira === null || Number.isNaN(expira)) {
      return;
    }
    const espera = Math.max(
      expira - Date.now() - MARGEN_RENOVACION_MS,
      ESPERA_MINIMA_RENOVACION_MS,
    );
    this.temporizador = setTimeout(() => {
      this.temporizador = null;
      this.renovar().subscribe({
        error: (error: unknown) => {
          // Sin conexión o error del servidor: se reintenta cuando una petición reciba 401.
          if (error instanceof HttpErrorResponse && error.status === 401) {
            this.sesionExpirada(error);
          }
        },
      });
    }, espera);
  }

  private cancelarRenovacionProgramada(): void {
    if (this.temporizador !== null) {
      clearTimeout(this.temporizador);
      this.temporizador = null;
    }
  }
}
