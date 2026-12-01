import { ApplicationConfig, provideAppInitializer, inject } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { routes } from './app.routes';
import { LocalStore } from './core/services/almacenamiento-local';
import { Session } from './core/services/sesion';

import { VacanciesService } from './features/recursos-humanos/services/servicio-vacantes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    provideHttpClient(),
    provideAppInitializer(() => inject(LocalStore).init()),
    provideAppInitializer(() => { const session=inject(Session); const vacantes=inject(VacanciesService); return session.restore().then(()=>vacantes.load()).catch(error=>console.error("Inicialización Supabase",error)); }),
  ],
};
