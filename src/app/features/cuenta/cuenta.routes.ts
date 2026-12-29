import { Routes } from '@angular/router';
import { sinSesionGuard } from '../../core/sesion/guards';

export const CUENTA_RUTAS: Routes = [
  {
    path: 'login',
    canMatch: [sinSesionGuard],
    title: 'Iniciar sesión',
    loadComponent: () => import('./login-pagina').then((m) => m.LoginPagina),
  },
  {
    path: 'registro',
    canMatch: [sinSesionGuard],
    title: 'Crear cuenta',
    loadComponent: () => import('./registro-pagina').then((m) => m.RegistroPagina),
  },
  {
    // Sin guard: "Solicitar un enlace nuevo" (desde restablecer) debe servir también con sesión.
    path: 'recuperar-contrasena',
    title: 'Recuperar contraseña',
    loadComponent: () =>
      import('./recuperar-contrasena-pagina').then((m) => m.RecuperarContrasenaPagina),
  },
  { path: '', pathMatch: 'full', redirectTo: 'login' },
];
