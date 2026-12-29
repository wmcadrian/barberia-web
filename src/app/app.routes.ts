import { Routes } from '@angular/router';
import { autenticadoGuard } from './core/sesion/guards';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'inicio' },
  {
    path: 'cuenta',
    loadChildren: () => import('./features/cuenta/cuenta.routes').then((m) => m.CUENTA_RUTAS),
  },
  {
    path: 'inicio',
    canMatch: [autenticadoGuard],
    title: 'Inicio',
    loadComponent: () => import('./features/inicio/inicio-pagina').then((m) => m.InicioPagina),
  },
  { path: '**', redirectTo: 'inicio' },
];
