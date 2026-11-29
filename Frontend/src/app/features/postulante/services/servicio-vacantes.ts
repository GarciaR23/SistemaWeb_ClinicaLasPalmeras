import { Injectable, computed, inject } from '@angular/core';
import { VacanciesService } from '../../recursos-humanos/services/servicio-vacantes';
import { Modalidad, Vacante } from '../models/vacante';
import { VACANTES_DEMOSTRACION } from '../models/vacantes-demostracion';

@Injectable({ providedIn: 'root' })
export class ServicioVacantes {
  private readonly rrhhVacancies = inject(VacanciesService);

  readonly lista = computed<Vacante[]>(() => {
    const publicadas = this.rrhhVacancies
      .vacancies()
      .filter((v) => v.status === 'Publicada');

    if (!publicadas.length) return VACANTES_DEMOSTRACION;

    return publicadas.map((v) => {
      const demo = VACANTES_DEMOSTRACION.find(
        (d) => d.id === v.id || d.titulo.toLowerCase() === v.title.toLowerCase(),
      );
      return {
        id: v.id,
        titulo: v.title,
        area: v.area,
        sede: v.location,
        fechaPublicacion: demo?.fechaPublicacion ?? '2026-08-18',
        modalidad: (['Presencial', 'Remoto', 'Híbrido'].includes(v.modality)
          ? v.modality
          : 'Presencial') as Modalidad,
        descripcion: v.description,
        requisitos: v.requirements,
        imagen: demo?.imagen,
      };
    });
  });

  obtener(id: number): Vacante | undefined {
    return this.lista().find((v) => v.id === id);
  }
}
