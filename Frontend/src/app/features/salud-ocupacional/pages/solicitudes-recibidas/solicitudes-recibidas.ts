import { Component, inject, OnInit } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';

import { Feedback } from '../../../../core/services/feedback';
import {
  claveFecha,
  fechaCorta,
} from '../../../../core/utils/formato';
import { AvatarPostulante } from '../../../../shared/components/avatar-postulante/avatar-postulante';
import { Icon } from '../../../../shared/components/icono/icono';
import { Modal } from '../../../../shared/components/modal/modal';
import {
  EstadoSolicitud,
  SolicitudVista,
  TIPOS_EXAMEN,
} from '../../models/solicitud-examen';
import { ServicioSaludOcupacional } from '../../services/servicio-salud';

type FiltroEstado = EstadoSolicitud | 'todas';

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
  selector: 'app-solicitudes-recibidas',
  standalone: true,
  imports: [FormsModule, Icon, Modal, AvatarPostulante],
  templateUrl: './solicitudes-recibidas.html',
  styleUrl: './solicitudes-recibidas.scss',
})
export class SolicitudesRecibidas implements OnInit {
  readonly servicio = inject(ServicioSaludOcupacional);
  private readonly feedback = inject(Feedback);

  readonly tipos = TIPOS_EXAMEN;
  readonly hoy = claveFecha(new Date());

  loading = true;
  saving = false;
  error = '';

  busqueda = '';
  estadoFiltro: FiltroEstado = 'todas';
  tipoFiltro = 'todos';
  puestoFiltro = 'todos';
  sedeFiltro = 'todas';
  filtrosAbiertos = false;
  pagePendientes = 1;
  pageProgramadas = 1;
  pageSize = 5;
  vista: 'nuevas' | 'gestionadas' = 'nuevas';

  get totalNuevas(): number {
    return this.servicio.solicitudesVista().filter(s => s.estado === 'Pendiente').length;
  }

  get totalGestionadas(): number {
    return this.servicio.solicitudesVista().filter(s => s.estado !== 'Pendiente').length;
  }

  get totalVista(): number {
    return this.vista === 'nuevas' ? this.pendientesFiltradas.length : this.programadasFiltradas.length;
  }

  cambiarVista(vista: 'nuevas' | 'gestionadas'): void {
    if (this.vista === vista) return;
    this.vista = vista;
    this.estadoFiltro = 'todas';
    this.sedeFiltro = 'todas';
    this.resetPages();
  }

  /** Solicitud que se está programando. */
  seleccion: SolicitudVista | null = null;
  /** Solicitud cuyo detalle se está viendo. */
  detalle: SolicitudVista | null = null;

  formError = '';
  form = {
    sede: '',
    fecha: '',
    hora: '',
    tipo: TIPOS_EXAMEN[0] as string,
    recomendaciones: '',
  };

  get sedeSeleccionadaInfo(): { foto: string; direccion: string; horario: string } {
    const sede = this.servicio.sedes.find((s) => s.name === this.form.sede);
    const meta = FOTOS_SEDES[this.form.sede] ?? {
      foto: FOTO_SEDE_RESPALDO,
      direccion: `Clínica Las Palmeras · ${this.form.sede}, Lima`,
    };
    return {
      foto: meta.foto,
      direccion: meta.direccion,
      horario: sede ? `${sede.opening} – ${sede.closing}` : '08:00 – 17:00',
    };
  }

  usarFotoRespaldo(event: Event): void {
    const img = event.currentTarget as HTMLImageElement;
    if (!img.src.endsWith(FOTO_SEDE_RESPALDO)) {
      img.src = FOTO_SEDE_RESPALDO;
    }
  }

  get horarios(): string[] {
    return this.servicio.horariosDisponibles(this.form.sede, this.form.fecha);
  }

  get puestos(): string[] {
    return Array.from(
      new Set(
        this.servicio
          .solicitudesVista()
          .map((s) => s.puesto)
          .filter(Boolean),
      ),
    ).sort();
  }

  get sedesFiltro(): string[] {
    return this.servicio.sedes.map((s) => s.name);
  }

