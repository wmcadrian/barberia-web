import { Component, effect, ElementRef, inject, signal, viewChild } from '@angular/core';
import { email, form, FormField, FormRoot, maxLength, required } from '@angular/forms/signals';
import { MatButton } from '@angular/material/button';
import { MatCard } from '@angular/material/card';
import { MatError, MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { mensajeDeError } from '../../core/api/errores';
import { erroresDelServidor, MENSAJE_REVISA_CAMPOS } from '../../core/api/errores-formulario';
import { AuthApi } from '../../core/sesion/auth-api';
import { RUTA_LOGIN } from '../../core/sesion/sesion-service';
import { Boton } from '../../shared/boton/boton';
import { Campo } from '../../shared/campo/campo';
import { Tarjeta } from '../../shared/tarjeta/tarjeta';

/**
 * F1-05: pide el enlace para restablecer la contraseña. Es el mismo flujo para clientes,
 * barberos y admins. El backend responde siempre lo mismo (no revela si el correo existe)
 * y la página muestra ese mensaje tal cual.
 */
@Component({
  selector: 'app-recuperar-contrasena-pagina',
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
  templateUrl: './recuperar-contrasena-pagina.html',
  styleUrl: './cuenta-formulario.scss',
})
export class RecuperarContrasenaPagina {
  private readonly api = inject(AuthApi);

  protected readonly rutaLogin = RUTA_LOGIN;

  protected readonly errorServidor = signal<string | null>(null);
  /** Mensaje del backend tras enviar la solicitud (202). */
  protected readonly enviado = signal<string | null>(null);
  private readonly modelo = signal({ email: '' });
  /** El formulario desaparece al enviar: el foco pasa al mensaje para no perderse. */
  private readonly avisoEnviado = viewChild<ElementRef<HTMLElement>>('avisoEnviado');

  constructor() {
    effect(() => this.avisoEnviado()?.nativeElement.focus());
  }

  protected readonly formulario = form(
    this.modelo,
    (campo) => {
      required(campo.email, { message: 'Ingresa tu correo' });
      maxLength(campo.email, 254, { message: 'Máximo 254 caracteres' });
      email(campo.email, { message: 'Ingresa un correo válido' });
    },
    {
      submission: {
        action: async (formulario) => {
          this.errorServidor.set(null);
          try {
            const respuesta = await firstValueFrom(
              this.api.recuperarContrasena({ email: this.modelo().email.trim() }),
            );
            this.enviado.set(respuesta.mensaje);
          } catch (error: unknown) {
            const deCampos = erroresDelServidor(error, formulario);
            this.errorServidor.set(deCampos.length ? MENSAJE_REVISA_CAMPOS : mensajeDeError(error));
            return deCampos;
          }
          return undefined;
        },
      },
    },
  );
}
