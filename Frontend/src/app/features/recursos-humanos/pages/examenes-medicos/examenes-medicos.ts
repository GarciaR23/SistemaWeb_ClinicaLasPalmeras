import { Component, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

import { HealthService, MedicalSite } from '../../services/servicio-resultados-medicos';
import { ApplicantsService } from '../../services/servicio-postulantes';
import { LocalStore } from '../../../../core/services/almacenamiento-local';
import { Notifications } from '../../../../core/services/notificaciones';
import { Feedback } from '../../../../core/services/feedback';
import { ApartadoResultado } from '../../../salud-ocupacional/models/resultado-aptitud';
import { Icon } from '../../../../shared/components/icono/icono';
import { Modal } from '../../../../shared/components/modal/modal';
import { AvatarPostulante } from '../../../../shared/components/avatar-postulante/avatar-postulante';

export type MedicalTrackingStatus =
  | 'Pendiente'
  | 'Programada'
  | 'Atendida'
  | 'Resultado recibido';

export interface MedicalTrackingRow {
  applicationId: number;
  name: string;
  role: string;
  experience: string;
  location: string;
  date: string;
  time: string;
  site: string;
  trackingStatus: MedicalTrackingStatus;
  acceptedDocs: number;
  totalDocs: number;
  allDocsAccepted: boolean;
}

@Component({
  selector: 'app-examenes-medicos',
  standalone: true,
  imports: [FormsModule, RouterLink, Icon, Modal, AvatarPostulante],
  templateUrl: './examenes-medicos.html',
  styleUrl: './examenes-medicos.scss',
})
export class ExamenesMedicos implements OnInit {
  readonly service = inject(HealthService);
  readonly applicants = inject(ApplicantsService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly store = inject(LocalStore);
  private readonly notifications = inject(Notifications);
  private readonly feedback = inject(Feedback);

  query = '';
  statusFilter = 'Todos';
  siteFilter = 'Todas';
  filtrosAbiertos = false;
  page = 1;
  readonly pageSize = 5;

  // Vacío para mostrar las evaluaciones al abrir la página.
  selectedDate = '';

  loading = true;
  error = '';
  selectedSite: MedicalSite | null = null;
  private cachedMapSite = '';
  private cachedMapUrl: SafeResourceUrl | null = null;

  reviewRow: MedicalTrackingRow | null = null;
  reviewSections: ApartadoResultado[] = [];
  viewedDocs: Record<string, boolean> = {};
  previewPdfTitle = '';
  previewPdfRawUrl = '';
  previewPdfUrl: SafeResourceUrl | null = null;
  rejectingSection: ApartadoResultado | null = null;
  rejectReason = '';
  rejectError = '';

  get minimumDate(): string {
    return this.dateKey(new Date());
  }

  get hasFilters(): boolean {
    return Boolean(
      this.selectedDate ||
        this.statusFilter !== 'Todos' ||
        this.siteFilter !== 'Todas',
    );
  }

  get filtrosActivosCount(): number {
    let count = 0;
    if (this.selectedDate) count++;
    if (this.statusFilter !== 'Todos') count++;
    if (this.siteFilter !== 'Todas') count++;
    return count;
  }

  get capacityDate(): string {
    return this.selectedDate || this.minimumDate;
  }

  get capacityLabel(): string {
    return this.selectedDate
      ? this.formatDate(this.selectedDate)
      : 'hoy';
  }

  get rows(): MedicalTrackingRow[] {
    const query = this.query.trim().toLocaleLowerCase('es');
    const appointments = this.service.appointments();
    const fitnessList = this.service.fitness();

    return this.applicants
      .candidates()
      .filter((c) =>
        ['Solicitud médica', 'Examen médico', 'Evaluado'].includes(c.status),
      )
      .map((c): MedicalTrackingRow => {
        const appt = appointments.find((a) => a.applicationId === c.id);
        const hasFitness = fitnessList.some((f) => f.applicationId === c.id);
        let trackingStatus: MedicalTrackingStatus = 'Pendiente';

        if (hasFitness || ['Evaluado', 'Contratado'].includes(c.status)) {
          trackingStatus = 'Resultado recibido';
        } else if (appt?.attendanceStatus === 'Atendida') {
          trackingStatus = 'Atendida';
        } else if (appt || c.status === 'Examen médico') {
          trackingStatus = 'Programada';
        }

        const sections = this.sectionsFor(c.id);
        const acceptedDocs = sections.filter((s) => s.rrhhStatus === 'Aceptado').length;

        return {
          applicationId: c.id,
          name: c.name,
          role: c.role,
          experience: c.experience,
          location: c.location,
          date: appt?.date ?? '',
          time: appt?.time ?? '',
          site: appt?.site ?? '',
          trackingStatus,
          acceptedDocs,
          totalDocs: sections.length,
          allDocsAccepted: sections.length === 4 && acceptedDocs === 4,
        };
      })
      .filter((row) => {
        const text = [row.name, row.role, row.site]
          .filter(Boolean)
          .join(' ')
          .toLocaleLowerCase('es');
        const matchesStatus =
          this.statusFilter === 'Todos' || row.trackingStatus === this.statusFilter;
        const matchesSite =
          this.siteFilter === 'Todas' || row.site === this.siteFilter;
        const matchesDate = !this.selectedDate || row.date === this.selectedDate;
        const matchesQuery = !query || text.includes(query);
        return matchesStatus && matchesSite && matchesDate && matchesQuery;
      })
      .sort((a, b) => {
        if (!a.date && !b.date) return b.applicationId - a.applicationId;
        if (!a.date) return -1;
        if (!b.date) return 1;
        return `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`);
      });
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.rows.length / this.pageSize));
  }

  get currentPage(): number {
    return Math.min(this.page, this.totalPages);
  }

  get pagedRows(): MedicalTrackingRow[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.rows.slice(start, start + this.pageSize);
  }

  get pageNumbers(): number[] {
    return Array.from({ length: this.totalPages }, (_, i) => i + 1);
  }

  prevPage(): void {
    if (this.currentPage > 1) this.page = this.currentPage - 1;
  }

  nextPage(): void {
    if (this.currentPage < this.totalPages) this.page = this.currentPage + 1;
  }

  goToPage(p: number): void {
    this.page = p;
  }

  openSite(site: MedicalSite): void { this.selectedSite = site; }

  get mapEmbedUrl(): SafeResourceUrl | null {
    if (!this.selectedSite) return null;
    if (this.cachedMapSite !== this.selectedSite.name) {
      const query = encodeURIComponent(`Clínica Las Palmeras ${this.selectedSite.name} Lima Perú`);
      this.cachedMapUrl = this.sanitizer.bypassSecurityTrustResourceUrl(`https://maps.google.com/maps?q=${query}&output=embed`);
      this.cachedMapSite = this.selectedSite.name;
    }
    return this.cachedMapUrl;
  }

  mapsLink(site: string): string {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`Clínica Las Palmeras ${site} Lima Perú`)}`;
  }

  async ngOnInit(): Promise<void> {
    try {
      await this.applicants.load();
      await this.service.load();
    } catch {
      this.error = 'No se pudo cargar toda la información médica.';
    } finally {
      this.loading = false;
    }
  }

  candidate(id: number) {
    return this.applicants
      .candidates()
      .find((item) => item.id === id);
  }

  name(id: number): string {
    return this.candidate(id)?.name ?? 'Postulante';
  }

  role(id: number): string {
    return this.candidate(id)?.role ?? 'Puesto sin registrar';
  }

  status(id: number): string {
    return this.candidate(id)?.status ?? '';
  }

  initials(id: number): string {
    return this.name(id)
      .replace(
        /^(?:(?:dr|dra|lic|tec|ing|mg|sr|sra)\.?\s+)+/i,
        '',
      )
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase();
  }

  slots(site: string): number {
    return this.service.availableSlots(
      site,
      this.capacityDate,
    ).length;
  }

  formatDate(value: string): string {
    const [year, month, day] = value.split('-').map(Number);

    return new Date(year, month - 1, day).toLocaleDateString(
      'es-PE',
      {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      },
    );
  }

  clearFilters(): void {
    this.query = '';
    this.selectedDate = '';
    this.statusFilter = 'Todos';
    this.siteFilter = 'Todas';
    this.page = 1;
  }

  private sectionsFor(applicationId: number): ApartadoResultado[] {
    const mapa = this.store.read<Record<string, ApartadoResultado[]>>(
      'medical-clinical-sections',
      {},
    );
    return (
      mapa[String(applicationId)] ?? [
        { id: 'apartado-1', titulo: 'Apartado 1', comentario: '' },
        { id: 'apartado-2', titulo: 'Apartado 2', comentario: '' },
        { id: 'apartado-3', titulo: 'Apartado 3', comentario: '' },
        { id: 'apartado-4', titulo: 'Apartado 4', comentario: '' },
      ]
    );
  }

  private saveSections(applicationId: number, sections: ApartadoResultado[]): void {
    const mapa = this.store.read<Record<string, ApartadoResultado[]>>(
      'medical-clinical-sections',
      {},
    );
    mapa[String(applicationId)] = sections;
    this.store.write('medical-clinical-sections', mapa, false);
  }

  openDocsReview(row: MedicalTrackingRow): void {
    this.reviewRow = row;
    this.reviewSections = this.sectionsFor(row.applicationId);
  }

  closeDocsReview(): void {
    this.reviewRow = null;
    this.reviewSections = [];
  }

  openSectionPdf(sec: ApartadoResultado): void {
    if (!sec.archivo?.url) return;
    this.viewedDocs[sec.id] = true;
    this.previewPdfTitle = `${sec.titulo} · ${sec.archivo.name}`;
    this.previewPdfRawUrl = sec.archivo.url;
    this.previewPdfUrl = this.sanitizer.bypassSecurityTrustResourceUrl(sec.archivo.url);
  }

  closePdfPreview(): void {
    this.previewPdfTitle = '';
    this.previewPdfRawUrl = '';
    this.previewPdfUrl = null;
  }

  acceptSection(sec: ApartadoResultado): void {
    if (!this.reviewRow) return;
    this.reviewSections = this.reviewSections.map((item) =>
      item.id === sec.id
        ? { ...item, rrhhStatus: 'Aceptado', rrhhRejectionReason: undefined }
        : item,
    );
    this.saveSections(this.reviewRow.applicationId, this.reviewSections);
    this.feedback.show(
      'success',
      'Resultado médico aceptado',
      `"${sec.titulo}" fue validado correctamente.`,
    );
  }

  openRejectSection(sec: ApartadoResultado): void {
    this.rejectingSection = sec;
    this.rejectReason = '';
    this.rejectError = '';
  }

  confirmRejectSection(): void {
    if (!this.reviewRow || !this.rejectingSection) return;
    if (!this.rejectReason.trim()) {
      this.rejectError = 'Ingresa el motivo del rechazo.';
      return;
    }
    const reason = this.rejectReason.trim();
    const target = this.rejectingSection;
    this.reviewSections = this.reviewSections.map((item) =>
      item.id === target.id
        ? { ...item, rrhhStatus: 'Rechazado', rrhhRejectionReason: reason }
        : item,
    );
    this.saveSections(this.reviewRow.applicationId, this.reviewSections);
    this.notifications.add(
      'salud@clinicapalmeras.com',
      'Resultado médico observado por RR. HH.',
      `${target.titulo} de ${this.reviewRow.name} fue rechazado: ${reason}`,
      { role: 'health', route: '/salud-ocupacional/agenda' },
    );
    this.rejectingSection = null;
    this.feedback.show(
      'rejection',
      'Resultado rechazado',
      `Se registró el motivo de rechazo para "${target.titulo}".`,
    );
  }

  private dateKey(value: Date): string {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }
}
