import { Component } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatTabLink, MatTabNav, MatTabNavPanel } from '@angular/material/tabs';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

/** Marco de la configuración del negocio: pestañas de navegación y la subpágina activa. */
@Component({
  selector: 'app-configuracion-pagina',
  imports: [
    MatTabNav,
    MatTabLink,
    MatTabNavPanel,
    MatButton,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
  ],
  template: `
    <main class="contenedor">
      <header class="cabecera">
        <h1>Configuración del negocio</h1>
        <a matButton routerLink="/inicio">Volver a Inicio</a>
      </header>
      <nav mat-tab-nav-bar [tabPanel]="panel" aria-label="Secciones de la configuración">
        @for (seccion of secciones; track seccion.ruta) {
          <a
            mat-tab-link
            [routerLink]="seccion.ruta"
            routerLinkActive
            #activo="routerLinkActive"
            [active]="activo.isActive"
          >
            {{ seccion.nombre }}
          </a>
        }
      </nav>
      <mat-tab-nav-panel #panel>
        <router-outlet />
      </mat-tab-nav-panel>
    </main>
  `,
  styles: `
    .contenedor {
      max-width: 760px;
      margin: 0 auto;
      padding: 16px;
    }
    .cabecera {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 8px;
    }
    h1 {
      margin: 0;
      font: var(--mat-sys-headline-small);
    }
    .cabecera a {
      min-height: 48px;
    }
  `,
})
export class ConfiguracionPagina {
  protected readonly secciones = [
    { ruta: 'reglas', nombre: 'Reglas' },
    { ruta: 'horario', nombre: 'Horario' },
    { ruta: 'feriados', nombre: 'Feriados' },
  ] as const;
}
