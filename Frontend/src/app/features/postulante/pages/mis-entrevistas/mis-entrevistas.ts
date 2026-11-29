import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { EstadoVacio } from '../../components/estado-vacio/estado-vacio';
import { ServicioEntrevistas } from '../../services/servicio-entrevistas';
import { Icono } from '../../components/icono/icono';
import { Modal } from '../../../../shared/components/modal/modal';
import { Entrevista } from '../../models/entrevista';
import { claveFecha } from '../../../../core/utils/formato';

interface CalendarDay {
  key: string;
  day: number;
  currentMonth: boolean;
}

@Component({
  selector: 'app-mis-entrevistas',
  imports: [EstadoVacio, Icono, Modal, RouterLink],
  templateUrl: './mis-entrevistas.html',
  styleUrl: './mis-entrevistas.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MisEntrevistas {
  private readonly servicio = inject(ServicioEntrevistas);
  private readonly sanitizer = inject(DomSanitizer);

  protected readonly todas = this.servicio.lista;
  protected readonly fechaSeleccionada = signal('');
  protected readonly mesMostrado = signal(
    new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  );
  protected readonly lugarMapa = signal<string | null>(null);

  protected readonly diasSemana = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

  protected readonly fechasConEntrevista = computed(
    () => new Set(this.todas().map((e) => e.fecha)),
  );

  protected readonly entrevistas = computed(() => {
    const f = this.fechaSeleccionada();
    return f ? this.todas().filter((e) => e.fecha === f) : this.todas();
  });

  protected readonly etiquetaMes = computed(() => {
    const label = this.mesMostrado().toLocaleDateString('es-PE', {
      month: 'long',
      year: 'numeric',
    });
    return label.charAt(0).toUpperCase() + label.slice(1);
  });

  protected readonly diasCalendario = computed<CalendarDay[]>(() => {
    const base = this.mesMostrado();
    const year = base.getFullYear();
    const month = base.getMonth();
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
  });

  protected readonly mapEmbedUrl = computed<SafeResourceUrl | null>(() => {
    const lugar = this.lugarMapa();
    if (!lugar) return null;
    const query = encodeURIComponent(`Clínica Las Palmeras ${lugar} Lima Perú`);
    return this.sanitizer.bypassSecurityTrustResourceUrl(
      `https://maps.google.com/maps?q=${query}&output=embed`,
    );
  });

  protected mapsLink(lugar: string): string {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `Clínica Las Palmeras ${lugar} Lima Perú`,
    )}`;
  }

  protected fechaLarga(fecha: string): string {
    const texto = new Date(`${fecha}T12:00:00`).toLocaleDateString('es-PE', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  }

  protected cambiarMes(delta: number): void {
    const actual = this.mesMostrado();
    this.mesMostrado.set(new Date(actual.getFullYear(), actual.getMonth() + delta, 1));
  }

  protected seleccionarDia(day: CalendarDay): void {
    this.fechaSeleccionada.set(
      this.fechaSeleccionada() === day.key ? '' : day.key,
    );
    if (!day.currentMonth) {
      const parsed = new Date(`${day.key}T00:00:00`);
      this.mesMostrado.set(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
    }
  }

  protected esHoy(key: string): boolean {
    return key === claveFecha(new Date());
  }

  protected esVirtual(e: Entrevista): boolean {
    return e.modalidad.toLowerCase().includes('virtual');
  }

  protected recomendacionEntrevista(e: Entrevista): string {
    return this.esVirtual(e)
      ? 'Asegúrate de contar con buena conexión a internet, cámara y un ambiente iluminado.'
      : 'Llega con 10 minutos de anticipación portando tu DNI físico.';
  }

  protected abrirMapa(lugar: string): void {
    this.lugarMapa.set(lugar);
  }

  protected cerrarMapa(): void {
    this.lugarMapa.set(null);
  }

  protected obtenerDia(fecha: string): string {
    const parts = fecha.split('-');
    return parts[2] || '';
  }

  protected obtenerMes(fecha: string): string {
    const meses = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SET', 'OCT', 'NOV', 'DIC'];
    const parts = fecha.split('-');
    const m = parseInt(parts[1], 10);
    return meses[m - 1] || '';
  }

  protected agendarCalendario(e: Entrevista): void {
    const titulo = encodeURIComponent(`Entrevista Clínica Las Palmeras - ${e.puesto}`);
    const detalles = encodeURIComponent(
      `Entrevista ${e.modalidad} para ${e.puesto} en Clínica Las Palmeras.\nAcceso / Lugar: ${e.lugar}`,
    );
    const ubicacion = encodeURIComponent(e.lugar);
    const start = e.fecha.replace(/-/g, '') + 'T' + e.hora.replace(/:/g, '') + '00';
    const url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${titulo}&details=${detalles}&location=${ubicacion}&dates=${start}/${start}`;
    window.open(url, '_blank');
  }
}
