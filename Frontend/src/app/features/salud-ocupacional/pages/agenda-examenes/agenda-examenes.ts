import { Component, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';

import { Feedback } from '../../../../core/services/feedback';
import {
  claveFecha,
  fechaCorta,
} from '../../../../core/utils/formato';
import { AvatarPostulante } from '../../../../shared/components/avatar-postulante/avatar-postulante';
import { Icon } from '../../../../shared/components/icono/icono';
import { Modal } from '../../../../shared/components/modal/modal';
import { CitaAgenda } from '../../models/cita-agenda';
import {
  ApartadoResultado,
  CONCLUSIONES,
  Conclusion,
} from '../../models/resultado-aptitud';
import { ServicioSaludOcupacional } from '../../services/servicio-salud';

type Sede = ServicioSaludOcupacional['sedes'][number];

interface CalendarDay {
  key: string;
  day: number;
  currentMonth: boolean;
}

const FOTOS_SEDES: Record<string, { foto: string; direccion: string }> = {
  'San Isidro': {
    foto: 'https://images.unsplash.com/photo-1586773860418-d37222d8fce3?auto=format&fit=crop&w=900&q=80',
    direccion: 'Av. Javier Prado Oeste 1450, San Isidro',
  },
  Miraflores: {
    foto: 'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=900&q=80',
    direccion: 'Av. José Pardo 620, Miraflores',
  },
  'La Molina': {
    foto: 'https://images.unsplash.com/photo-1538108149393-fbbd81895907?auto=format&fit=crop&w=900&q=80',
    direccion: 'Av. Raúl Ferrero 1280, La Molina',
  },
};

const FOTO_SEDE_RESPALDO = 'images/salud-ocupacional/banner-salud.jpg';

@Component({
  selector: 'app-agenda-examenes',
  standalone: true,
  imports: [FormsModule, RouterLink, Icon, Modal, AvatarPostulante],
  templateUrl: './agenda-examenes.html',
  styleUrl: './agenda-examenes.scss',
})
export class AgendaExamenes implements OnInit {
  readonly servicio = inject(ServicioSaludOcupacional);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly feedback = inject(Feedback);

  private cachedMapSite = '';
  private cachedMapUrl: SafeResourceUrl | null = null;

  readonly tonos = ['azul', 'celeste', 'verde'] as const;
  readonly weekdays = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  readonly conclusiones = CONCLUSIONES;

  fecha = claveFecha(new Date());
  displayedMonth = new Date(
    new Date().getFullYear(),
    new Date().getMonth(),
    1,
  );

  loading = true;
  busy = false;
  error = '';
  notice = '';
  modalError = '';

  sedeSeleccionada: Sede | null = null;
  citaDetalle: CitaAgenda | null = null;
  citaEnAtencion: CitaAgenda | null = null;
  apartados: ApartadoResultado[] = [];
  apartadoActivo = 0;
  conclusion: Conclusion = 'Apto';
  observacion = '';
  confirmandoEnvio = false;

  citaInasistencia: CitaAgenda | null = null;
  motivoInasistencia = '';

  get monthLabel(): string {
    const label = this.displayedMonth.toLocaleDateString('es-PE', {
      month: 'long',
      year: 'numeric',
    });
    return label.charAt(0).toUpperCase() + label.slice(1);
  }

  get appointmentDates(): Set<string> {
    return new Set(this.servicio.citas().map((c) => c.date));
  }

  get calendarDays(): CalendarDay[] {
    const year = this.displayedMonth.getFullYear();
    const month = this.displayedMonth.getMonth();
    const first = new Date(year, month, 1);
    const offset = (first.getDay() + 6) % 7;
    const start = new Date(year, month, 1 - offset);

    return Array.from({ length: 42 }, (_, index) => {
      const current = new Date(start);
      current.setDate(start.getDate() + index);
      return {
        key: claveFecha(current),
        day: current.getDate(),
        currentMonth: current.getMonth() === month,
      };
    });
  }

  get titulo(): string {
    const texto = new Date(`${this.fecha}T00:00:00`).toLocaleDateString(
      'es-PE',
      { weekday: 'long', day: 'numeric', month: 'long' },
    );

    return texto.charAt(0).toUpperCase() + texto.slice(1);
  }

  get citas() {
    return this.servicio.agendaDelDia(this.fecha);
  }

  get proximaFecha(): string | null {
    const fechas = this.servicio
      .citas()
      .map((cita) => cita.date)
      .filter((fecha) => fecha > this.fecha)
      .sort();

    return fechas[0] ?? null;
  }

  get apartadosCompletosCount(): number {
    return this.apartados.filter(
      (a) => Boolean(a.archivo) && Boolean(a.comentario.trim()),
    ).length;
  }

  get apartadosCompletos(): boolean {
    return (
      this.apartados.length === 4 &&
      this.apartadosCompletosCount === 4
    );
  }

  apartadoCompleto(apartado: ApartadoResultado): boolean {
    return Boolean(apartado.archivo) && Boolean(apartado.comentario.trim());
  }

  async ngOnInit(): Promise<void> {
    try {
      await this.servicio.cargar();
      if (this.citas.length === 0) {
        const destino =
          this.proximaFecha ??
          this.servicio
            .citas()
            .map((c) => c.date)
            .sort((a, b) => b.localeCompare(a))[0];
        if (destino) {
          this.irAFecha(destino);
        }
      }
    } catch (error) {
      this.error =
        error instanceof Error
          ? error.message
          : 'No se pudo cargar la agenda.';
    } finally {
      this.loading = false;
    }
  }

  fechaCorta(valor: string): string {
    return fechaCorta(valor);
  }

  changeMonth(delta: number): void {
    this.displayedMonth = new Date(
      this.displayedMonth.getFullYear(),
      this.displayedMonth.getMonth() + delta,
      1,
    );
  }

  selectDay(day: CalendarDay): void {
    this.fecha = day.key;
    if (!day.currentMonth) {
      const parsed = new Date(`${day.key}T00:00:00`);
      this.displayedMonth = new Date(parsed.getFullYear(), parsed.getMonth(), 1);
    }
  }

  isToday(key: string): boolean {
    return key === claveFecha(new Date());
  }

  cupos(sede: string): number {
    return this.servicio.cuposDisponibles(sede, this.fecha);
  }

  etiquetaCupos(sede: string): string {
    const total = this.cupos(sede);

    if (!total) return 'Sin cupos';

    return `${total} ${total === 1 ? 'cupo' : 'cupos'}`;
  }

  horarios(sede: string): string[] {
    return this.servicio.horariosDisponibles(sede, this.fecha);
  }

  horariosOcupados(sede: string): string[] {
    return this.citas
      .filter((c) => c.sede === sede)
      .map((c) => c.hora);
  }

  citasDeSede(sede: string) {
    return this.citas.filter((cita) => cita.sede === sede);
  }

  etiquetaFecha(fecha: string): string {
    return new Date(`${fecha}T00:00:00`).toLocaleDateString('es-PE', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
  }

  irAFecha(fecha: string): void {
    this.fecha = fecha;
    const parsed = new Date(`${fecha}T00:00:00`);
    this.displayedMonth = new Date(parsed.getFullYear(), parsed.getMonth(), 1);
  }

  verSede(sede: Sede): void {
    this.sedeSeleccionada = sede;
  }

  sedeInfo(sede: Sede): { foto: string; direccion: string } {
    return (
      FOTOS_SEDES[sede.name] ?? {
        foto: FOTO_SEDE_RESPALDO,
        direccion: `Clínica Las Palmeras · ${sede.name}, Lima`,
      }
    );
  }

  sedeMapUrl(sede: Sede): SafeResourceUrl {
    if (this.cachedMapSite !== sede.name || !this.cachedMapUrl) {
      const query = encodeURIComponent(`Clínica Las Palmeras ${sede.name} Lima Perú`);
      this.cachedMapUrl = this.sanitizer.bypassSecurityTrustResourceUrl(
        `https://maps.google.com/maps?q=${query}&output=embed`,
      );
      this.cachedMapSite = sede.name;
    }
    return this.cachedMapUrl;
  }

  usarFotoRespaldo(event: Event): void {
    const img = event.currentTarget as HTMLImageElement;
    if (!img.src.endsWith(FOTO_SEDE_RESPALDO)) {
      img.src = FOTO_SEDE_RESPALDO;
    }
  }

  cerrarSede(): void {
    this.sedeSeleccionada = null;
  }

  verDetalleCita(cita: CitaAgenda): void {
    this.citaDetalle = cita;
  }

  cerrarDetalleCita(): void {
    this.citaDetalle = null;
  }

  empezarAtencionDesdeDetalle(cita: CitaAgenda): void {
    this.citaDetalle = null;
    this.empezarAtencion(cita);
  }

  inasistenciaDesdeDetalle(cita: CitaAgenda): void {
    this.citaDetalle = null;
    this.abrirInasistencia(cita);
  }

  empezarAtencion(cita: CitaAgenda): void {
    this.citaEnAtencion = cita;
    this.apartados = this.servicio
      .obtenerApartados(cita.applicationId)
      .map((a) => ({ ...a }));
    this.apartadoActivo = 0;
    this.conclusion = 'Apto';
    this.observacion = '';
    this.confirmandoEnvio = false;
    this.modalError = '';
  }

  seleccionarApartado(index: number): void {
    this.apartadoActivo = Math.max(0, Math.min(index, this.apartados.length - 1));
  }

  apartadoAnterior(): void {
    if (this.apartadoActivo > 0) this.apartadoActivo--;
  }

  apartadoSiguiente(): void {
    if (this.apartadoActivo < this.apartados.length - 1) this.apartadoActivo++;
  }

  cerrarAtencion(): void {
    if (this.busy) return;
    this.citaEnAtencion = null;
    this.confirmandoEnvio = false;
    this.modalError = '';
  }

  adjuntarArchivoApartado(index: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    this.modalError = '';
    const reader = new FileReader();
    reader.onload = () => {
      const url = typeof reader.result === 'string' ? reader.result : '';
      this.apartados = this.apartados.map((a, i) =>
        i === index
          ? {
              ...a,
              archivo: {
                name: file.name,
                url,
                sizeBytes: file.size,
              },
            }
          : a,
      );
      if (this.citaEnAtencion) {
        this.servicio.guardarApartados(this.citaEnAtencion.applicationId, this.apartados);
      }
    };
    reader.readAsDataURL(file);
  }

  eliminarArchivoApartado(index: number): void {
    this.apartados = this.apartados.map((a, i) =>
      i === index ? { ...a, archivo: undefined } : a,
    );
    if (this.citaEnAtencion) {
      this.servicio.guardarApartados(this.citaEnAtencion.applicationId, this.apartados);
    }
  }

  guardarProgresoApartados(): void {
    if (!this.citaEnAtencion) return;
    this.servicio.guardarApartados(this.citaEnAtencion.applicationId, this.apartados);
    this.notice = `Avance guardado para ${this.citaEnAtencion.nombre}.`;
  }

  solicitarConfirmacionEnvio(): void {
    if (!this.apartadosCompletos) {
      this.modalError =
        'Completa los cuatro apartados (archivo y comentario en cada uno) antes de enviar a RR. HH.';
      return;
    }
    this.modalError = '';
    this.confirmandoEnvio = true;
  }

  async enviarResultadoARrhh(): Promise<void> {
    if (this.busy || !this.citaEnAtencion) return;
    this.busy = true;
    this.modalError = '';

    try {
      const cita = this.citaEnAtencion;
      await this.servicio.registrarAptitud({
        applicationId: cita.applicationId,
        conclusion: this.conclusion,
        note: this.observacion,
        apartados: this.apartados,
      });

      this.citaEnAtencion = null;
      this.confirmandoEnvio = false;
      this.notice =
        this.conclusion === 'No apto'
          ? `Conclusión registrada para ${cita.nombre}: No apto. La postulación finalizó y se notificó respetuosamente.`
          : `Conclusión enviada a RR. HH. para ${cita.nombre}: ${this.conclusion}.`;
      this.feedback.show(
        'success',
        'Conclusión enviada a RR. HH.',
        `${cita.nombre} fue evaluado con resultado "${this.conclusion}".`,
      );
    } catch (error) {
      this.modalError =
        error instanceof Error ? error.message : 'No se pudo enviar el resultado.';
      this.feedback.show('error', 'No se pudo enviar', this.modalError);
    } finally {
      this.busy = false;
    }
  }

  abrirInasistencia(cita: CitaAgenda): void {
    this.citaInasistencia = cita;
    this.motivoInasistencia = '';
    this.modalError = '';
  }

  cerrarInasistencia(): void {
    if (this.busy) return;
    this.citaInasistencia = null;
    this.modalError = '';
  }

  async confirmarInasistencia(): Promise<void> {
    if (this.busy || !this.citaInasistencia) return;
    if (!this.motivoInasistencia.trim()) {
      this.modalError = 'Ingresa el motivo de la inasistencia.';
      return;
    }

    this.busy = true;
    this.modalError = '';

    try {
      const cita = this.citaInasistencia;
      await this.servicio.registrarInasistencia(
        cita.applicationId,
        cita.id,
        this.motivoInasistencia.trim(),
      );
      this.citaInasistencia = null;
      this.notice = `Se registró la inasistencia de ${cita.nombre} y se notificó a RR. HH. y al postulante.`;
    } catch (error) {
      this.modalError =
        error instanceof Error ? error.message : 'No se pudo registrar la inasistencia.';
    } finally {
      this.busy = false;
    }
  }

}
