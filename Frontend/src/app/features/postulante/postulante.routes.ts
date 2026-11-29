import { Routes } from '@angular/router';

export const RUTAS: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/inicio-postulante/inicio-postulante').then((m) => m.InicioPostulante),
  },
  {
    path: 'informacion-personal',
    loadComponent: () =>
      import('./pages/informacion-personal/informacion-personal').then(
        (m) => m.InformacionPersonal,
      ),
  },
  {
    path: 'vacantes',
    loadComponent: () => import('./pages/vacantes/vacantes').then((m) => m.Vacantes),
  },
  {
    path: 'vacantes/:id',
    loadComponent: () =>
      import('./pages/detalle-vacante/detalle-vacante').then((m) => m.DetalleVacante),
  },
  {
    path: 'mis-entrevistas',
    loadComponent: () =>
      import('./pages/mis-entrevistas/mis-entrevistas').then((m) => m.MisEntrevistas),
  },
  {
    path: 'mis-evaluaciones',
    loadComponent: () =>
      import('./pages/mis-evaluaciones/mis-evaluaciones').then((m) => m.MisEvaluaciones),
  },
  {
    path: 'notificaciones',
    loadComponent: () =>
      import('./pages/notificaciones/notificaciones').then((m) => m.Notificaciones),
  },
  {
    path: 'cuenta',
    data: { mode: 'account' },
    loadComponent: () =>
      import('../recursos-humanos/pages/cuenta/cuenta').then((m) => m.AccountPage),
  },
  {
    path: 'configuracion',
    loadComponent: () =>
      import('../recursos-humanos/pages/configuracion/configuracion').then(
        (m) => m.Configuracion,
      ),
  },
  {
    path: 'ayuda',
    loadComponent: () =>
      import('./pages/ayuda/ayuda').then((m) => m.AyudaPostulante),
  },
];
