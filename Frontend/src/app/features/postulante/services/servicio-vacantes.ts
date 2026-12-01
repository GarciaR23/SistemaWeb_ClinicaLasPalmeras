
import { Injectable, computed, inject } from '@angular/core';
import { VacanciesService } from '../../recursos-humanos/services/servicio-vacantes';
import { Modalidad, Vacante } from '../models/vacante';
import { imagenPredeterminadaVacante } from '../../../core/utils/imagen-vacante';

@Injectable({ providedIn: 'root' })
export class ServicioVacantes {
  private readonly rrhhVacancies = inject(VacanciesService);

  readonly lista = computed<Vacante[]>(() => {
    const publicadas = this.rrhhVacancies
      .vacancies()
      .filter((v) => v.status === 'Publicada');

    return publicadas.map((v) => {

      return {
        id: v.id,
        titulo: v.title,
        area: v.area,
        sede: v.location,
        fechaPublicacion: this.normalizarFecha(v.published),
        modalidad: (['Presencial', 'Remoto', 'Híbrido'].includes(v.modality)
          ? v.modality
          : 'Presencial') as Modalidad,
        descripcion: v.description,
        requisitos: v.requirements,
        imagen: v.imageUrl || imagenPredeterminadaVacante(v.title, v.area),
      };
    });
  });

  private normalizarFecha(fecha: string): string {
    if (!fecha) {
      return '';
    }

    const partes = fecha.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);

    if (partes) {
      const [, dia, mes, anio] = partes;
      return `${anio}-${mes}-${dia}`;
    }

    return fecha;
  }

  obtener(id: number): Vacante | undefined {
    return this.lista().find((v) => v.id === id);
  }
}
