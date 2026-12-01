import { inject, Injectable, signal } from '@angular/core';
import { ReclutamientoRepository } from '../repositories/reclutamiento.repository';
import { ResumenDashboard } from '../models/resumen-dashboard';
@Injectable({providedIn:'root'}) export class DashboardService {
 private repo=inject(ReclutamientoRepository);
 private resumen=signal<ResumenDashboard>({indicadores:[],etapas:[],entrevistas:[],actividades:[]});
 async cargar():Promise<void>{this.resumen.set(await this.repo.dashboard<ResumenDashboard>());}
 obtenerResumen():ResumenDashboard{return this.resumen();}
}
