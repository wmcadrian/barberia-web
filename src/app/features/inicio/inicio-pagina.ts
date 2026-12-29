import { HttpContext, httpResource } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import {
  MatCard,
  MatCardActions,
  MatCardContent,
  MatCardHeader,
  MatCardTitle,
} from '@angular/material/card';
import { MatProgressBar } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { mensajeDeError } from '../../core/api/errores';
import { Rol, Usuario } from '../../core/api/modelos';
import { ERROR_EN_PAGINA } from '../../core/sesion/autenticacion-interceptor';
import { SesionService } from '../../core/sesion/sesion-service';

const NOMBRES_ROL: Record<Rol, string> = {
  CLIENTE: 'Cliente',
  BARBERO: 'Barbero',
  ADMIN: 'Administrador',
};

/** Página protegida tras iniciar sesión: muestra los datos de `GET /api/yo`. */
@Component({
  selector: 'app-inicio-pagina',
  imports: [
    MatCard,
    MatCardHeader,
    MatCardTitle,
    MatCardContent,
    MatCardActions,
    MatButton,
    MatProgressBar,
    RouterLink,
  ],
  templateUrl: './inicio-pagina.html',
  styleUrl: './inicio-pagina.scss',
})
export class InicioPagina {
  private readonly sesion = inject(SesionService);

  /** La página muestra el error con "Reintentar"; el interceptor no repite el aviso. */
  protected readonly yo = httpResource<Usuario>(() => ({
    url: `${environment.apiUrl}/api/yo`,
    context: new HttpContext().set(ERROR_EN_PAGINA, true),
  }));
  protected readonly roles = computed(() =>
    this.yo.hasValue() ? this.yo.value().roles.map((rol) => NOMBRES_ROL[rol] ?? rol) : [],
  );
  /** "Hola, <nombre>"; si la cuenta no tiene nombre (admins y barberos), el correo. */
  protected readonly saludo = computed(() => {
    if (!this.yo.hasValue()) {
      return null;
    }
    const { nombre, email } = this.yo.value();
    return `Hola, ${nombre?.trim() || email}`;
  });
  protected readonly mensajeError = computed(() => {
    const error = this.yo.error();
    return error ? mensajeDeError(error) : null;
  });
  protected readonly saliendo = signal(false);
  /** F1-06: acceso a la configuración del negocio (el menú por rol completo llega en F1-04). */
  protected readonly esAdmin = computed(() => this.sesion.tieneRol('ADMIN'));

  protected cerrarSesion(): void {
    this.saliendo.set(true);
    this.sesion.cerrarSesion().subscribe();
  }
}
