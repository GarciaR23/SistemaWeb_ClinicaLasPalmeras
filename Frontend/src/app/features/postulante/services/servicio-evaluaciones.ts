import { Injectable, computed, inject } from '@angular/core';
import { Session } from '../../../core/services/sesion';
import { ApplicantsService } from '../../recursos-humanos/services/servicio-postulantes';
import { HealthService } from '../../recursos-humanos/services/servicio-resultados-medicos';
import { Evaluacion } from '../models/evaluacion';

@Injectable({ providedIn: 'root' })
export class ServicioEvaluaciones {
  private readonly session = inject(Session);
  private readonly applicants = inject(ApplicantsService);
  private readonly health = inject(HealthService);

  readonly lista = computed<Evaluacion[]>(() => {
    const email = this.session.user()?.email?.toLowerCase();
    if (!email) return [];

    const misIds = new Set(
      this.applicants
        .candidates()
        .filter((c) => c.email.toLowerCase() === email)
        .map((c) => c.id),
    );

    return this.health
      .appointments()
      .filter((a) => misIds.has(a.applicationId))
      .map((a) => ({
        id: a.id,
        tipo: a.type ?? 'Evaluación médica ocupacional',
        fecha: a.date ?? '',
        hora: a.time ?? '',
        sede: a.site ?? a.place ?? '',
        indicaciones: a.recommendations?.trim() ?? '',
      }));
  });
}
