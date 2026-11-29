import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { EstadoVacio } from '../../components/estado-vacio/estado-vacio';
import { Icono } from '../../components/icono/icono';
import { Modal } from '../../../../shared/components/modal/modal';
import { ServicioPerfilPostulante } from '../../services/servicio-perfil';
import { ServicioPostulaciones } from '../../services/servicio-postulaciones';
import { ServicioVacantes } from '../../services/servicio-vacantes';
import { Feedback } from '../../../../core/services/feedback';

@Component({
  selector: 'app-detalle-vacante',
  imports: [RouterLink, DatePipe, Icono, EstadoVacio, Modal],
  templateUrl: './detalle-vacante.html',
  styleUrl: './detalle-vacante.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DetalleVacante {
  private readonly servicioVacantes = inject(ServicioVacantes);
  private readonly servicioPostulaciones = inject(ServicioPostulaciones);
  private readonly servicioPerfil = inject(ServicioPerfilPostulante);
  private readonly feedback = inject(Feedback);
  private readonly router = inject(Router);

  private readonly id = toSignal(inject(ActivatedRoute).paramMap.pipe(map((p) => Number(p.get('id')))), { initialValue: 0 });

  protected readonly vacante = computed(() => this.servicioVacantes.obtener(this.id()));
  protected readonly yaPostulado = computed(() => this.servicioPostulaciones.yaPostulo(this.id()));
  protected readonly perfil = this.servicioPerfil.perfil;
  protected readonly perfilCompleto = this.servicioPerfil.estaCompleto;

  protected readonly confirmando = signal(false);
  protected readonly enviando = signal(false);
  protected readonly errorPostulacion = signal('');

  protected postular(): void {
    if (this.yaPostulado()) return;
    this.errorPostulacion.set('');
    this.confirmando.set(true);
  }

  protected cerrarConfirmacion(): void {
    if (this.enviando()) return;
    this.confirmando.set(false);
  }

  protected async confirmarPostulacion(): Promise<void> {
    const v = this.vacante();
    if (!v || this.enviando() || !this.perfilCompleto()) return;

    this.enviando.set(true);
    this.errorPostulacion.set('');
    try {
      await this.servicioPostulaciones.postularConPerfil(v, this.perfil());
      this.confirmando.set(false);
      this.feedback.show(
        'success',
        'Postulación enviada',
        `Tu información personal y CV fueron compartidos para ${v.titulo}.`,
      );
      await this.router.navigateByUrl('/postulante/informacion-personal');
    } catch (error) {
      this.errorPostulacion.set(
        error instanceof Error ? error.message : 'No se pudo enviar la postulación.',
      );
    } finally {
      this.enviando.set(false);
    }
  }
}
