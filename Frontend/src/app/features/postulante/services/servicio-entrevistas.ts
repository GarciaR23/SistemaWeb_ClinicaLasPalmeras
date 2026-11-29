import { Injectable, computed, inject } from '@angular/core';
import { Session } from '../../../core/services/sesion';
import { ApplicantsService } from '../../recursos-humanos/services/servicio-postulantes';
import { InterviewsService } from '../../recursos-humanos/services/servicio-entrevistas';
import { Entrevista } from '../models/entrevista';

@Injectable({ providedIn: 'root' })
export class ServicioEntrevistas {
  private readonly session = inject(Session);
  private readonly applicants = inject(ApplicantsService);
  private readonly interviews = inject(InterviewsService);

  readonly lista = computed<Entrevista[]>(() => {
    const email = this.session.user()?.email?.toLowerCase();
    if (!email) return [];

    const misPostulaciones = this.applicants
      .candidates()
      .filter((c) => c.email.toLowerCase() === email);

    const mapa = new Map(misPostulaciones.map((c) => [c.id, c]));

    return this.interviews
      .appointments()
      .filter((a) => mapa.has(a.applicationId))
      .map((a) => {
        const cand = mapa.get(a.applicationId)!;
        const modalidad = a.modality ?? 'Presencial';
        const lugar =
          modalidad === 'Virtual'
            ? a.meetingLink || a.place || 'Enlace por confirmar'
            : a.place || 'Sede Clínica Las Palmeras';
        return {
          id: a.id,
          puesto: cand.role,
          fecha: a.date,
          hora: a.time,
          modalidad,
          lugar,
        };
      });
  });
}
