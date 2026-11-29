import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icono, NombreIcono } from '../../components/icono/icono';
import { ServicioInicio } from '../../services/servicio-inicio';
import { Session } from '../../../../core/services/sesion';
import { primerNombre } from '../../../../core/utils/formato';
import { Status } from '../../../recursos-humanos/models/postulante';

interface TarjetaResumen {
  etiqueta: string;
  valor: number;
  icono: NombreIcono;
  ruta: string;
}

@Component({
  selector: 'app-inicio-postulante',
  imports: [RouterLink, Icono],
  templateUrl: './inicio-postulante.html',
  styleUrl: './inicio-postulante.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InicioPostulante {
  private readonly servicio = inject(ServicioInicio);
  private readonly session = inject(Session);

  protected readonly nombre = computed(() => {
    const raw = this.session.user()?.name;
    return raw ? primerNombre(raw) : 'Postulante';
  });

  protected readonly postulacionActual = this.servicio.postulacionActual;
  protected readonly recomendadas = this.servicio.recomendadas;

  protected readonly etapas = [
    'Registrado',
    'Preselección',
    'Entrevista',
    'Examen médico',
    'Revisión final',
  ] as const;

  protected etapaDeEstado(
    status: Status,
    statusBeforeRejection?: Exclude<Status, 'Rechazado'>,
  ): string {
    const efectivo = status === 'Rechazado' ? (statusBeforeRejection ?? 'En revisión') : status;
    const mapa: Record<Exclude<Status, 'Rechazado'>, string> = {
      'En revisión': 'Registrado',
      Preseleccionado: 'Preselección',
      Entrevista: 'Entrevista',
      'Solicitud médica': 'Examen médico',
      'Examen médico': 'Examen médico',
      Evaluado: 'Revisión final',
      Contratado: 'Revisión final',
    };
    return mapa[efectivo] ?? 'Registrado';
  }

  protected tarjetas(): TarjetaResumen[] {
    const r = this.servicio.resumen();
    return [
      {
        etiqueta: 'Postulaciones activas',
        valor: r.postulacionesActivas,
        icono: 'documento',
        ruta: '/postulante/informacion-personal',
      },
      {
        etiqueta: 'Próximos eventos',
        valor: r.proximosEventos,
        icono: 'calendario',
        ruta: '/postulante/mis-entrevistas',
      },
      {
        etiqueta: 'Vacantes disponibles',
        valor: r.vacantesDisponibles,
        icono: 'maletin',
        ruta: '/postulante/vacantes',
      },
    ];
  }
}
