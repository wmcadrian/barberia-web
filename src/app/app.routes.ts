import { Routes } from '@angular/router';
import { autenticadoGuard } from './core/sesion/guards';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'inicio' },
  {
    path: 'cuenta',
    loadChildren: () => import('./features/cuenta/cuenta.routes').then((m) => m.CUENTA_RUTAS),
  },
  {
    // F1-05: ruta del enlace del correo ({FRONTEND_URL}/restablecer-contrasena#token=...).
    // Sin guard: también se puede usar con sesión; al restablecer, el backend cierra todas.
    path: 'restablecer-contrasena',
    title: 'Restablecer contraseña',
    loadComponent: () =>
      import('./features/cuenta/restablecer-contrasena-pagina').then(
        (m) => m.RestablecerContrasenaPagina,
      ),
  },
  {
    path: 'inicio',
    canMatch: [autenticadoGuard],
    title: 'Inicio',
    loadComponent: () => import('./features/inicio/inicio-pagina').then((m) => m.InicioPagina),
  },
  { path: '**', redirectTo: 'inicio' },
];
