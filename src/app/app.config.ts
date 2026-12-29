import { registerLocaleData } from '@angular/common';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import localeEsPe from '@angular/common/locales/es-PE';
import {
  ApplicationConfig,
  inject,
  LOCALE_ID,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { autenticacionInterceptor } from './core/sesion/autenticacion-interceptor';
import { SesionService } from './core/sesion/sesion-service';

registerLocaleData(localeEsPe);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withFetch(), withInterceptors([autenticacionInterceptor])),
    { provide: LOCALE_ID, useValue: 'es-PE' },
    // Recupera la sesión con la cookie del refresh token antes de la primera navegación.
    provideAppInitializer(() => inject(SesionService).restaurar()),
  ],
};
