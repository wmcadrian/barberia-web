import { Component, computed, inject, signal } from '@angular/core';
import {
  email,
  form,
  FormField,
  FormRoot,
  maxLength,
  minLength,
  pattern,
  required,
  validate,
} from '@angular/forms/signals';
import { MatButton } from '@angular/material/button';
import { MatCard } from '@angular/material/card';
import { MatCheckbox } from '@angular/material/checkbox';
import { MatError, MatFormField, MatHint, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { mensajeDeError } from '../../core/api/errores';
import { erroresDelServidor, MENSAJE_REVISA_CAMPOS } from '../../core/api/errores-formulario';
import { MAXIMO_BYTES_CONTRASENA, maximoBytes } from '../../core/api/validadores';
import { RUTA_INICIO, SesionService } from '../../core/sesion/sesion-service';
import { Boton } from '../../shared/boton/boton';
import { Campo } from '../../shared/campo/campo';
import { Tarjeta } from '../../shared/tarjeta/tarjeta';

/** Celular peruano: 9 dígitos que empiezan con 9 (misma regla que el backend). */
export const PATRON_CELULAR = /^9\d{8}$/;

/** Fecha local de hoy en formato `yyyy-MM-dd`. */
function hoyIso(): string {
  const hoy = new Date();
  const mes = String(hoy.getMonth() + 1).padStart(2, '0');
  const dia = String(hoy.getDate()).padStart(2, '0');
  return `${hoy.getFullYear()}-${mes}-${dia}`;
}

@Component({
  selector: 'app-registro-pagina',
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
    MatCheckbox,
    MatButton,
    RouterLink,
  ],
  templateUrl: './registro-pagina.html',
  styleUrl: './cuenta-formulario.scss',
})
export class RegistroPagina {
  private readonly sesion = inject(SesionService);
  private readonly router = inject(Router);

  protected readonly hoy = hoyIso();
  /** Error visible de la casilla de privacidad (tras tocarla o intentar enviar). */
  protected readonly errorPrivacidad = computed(() => {
    const casilla = this.formulario.aceptaPrivacidad();
    return casilla.touched() ? (casilla.errors()[0]?.message ?? null) : null;
  });
  protected readonly errorServidor = signal<string | null>(null);
  private readonly modelo = signal({
    nombre: '',
    email: '',
    telefono: '',
    contrasena: '',
    fechaNacimiento: '',
    aceptaPrivacidad: false,
    aceptaMarketing: false,
  });

  protected readonly formulario = form(
    this.modelo,
    (campo) => {
      required(campo.nombre, { message: 'Ingresa tu nombre' });
      validate(campo.nombre, ({ value }) =>
        value() && !value().trim()
          ? { kind: 'soloEspacios', message: 'Ingresa tu nombre' }
          : undefined,
      );
      maxLength(campo.nombre, 120, { message: 'Máximo 120 caracteres' });
      required(campo.email, { message: 'Ingresa tu correo' });
      email(campo.email, { message: 'Ingresa un correo válido' });
      maxLength(campo.email, 254, { message: 'Máximo 254 caracteres' });
      required(campo.telefono, { message: 'Ingresa tu celular' });
      pattern(campo.telefono, PATRON_CELULAR, {
        message: 'Debe ser un celular de 9 dígitos que empieza con 9',
      });
      required(campo.contrasena, { message: 'Ingresa una contraseña' });
      minLength(campo.contrasena, 8, { message: 'Debe tener entre 8 y 72 caracteres' });
      maxLength(campo.contrasena, 72, { message: 'Debe tener entre 8 y 72 caracteres' });
      maximoBytes(campo.contrasena, MAXIMO_BYTES_CONTRASENA);
      validate(campo.fechaNacimiento, ({ value }) =>
        value() && value() >= this.hoy
          ? { kind: 'fechaPasada', message: 'La fecha debe ser anterior a hoy' }
          : undefined,
      );
      validate(campo.aceptaPrivacidad, ({ value }) =>
        value()
          ? undefined
          : { kind: 'privacidad', message: 'Debes aceptar la política de privacidad' },
      );
    },
    {
      submission: {
        action: async (formulario) => {
          this.errorServidor.set(null);
          const datos = this.modelo();
          try {
            await firstValueFrom(
              this.sesion.registrarse({
                nombre: datos.nombre.trim(),
                email: datos.email.trim(),
                telefono: datos.telefono,
                contrasena: datos.contrasena,
                fechaNacimiento: datos.fechaNacimiento || null,
                aceptaPrivacidad: datos.aceptaPrivacidad,
                aceptaMarketing: datos.aceptaMarketing,
              }),
            );
            await this.router.navigateByUrl(RUTA_INICIO);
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
