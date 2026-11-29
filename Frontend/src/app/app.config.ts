import { ApplicationConfig, provideAppInitializer, inject } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { routes } from './app.routes';
import { authInterceptor } from './core/interceptors/token-interceptor';
import { LocalStore } from './core/services/almacenamiento-local';
import { Session } from './core/services/sesion';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    provideHttpClient(withInterceptors([authInterceptor])),
    provideAppInitializer(() => inject(LocalStore).init()),
    provideAppInitializer(() => inject(Session).restore()),
  ],
};
