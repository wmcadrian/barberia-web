import { Location } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, effect, ElementRef, inject, signal, viewChild } from '@angular/core';
import {
  form,
  FormField,
  FormRoot,
  maxLength,
  minLength,
  required,
  validate,
} from '@angular/forms/signals';
import { MatButton } from '@angular/material/button';
import { MatCard } from '@angular/material/card';
import { MatError, MatFormField, MatHint, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { mensajeDeError } from '../../core/api/errores';
import { erroresDelServidor, MENSAJE_REVISA_CAMPOS } from '../../core/api/errores-formulario';
import { MAXIMO_BYTES_CONTRASENA, maximoBytes } from '../../core/api/validadores';
import { AuthApi } from '../../core/sesion/auth-api';
import { RUTA_LOGIN, SesionService } from '../../core/sesion/sesion-service';
import { Boton } from '../../shared/boton/boton';
import { Campo } from '../../shared/campo/campo';
import { Tarjeta } from '../../shared/tarjeta/tarjeta';
import { PARAM_CONTRASENA_RESTABLECIDA, RUTA_RECUPERAR_CONTRASENA } from './rutas-cuenta';

/** Mismo texto que el backend cuando el token no sirve; también se usa si el enlace no trae token. */
export const MENSAJE_ENLACE_INVALIDO =
  'El enlace para restablecer la contraseña no es válido o ya venció. Solicita uno nuevo.';

/** Formato del token del backend: 32 bytes en Base64 URL sin relleno (43 caracteres). */
const FORMATO_TOKEN = /^[A-Za-z0-9_-]{43}$/;

/**
 * Token del fragmento `#token=...` del enlace del correo. Devuelve null si no viene o si no
 * tiene el formato del backend (enlace cortado o alterado): así no se llama a la API en vano.
 */
export function tokenDelFragmento(fragmento: string | null | undefined): string | null {
  const token = new URLSearchParams(fragmento ?? '').get('token')?.trim();
  return token && FORMATO_TOKEN.test(token) ? token : null;
}

/**
 * F1-05: crea una contraseña nueva con el enlace del correo (`/restablecer-contrasena#token=...`).
 *
 * - El token viaja en el fragmento (no llega al servidor web ni a los logs); se lee una vez y
 *   se quita de la barra de direcciones para que no quede en el historial.
 * - Se puede abrir con o sin sesión: tras el 204 el backend cierra todas las sesiones, así que
 *   la página limpia la sesión local y lleva al login con un aviso de éxito.
 */
@Component({
  selector: 'app-restablecer-contrasena-pagina',
  imports: [
    Boton,
    Campo,
    Tarjeta,
    FormRoot,
    FormField,
    MatCard,
    MatFormField,
    MatLabel,
    MatHint,
    MatInput,
    MatError,
    MatButton,
    RouterLink,
  ],
  templateUrl: './restablecer-contrasena-pagina.html',
  styleUrl: './cuenta-formulario.scss',
})
export class RestablecerContrasenaPagina {
  private readonly api = inject(AuthApi);
  private readonly sesion = inject(SesionService);
  private readonly router = inject(Router);
  private readonly location = inject(Location);

  private readonly token = tokenDelFragmento(inject(ActivatedRoute).snapshot.fragment);

  protected readonly rutaRecuperar = RUTA_RECUPERAR_CONTRASENA;
  protected readonly rutaLogin = RUTA_LOGIN;
  /** Mensaje si el enlace no sirve (sin token, vencido o ya usado): se pide uno nuevo. */
  protected readonly enlaceInvalido = signal<string | null>(
    this.token ? null : MENSAJE_ENLACE_INVALIDO,
  );
  protected readonly errorServidor = signal<string | null>(null);
  private readonly modelo = signal({ contrasena: '', confirmacion: '' });
  /** Al invalidarse el enlace el formulario desaparece: el foco pasa al mensaje. */
  private readonly avisoEnlace = viewChild<ElementRef<HTMLElement>>('avisoEnlace');

  protected readonly formulario = form(
    this.modelo,
    (campo) => {
      required(campo.contrasena, { message: 'Ingresa una contraseña' });
      minLength(campo.contrasena, 8, { message: 'Debe tener entre 8 y 72 caracteres' });
      maxLength(campo.contrasena, 72, { message: 'Debe tener entre 8 y 72 caracteres' });
      maximoBytes(campo.contrasena, MAXIMO_BYTES_CONTRASENA);
      required(campo.confirmacion, { message: 'Confirma tu contraseña' });
      validate(campo.confirmacion, ({ value, valueOf }) =>
        value() && value() !== valueOf(campo.contrasena)
          ? { kind: 'noCoincide', message: 'Las contraseñas no coinciden' }
          : undefined,
      );
    },
    {
      submission: {
        action: async (formulario) => {
          this.errorServidor.set(null);
          const token = this.token;
          if (!token) {
            return undefined;
          }
          try {
            await firstValueFrom(
              this.api.restablecerContrasena({ token, contrasena: this.modelo().contrasena }),
            );
          } catch (error: unknown) {
            const deCampos = erroresDelServidor(error, formulario);
            if (deCampos.length) {
              this.errorServidor.set(MENSAJE_REVISA_CAMPOS);
            } else if (error instanceof HttpErrorResponse && error.status === 400) {
              // Cualquier otro 400 (token vencido, usado, mal formado o error en `token`):
              // este enlace ya no sirve. Texto fijo, sin mostrar el detail técnico.
              this.enlaceInvalido.set(MENSAJE_ENLACE_INVALIDO);
            } else {
              this.errorServidor.set(mensajeDeError(error));
            }
            return deCampos;
          }
          // El backend cerró todas las sesiones (y borró la cookie): se descarta la local.
          this.sesion.limpiar();
          await this.router.navigate([RUTA_LOGIN], {
            queryParams: { [PARAM_CONTRASENA_RESTABLECIDA]: 1 },
            replaceUrl: true,
          });
          return undefined;
        },
      },
    },
  );

  constructor() {
    // Quita `#token=...` de la URL (y del historial) sin navegar.
    if (this.location.path(true).includes('#')) {
      this.location.replaceState(this.location.path(false));
    }
    effect(() => this.avisoEnlace()?.nativeElement.focus());
  }
}
