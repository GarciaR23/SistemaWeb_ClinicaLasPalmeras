import { Component, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { ApplicantsService } from '../../services/servicio-postulantes';
import { HealthService } from '../../services/servicio-resultados-medicos';
import { InterviewsService } from '../../services/servicio-entrevistas';
import { LocalStore } from '../../../../core/services/almacenamiento-local';
import { ApartadoResultado } from '../../../salud-ocupacional/models/resultado-aptitud';
import { Candidate } from '../../models/postulante';
import { Appointment, InterviewEvaluation } from '../../models/entrevista';
import { Fitness } from '../../models/aptitud';
import { Badge } from '../../../../shared/components/badge/badge';
import { Icon } from '../../../../shared/components/icono/icono';
import { Modal } from '../../../../shared/components/modal/modal';
import { AvatarPostulante } from '../../../../shared/components/avatar-postulante/avatar-postulante';

export interface ResultSummaryRow {
  candidate: Candidate;
  fitness?: Fitness;
  evaluation?: InterviewEvaluation;
  interview?: Appointment;
  medicalSections: ApartadoResultado[];
}

@Component({
  selector: 'app-results-page',
  standalone: true,
  imports: [FormsModule, Badge, Icon, Modal, AvatarPostulante],
  templateUrl: './resultados.html',
  styleUrl: './resultados.scss',
})
export class ResultsPage implements OnInit {
  readonly service = inject(ApplicantsService);
  readonly health = inject(HealthService);
  readonly interviews = inject(InterviewsService);
  private readonly store = inject(LocalStore);

  query = '';
  status = 'Todos';
  roleFilter = 'Todos';
  conclusionFilter = 'Todas';
  locationFilter = 'Todas';
  filtrosAbiertos = false;
  error = '';
  loading = true;
  selectedSummary: ResultSummaryRow | null = null;
  page = 1;
  readonly pageSize = 5;

  get hasFilters(): boolean {
    return Boolean(
      this.status !== 'Todos' ||
        this.roleFilter !== 'Todos' ||
        this.conclusionFilter !== 'Todas' ||
        this.locationFilter !== 'Todas',
    );
  }

  get filtrosActivosCount(): number {
    let count = 0;
    if (this.roleFilter !== 'Todos') count++;
    if (this.conclusionFilter !== 'Todas') count++;
    if (this.status !== 'Todos') count++;
    if (this.locationFilter !== 'Todas') count++;
    return count;
  }

  get roles(): string[] {
    return Array.from(
      new Set(
        this.service
          .candidates()
          .filter((c) => ['Contratado', 'Rechazado', 'Evaluado'].includes(c.status))
          .map((c) => c.role)
          .filter(Boolean),
      ),
    );
  }

  get locations(): string[] {
    return Array.from(
      new Set(
        this.service
          .candidates()
          .filter((c) => ['Contratado', 'Rechazado', 'Evaluado'].includes(c.status))
          .map((c) => c.location)
          .filter(Boolean),
      ),
    );
  }

  fitnessFor(applicationId: number) {
    return this.health.fitness().find((f) => f.applicationId === applicationId);
  }

  private sectionsFor(applicationId: number): ApartadoResultado[] {
    const mapa = this.store.read<Record<string, ApartadoResultado[]>>(
      'medical-clinical-sections',
      {},
    );
    return mapa[String(applicationId)] ?? [];
  }

  formatReceptionDate(iso?: string): string {
    if (!iso) return 'Sin fecha';
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return iso.slice(0, 10);
    return parsed.toLocaleDateString('es-PE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  }

  get rows(): ResultSummaryRow[] {
    const query = this.query.trim().toLocaleLowerCase('es');

    return this.service
      .candidates()
      .filter((candidate) =>
        ['Contratado', 'Rechazado', 'Evaluado'].includes(candidate.status),
      )
      .map((candidate): ResultSummaryRow => ({
        candidate,
        fitness: this.fitnessFor(candidate.id),
        evaluation: this.interviews
          .evaluations()
          .find((e) => e.applicationId === candidate.id),
        interview: this.interviews
          .appointments()
          .find((a) => a.applicationId === candidate.id),
        medicalSections: this.sectionsFor(candidate.id),
      }))
      .filter(({ candidate, fitness }) => {
        const conclusion = fitness?.conclusion ?? 'Sin evaluación médica';
        const matchesStatus =
          this.status === 'Todos' || candidate.status === this.status;
        const matchesRole =
          this.roleFilter === 'Todos' || candidate.role === this.roleFilter;
        const matchesConclusion =
          this.conclusionFilter === 'Todas' || conclusion === this.conclusionFilter;
        const matchesLocation =
          this.locationFilter === 'Todas' || candidate.location === this.locationFilter;
        const matchesQuery =
          !query ||
          `${candidate.name} ${candidate.role} ${conclusion}`
            .toLocaleLowerCase('es')
            .includes(query);

        return (
          matchesStatus &&
          matchesRole &&
          matchesConclusion &&
          matchesLocation &&
          matchesQuery
        );
      });
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.rows.length / this.pageSize));
  }

  get currentPage(): number {
    return Math.min(this.page, this.totalPages);
  }

  get pagedRows(): ResultSummaryRow[] {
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

  openSummary(row: ResultSummaryRow): void {
    this.selectedSummary = row;
  }

  async ngOnInit(): Promise<void> {
    try {
      await Promise.all([
        this.service.load(),
        this.health.load(),
        this.interviews.load(),
      ]);
    } catch {
      this.error = 'No se pudieron cargar los resultados.';
    } finally {
      this.loading = false;
    }
  }

  clearFilters(): void {
    this.query = '';
    this.status = 'Todos';
    this.roleFilter = 'Todos';
    this.conclusionFilter = 'Todas';
    this.locationFilter = 'Todas';
    this.page = 1;
  }

  initials(name: string): string {
    return name
      .replace(/^(?:(?:dr|dra|lic|tec|ing|mg)\.?\s+)+/i, '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase();
  }

  download(): void {
    if (!this.rows.length) return;

    const cell = (value: string): string => {
      const safe = /^[\s]*[=+@-]/.test(value)
        ? `'${value}`
        : value;

      return `"${safe.replaceAll('"', '""')}"`;
    };

    const csv = [
      ['Postulante', 'Vacante', 'Fecha de recepción', 'Conclusión ocupacional', 'Estado'],
      ...this.rows.map(({ candidate, fitness }) => [
        candidate.name,
        candidate.role,
        this.formatReceptionDate(fitness?.registeredAt),
        fitness?.conclusion ?? '',
        candidate.status,
      ]),
    ]
      .map((row) => row.map(cell).join(','))
      .join('\r\n');

    const url = URL.createObjectURL(
      new Blob(['\ufeff' + csv], {
        type: 'text/csv;charset=utf-8',
      }),
    );

    const link = document.createElement('a');
    link.href = url;
    link.download = 'resultados-palmeras.csv';

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
