import { Component, inject, input, signal } from '@angular/core';
import { email, form, FormField, FormRoot, maxLength, required } from '@angular/forms/signals';
import { MatButton } from '@angular/material/button';
import { MatCard } from '@angular/material/card';
import { MatError, MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { mensajeDeError } from '../../core/api/errores';
import { erroresDelServidor, MENSAJE_REVISA_CAMPOS } from '../../core/api/errores-formulario';
import { MAXIMO_BYTES_CONTRASENA, maximoBytes } from '../../core/api/validadores';
import { SesionService } from '../../core/sesion/sesion-service';
import { Boton } from '../../shared/boton/boton';
import { Campo } from '../../shared/campo/campo';
import { Tarjeta } from '../../shared/tarjeta/tarjeta';
import { destinoSeguro } from './destino-seguro';
import { MENSAJE_CONTRASENA_RESTABLECIDA, RUTA_RECUPERAR_CONTRASENA } from './rutas-cuenta';

@Component({
  selector: 'app-login-pagina',
  imports: [
    Boton,
    Campo,
    Tarjeta,
    FormRoot,
    FormField,
    MatCard,
    MatFormField,
    MatLabel,
    MatInput,
    MatError,
    MatButton,
    RouterLink,
  ],
  templateUrl: './login-pagina.html',
  styleUrl: './cuenta-formulario.scss',
})
export class LoginPagina {
  private readonly sesion = inject(SesionService);
  private readonly router = inject(Router);

  /** Ruta a la que volver tras iniciar sesión (query param, lo enlaza el router). */
  readonly returnUrl = input<string>();
  /**
   * Query param de éxito: se llega tras restablecer la contraseña (F1-05).
   * El nombre debe coincidir con `PARAM_CONTRASENA_RESTABLECIDA`; no se puede usar la constante
   * como `alias` porque Angular exige un literal (NG1010). Lo comprueba `cuenta.routes.spec.ts`.
   */
  readonly restablecida = input<string>();

  protected readonly rutaRecuperar = RUTA_RECUPERAR_CONTRASENA;
  protected readonly mensajeRestablecida = MENSAJE_CONTRASENA_RESTABLECIDA;

  protected readonly errorServidor = signal<string | null>(null);
  private readonly modelo = signal({ email: '', contrasena: '' });

  protected readonly formulario = form(
    this.modelo,
    (campo) => {
      required(campo.email, { message: 'Ingresa tu correo' });
      email(campo.email, { message: 'Ingresa un correo válido' });
      maxLength(campo.email, 254, { message: 'Máximo 254 caracteres' });
      required(campo.contrasena, { message: 'Ingresa tu contraseña' });
      maxLength(campo.contrasena, 72, { message: 'Máximo 72 caracteres' });
      maximoBytes(campo.contrasena, MAXIMO_BYTES_CONTRASENA);
    },
    {
      submission: {
        action: async (formulario) => {
          this.errorServidor.set(null);
          try {
            const { email, contrasena } = this.modelo();
            await firstValueFrom(this.sesion.iniciarSesion({ email: email.trim(), contrasena }));
            await this.router.navigateByUrl(destinoSeguro(this.returnUrl()));
          } catch (error: unknown) {
            const deCampos = erroresDelServidor(error, formulario);
            // Si se marcaron campos, el detalle ya está en cada uno; si no, se muestra el detail.
            this.errorServidor.set(deCampos.length ? MENSAJE_REVISA_CAMPOS : mensajeDeError(error));
            return deCampos;
          }
          return undefined;
        },
      },
    },
  );
}
