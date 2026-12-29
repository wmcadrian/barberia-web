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
  { path: '', pathMatch: 'full', redirectTo: 'login' },
];
