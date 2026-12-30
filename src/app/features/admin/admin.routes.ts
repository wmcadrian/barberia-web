import { Routes } from '@angular/router';
import { salirSinGuardarGuard } from './salir-sin-guardar';

/** Rutas del admin. El `rolGuard(['ADMIN'])` se aplica en `app.routes.ts` al cargar la feature. */
export const ADMIN_RUTAS: Routes = [
  {
    path: 'configuracion',
    loadComponent: () => import('./configuracion-pagina').then((m) => m.ConfiguracionPagina),
    children: [
      {
        path: 'reglas',
        title: 'Reglas del negocio',
        loadComponent: () => import('./reglas-pagina').then((m) => m.ReglasPagina),
        canDeactivate: [salirSinGuardarGuard],
      },
      {
        path: 'horario',
        title: 'Horario de atención',
        loadComponent: () => import('./horario-pagina').then((m) => m.HorarioPagina),
        canDeactivate: [salirSinGuardarGuard],
      },
      {
        path: 'feriados',
        title: 'Feriados',
        loadComponent: () => import('./feriados-pagina').then((m) => m.FeriadosPagina),
      },
      { path: '', pathMatch: 'full', redirectTo: 'reglas' },
    ],
  },
  {
    // F1-07: consulta de la auditoría. Filtros y página en los parámetros de la URL.
    path: 'auditoria',
    title: 'Auditoría',
    loadComponent: () => import('./auditoria-pagina').then((m) => m.AuditoriaPagina),
  },
  { path: '', pathMatch: 'full', redirectTo: 'configuracion' },
];