  get filtradas(): SolicitudVista[] {
    const texto = this.normalizar(this.busqueda);

    return this.servicio.solicitudesVista().filter((solicitud) => {
      if (this.estadoFiltro !== 'todas' && solicitud.estado !== this.estadoFiltro) {
        return false;
      }
      if (this.tipoFiltro !== 'todos' && solicitud.tipo !== this.tipoFiltro) {
        return false;
      }
      if (this.puestoFiltro !== 'todos' && solicitud.puesto !== this.puestoFiltro) {
        return false;
      }
      if (
        this.sedeFiltro !== 'todas' &&
        !(solicitud.programacion ?? '').toLowerCase().includes(this.sedeFiltro.toLowerCase())
      ) {
        return false;
      }
      if (
        texto &&
        !this.normalizar(
          `${solicitud.nombre} ${solicitud.puesto} ${solicitud.dni} ${solicitud.tipo}`,
        ).includes(texto)
      ) {
        return false;
      }
      return true;
    });
  }

  get pendientesFiltradas(): SolicitudVista[] {
    return this.filtradas.filter((s) => s.estado === 'Pendiente');
  }

  get programadasFiltradas(): SolicitudVista[] {
    return this.filtradas.filter(
      (s) => s.estado === 'Programada' || s.estado === 'Realizada',
    );
  }

  get totalPagesPendientes(): number {
    return Math.max(1, Math.ceil(this.pendientesFiltradas.length / this.pageSize));
  }

  get currentPagePendientes(): number {
    return Math.min(this.pagePendientes, this.totalPagesPendientes);
  }

  get pagedPendientes(): SolicitudVista[] {
    const start = (this.currentPagePendientes - 1) * this.pageSize;
    return this.pendientesFiltradas.slice(start, start + this.pageSize);
  }

  get pageNumbersPendientes(): number[] {
    return Array.from({ length: this.totalPagesPendientes }, (_, i) => i + 1);
  }

  prevPendientes(): void {
    if (this.currentPagePendientes > 1) {
      this.pagePendientes = this.currentPagePendientes - 1;
    }
  }

  nextPendientes(): void {
    if (this.currentPagePendientes < this.totalPagesPendientes) {
      this.pagePendientes = this.currentPagePendientes + 1;
    }
  }

  goToPendientes(p: number): void {
    this.pagePendientes = p;
  }

  get totalPagesProgramadas(): number {
    return Math.max(1, Math.ceil(this.programadasFiltradas.length / this.pageSize));
  }

  get currentPageProgramadas(): number {
    return Math.min(this.pageProgramadas, this.totalPagesProgramadas);
  }

  get pagedProgramadas(): SolicitudVista[] {
    const start = (this.currentPageProgramadas - 1) * this.pageSize;
    return this.programadasFiltradas.slice(start, start + this.pageSize);
  }

  get pageNumbersProgramadas(): number[] {
    return Array.from({ length: this.totalPagesProgramadas }, (_, i) => i + 1);
  }

  prevProgramadas(): void {
    if (this.currentPageProgramadas > 1) {
      this.pageProgramadas = this.currentPageProgramadas - 1;
    }
  }

  nextProgramadas(): void {
    if (this.currentPageProgramadas < this.totalPagesProgramadas) {
      this.pageProgramadas = this.currentPageProgramadas + 1;
    }
  }

  goToProgramadas(p: number): void {
    this.pageProgramadas = p;
  }

  resetPages(): void {
    this.pagePendientes = 1;
    this.pageProgramadas = 1;
  }

  get filtrosActivosCount(): number {
    let count = 0;
    if (this.estadoFiltro !== 'todas') count++;
    if (this.tipoFiltro !== 'todos') count++;
    if (this.puestoFiltro !== 'todos') count++;
    if (this.sedeFiltro !== 'todas') count++;
    return count;
  }

  get hayFiltros(): boolean {
    return this.filtrosActivosCount > 0 || !!this.busqueda.trim();
  }

  async ngOnInit(): Promise<void> {
    try {
      await this.servicio.cargar();
    } catch (error) {
      this.error = this.mensaje(error, 'No se pudieron cargar las solicitudes.');
    } finally {
      this.loading = false;
    }
  }


