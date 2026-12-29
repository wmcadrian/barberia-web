import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { Rol } from '../core/api/modelos';
import { SesionService } from '../core/sesion/sesion-service';
import { sesionPrueba, USUARIO_PRUEBA } from './datos-prueba';

/** Inicia sesión de verdad (login simulado con HttpTestingController) con los roles dados. */
export async function iniciarSesionPrueba(
  roles: Rol[] = ['ADMIN'],
  token = 'tok-admin',
): Promise<void> {
  const http = TestBed.inject(HttpTestingController);
  const login = firstValueFrom(
    TestBed.inject(SesionService).iniciarSesion({ email: 'admin@barberia.pe', contrasena: 'x' }),
  );
  http
    .expectOne(`${environment.apiUrl}/api/publico/auth/login`)
    .flush(sesionPrueba(token, 15, { ...USUARIO_PRUEBA, nombre: null, roles }));
  await login;
}
