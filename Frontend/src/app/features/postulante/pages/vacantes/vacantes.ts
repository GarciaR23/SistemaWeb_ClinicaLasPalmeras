import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { EstadoVacio } from '../../components/estado-vacio/estado-vacio';
import { Icono } from '../../components/icono/icono';
import { TarjetaVacante } from '../../components/tarjeta-vacante/tarjeta-vacante';
import { Vacante } from '../../models/vacante';
import { ServicioPerfilPostulante } from '../../services/servicio-perfil';
import { ServicioPostulaciones } from '../../services/servicio-postulaciones';
import { ServicioVacantes } from '../../services/servicio-vacantes';
import { Modal } from '../../../../shared/components/modal/modal';
import { Feedback } from '../../../../core/services/feedback';

const normalizar = (t: string) => t.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');

@Component({
  selector: 'app-vacantes',
  imports: [TarjetaVacante, EstadoVacio, Icono, Modal, DatePipe, RouterLink, FormsModule],
  templateUrl: './vacantes.html',
  styleUrl: './vacantes.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Vacantes {
  private readonly servicioVacantes = inject(ServicioVacantes);
  private readonly servicioPostulaciones = inject(ServicioPostulaciones);
  private readonly servicioPerfil = inject(ServicioPerfilPostulante);
  private readonly feedback = inject(Feedback);
  private readonly router = inject(Router);
  private readonly sanitizer = inject(DomSanitizer);

  protected readonly busqueda = signal('');
  protected readonly filtrosAbiertos = signal(false);
  protected readonly filtroArea = signal('Todas');
  protected readonly filtroSede = signal('Todas');
  protected readonly filtroModalidad = signal('Todas');

  protected readonly vacanteSeleccionada = signal<Vacante | null>(null);
  protected readonly vacantePendiente = signal<Vacante | null>(null);
  protected readonly sedeMapa = signal<string | null>(null);
  protected readonly enviando = signal(false);
  protected readonly errorPostulacion = signal('');

  protected readonly mapEmbedUrl = computed<SafeResourceUrl | null>(() => {
    const sede = this.sedeMapa();
    if (!sede) return null;
    const query = encodeURIComponent(`Clínica Las Palmeras ${sede} Lima Perú`);
    return this.sanitizer.bypassSecurityTrustResourceUrl(
      `https://maps.google.com/maps?q=${query}&output=embed`,
    );
  });

  protected mapsLink(sede: string): string {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `Clínica Las Palmeras ${sede} Lima Perú`,
    )}`;
  }

  protected abrirMapa(vacante: Vacante): void {
    if (this.vacanteSeleccionada() || this.vacantePendiente() || this.filtrosAbiertos()) return;
    this.sedeMapa.set(vacante.sede);
  }

  protected cerrarMapa(): void {
    this.sedeMapa.set(null);
  }

  protected readonly perfil = this.servicioPerfil.perfil;
  protected readonly perfilCompleto = this.servicioPerfil.estaCompleto;

  protected readonly areas = computed(() => [
    ...new Set(this.servicioVacantes.lista().map((v) => v.area).filter(Boolean)),
  ]);

  protected readonly sedes = computed(() => [
    ...new Set(this.servicioVacantes.lista().map((v) => v.sede).filter(Boolean)),
  ]);

  protected readonly modalidades = computed(() => [
    ...new Set(this.servicioVacantes.lista().map((v) => v.modalidad).filter(Boolean)),
  ]);

  protected readonly hayFiltros = computed(
    () =>
      Boolean(this.busqueda().trim()) ||
      this.filtroArea() !== 'Todas' ||
      this.filtroSede() !== 'Todas' ||
      this.filtroModalidad() !== 'Todas',
  );

  protected readonly filtrosActivosCount = computed(
    () =>
      (this.filtroArea() !== 'Todas' ? 1 : 0) +
      (this.filtroSede() !== 'Todas' ? 1 : 0) +
      (this.filtroModalidad() !== 'Todas' ? 1 : 0),
  );

  protected readonly vacantes = computed(() => {
    const texto = normalizar(this.busqueda().trim());
    const area = this.filtroArea();
    const sede = this.filtroSede();
    const modalidad = this.filtroModalidad();

    return this.servicioVacantes.lista().filter(
      (v) =>
        (!texto || normalizar(`${v.titulo} ${v.area} ${v.sede}`).includes(texto)) &&
        (area === 'Todas' || v.area === area) &&
        (sede === 'Todas' || v.sede === sede) &&
        (modalidad === 'Todas' || v.modalidad === modalidad),
    );
  });

  protected limpiarFiltros(): void {
    this.busqueda.set('');
    this.filtroArea.set('Todas');
    this.filtroSede.set('Todas');
    this.filtroModalidad.set('Todas');
  }

  protected yaPostulo(id: number): boolean {
    return this.servicioPostulaciones.yaPostulo(id);
  }

  protected abrirConfirmacion(vacante: Vacante): void {
    if (this.yaPostulo(vacante.id)) return;
    this.errorPostulacion.set('');
    this.vacantePendiente.set(vacante);
  }

  protected cerrarConfirmacion(): void {
    if (this.enviando()) return;
    this.vacantePendiente.set(null);
    this.errorPostulacion.set('');
  }

  protected verDetalle(vacante: Vacante): void {
    this.vacanteSeleccionada.set(vacante);
  }

  protected cerrarDetalle(): void {
    this.vacanteSeleccionada.set(null);
  }

  protected postularDesdeDetalle(): void {
    const vacante = this.vacanteSeleccionada();
    if (vacante && !this.yaPostulo(vacante.id)) {
      this.vacanteSeleccionada.set(null);
      this.abrirConfirmacion(vacante);
    }
  }

  protected async confirmarPostulacion(): Promise<void> {
    const vacante = this.vacantePendiente();
    if (!vacante || this.enviando() || !this.perfilCompleto()) return;

    this.enviando.set(true);
    this.errorPostulacion.set('');

    try {
      await this.servicioPostulaciones.postularConPerfil(vacante, this.perfil());
      this.vacantePendiente.set(null);
      this.feedback.show(
        'success',
        'Postulación enviada',
        `Tu información personal y CV fueron compartidos para ${vacante.titulo}.`,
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