  /** Separa "fecha · hora · sede" de `programacion` para mostrarlo en columnas claras. */
  datosProgramacion(solicitud: SolicitudVista): {
    fecha: string;
    hora: string;
    sede: string;
  } {
    const partes = (solicitud.programacion ?? '')
      .split('·')
      .map((p) => p.trim())
      .filter(Boolean);

    return {
      fecha: partes[0] ?? '—',
      hora: partes[1] ?? '—',
      sede: partes[2] ?? '—',
    };
  }

  /** Color de la etiqueta de cada estado (mismas familias que Postulante). */
  tono(estado: EstadoSolicitud): string {
    if (estado === 'Pendiente') return 'ambar';

    return estado === 'Programada' ? 'celeste' : 'verde';
  }

  limpiarFiltros(): void {
    this.busqueda = '';
    this.estadoFiltro = 'todas';
    this.tipoFiltro = 'todos';
    this.puestoFiltro = 'todos';
    this.sedeFiltro = 'todas';
    this.resetPages();
  }

  verDetalle(solicitud: SolicitudVista): void {
    this.detalle = solicitud;
  }

  cerrarDetalle(): void {
    this.detalle = null;
  }

  programarDesdeDetalle(): void {
    const solicitud = this.detalle;

    this.detalle = null;

    if (solicitud) this.abrir(solicitud);
  }

  abrir(solicitud: SolicitudVista): void {
    if (solicitud.demostracion || solicitud.estado !== 'Pendiente' || this.saving) return;

    const sede = this.servicio.sedes[0]?.name ?? '';

    this.seleccion = solicitud;
    this.formError = '';
    this.form = {
      sede,
      fecha: this.primerDiaDisponible(sede),
      hora: '',
      tipo: TIPOS_EXAMEN[0],
      recomendaciones: '',
    };
    this.ajustarHora();
  }

  cerrar(): void {
    if (this.saving) return;

    this.seleccion = null;
  }

  cambioSede(): void {
    this.form.fecha = this.primerDiaDisponible(this.form.sede);
    this.ajustarHora();
  }

  ajustarHora(): void {
    this.form.hora = this.horarios[0] ?? '';
  }

  async confirmar(formulario: NgForm): Promise<void> {
    if (this.saving || !this.seleccion) return;

    formulario.control.markAllAsTouched();
    this.formError = '';

    if (formulario.invalid || !this.form.hora) {
      this.formError = 'Selecciona un horario disponible.';
      return;
    }

    if (this.form.fecha < claveFecha(new Date()) || !this.horarios.includes(this.form.hora)) {
      this.formError = 'Selecciona una fecha y horario disponibles.';
      return;
    }
    if (new Date(`${this.form.fecha}T${this.form.hora}:00`).getTime() <= Date.now()) {
      this.formError = 'El examen debe programarse en un horario futuro.';
      return;
    }
    this.saving = true;

    try {
      const solicitud = this.seleccion;

      await this.servicio.programar({
        applicationId: solicitud.id,
        ...this.form,
      });

      this.seleccion = null;
      this.error = '';
      this.feedback.show(
        'success',
        'Evaluación médica programada',
        `${solicitud.nombre} fue agendado para el ${fechaCorta(this.form.fecha)} a las ${this.form.hora} en Sede ${this.form.sede}.`,
      );
    } catch (error) {
      this.formError = this.mensaje(error, 'No se pudo programar la evaluación.');
      this.feedback.show('error', 'No se pudo programar', this.formError);
      this.ajustarHora();
    } finally {
      this.saving = false;
    }
  }

  /** Busca desde hoy el primer día de los próximos 30 con horarios libres. */
  private primerDiaDisponible(sede: string): string {
    const dia = new Date();

    for (let i = 0; i < 30; i++) {
      const clave = claveFecha(dia);

      if (this.servicio.horariosDisponibles(sede, clave).length) return clave;

      dia.setDate(dia.getDate() + 1);
    }

    return this.hoy;
  }

  private normalizar(valor: string): string {
    return valor
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }

  private mensaje(error: unknown, alternativo: string): string {
    return error instanceof Error ? error.message : alternativo;
  }
}
