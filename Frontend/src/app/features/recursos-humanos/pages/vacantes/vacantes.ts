import { Component, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { VacanciesService } from '../../services/servicio-vacantes';
import { Icon } from '../../../../shared/components/icono/icono';
import { Modal } from '../../../../shared/components/modal/modal';
import { Vacancy } from '../../models/vacante';
import { imagenPredeterminadaVacante } from '../../../../core/utils/imagen-vacante';
import { Feedback } from '../../../../core/services/feedback';

@Component({
  selector: 'app-vacancies-page',
  styleUrl: './vacantes.scss',
  imports: [FormsModule, Icon, Modal],
  templateUrl: './vacantes.html',
})
export class VacanciesPage implements OnInit {
  service = inject(VacanciesService);
  private readonly feedback = inject(Feedback);

  query = '';
  areaFilter = 'Todas';
  modalityFilter = 'Todas';
  locationFilter = 'Todas';
  statusFilter = 'Todos';
  filtrosAbiertos = false;

  open = false;
  busy = false;
  imageLoading = false;
  imageFileName = '';
  error = '';
  notice = '';
  requirements = 'Título profesional o técnico\nExperiencia relacionada';


  draft = {
    title: '',
    area: 'Enfermería',
    location: 'San Isidro',
    modality: 'Presencial',
    openings: 1,
    description: '',
    imageUrl: '',
  };

  get areas(): string[] {
    const base = ['Enfermería', 'Medicina', 'Laboratorio', 'Administración', 'Psicología'];
    const dynamic = this.service.vacancies().map((v) => v.area).filter(Boolean);
    return Array.from(new Set([...base, ...dynamic]));
  }

  readonly establishedLocations = [
    'San Isidro',
    'Sede Miraflores',
    'Sede La Molina',
  ] as const;

  get locations(): string[] {
    const dynamic = this.service.vacancies().map((v) => v.location).filter(Boolean);
    return Array.from(new Set([...this.establishedLocations, ...dynamic]));
  }

  get hayFiltros(): boolean {
    return (
      this.areaFilter !== 'Todas' ||
      this.modalityFilter !== 'Todas' ||
      this.locationFilter !== 'Todas' ||
      this.statusFilter !== 'Todos'
    );
  }

  get filtrosActivosCount(): number {
    let count = 0;
    if (this.areaFilter !== 'Todas') count++;
    if (this.modalityFilter !== 'Todas') count++;
    if (this.locationFilter !== 'Todas') count++;
    if (this.statusFilter !== 'Todos') count++;
    return count;
  }

  limpiarFiltros(): void {
    this.areaFilter = 'Todas';
    this.modalityFilter = 'Todas';
    this.locationFilter = 'Todas';
    this.statusFilter = 'Todos';
  }

  get filtered() {
    const q = this.query.trim().toLowerCase();
    return this.service.vacancies().filter((v) => {
      const matchesQuery =
        !q || (v.title + ' ' + v.area + ' ' + v.location).toLowerCase().includes(q);
      const matchesArea = this.areaFilter === 'Todas' || v.area === this.areaFilter;
      const matchesModality =
        this.modalityFilter === 'Todas' || v.modality === this.modalityFilter;
      const matchesLocation =
        this.locationFilter === 'Todas' || v.location === this.locationFilter;
      const matchesStatus =
        this.statusFilter === 'Todos' || v.status === this.statusFilter;
      return (
        matchesQuery &&
        matchesArea &&
        matchesModality &&
        matchesLocation &&
        matchesStatus
      );
    });
  }

  get previewImage(): string {
    return (
      this.draft.imageUrl.trim() ||
      this.resolveRoleImage(this.draft.title, this.draft.area)
    );
  }

  vacancyImage(v: Vacancy): string {
    return (
      v.imageUrl ||
      this.resolveRoleImage(v.title, v.area)
    );
  }

  private resolveRoleImage(title: string, area: string): string {
    return imagenPredeterminadaVacante(title, area);
  }

  onTextOnlyKeydown(event: KeyboardEvent, currentValue: string): void {
    const allowed = ['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'Tab'];
    if (event.ctrlKey || event.metaKey || allowed.includes(event.key)) return;
    if (event.key === ' ') {
      if (!currentValue || currentValue.endsWith(' ')) {
        event.preventDefault();
      }
      return;
    }
    if (!/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]$/.test(event.key)) {
      event.preventDefault();
    }
  }

  onTextOnlyInput(event: Event, field: 'title' | 'location'): void {
    const input = event.target as HTMLInputElement;
    const clean = input.value
      .replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ\s]/g, '')
      .replace(/^\s+/, '')
      .replace(/\s{2,}/g, ' ');
    input.value = clean;
    this.draft[field] = clean;
  }

  onOpeningsKeydown(event: KeyboardEvent): void {
    const allowed = ['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'Tab'];
    if (event.ctrlKey || event.metaKey || allowed.includes(event.key)) return;
    if (!/^[0-9]$/.test(event.key)) {
      event.preventDefault();
    }
  }

  onOpeningsInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const digits = input.value.replace(/\D/g, '');
    if (!digits) {
      this.draft.openings = 1;
      input.value = '';
      return;
    }
    const clamped = Math.min(50, Math.max(1, Number(digits)));
    this.draft.openings = clamped;
    input.value = String(clamped);
  }

  onTrimStartInput(event: Event, field: 'description' | 'requirements'): void {
    const textarea = event.target as HTMLTextAreaElement;
    const clean = textarea.value.replace(/^\s+/, '');
    textarea.value = clean;
    if (field === 'description') {
      this.draft.description = clean;
    } else {
      this.requirements = clean;
    }
  }

  clearUploadedImage(): void {
    this.draft.imageUrl = '';
    this.imageFileName = '';
  }

  onImageFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    this.error = '';
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      this.error = 'Selecciona un archivo de imagen válido (JPG, PNG o WebP).';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      this.error = 'La imagen no debe superar los 5 MB.';
      return;
    }

    this.imageLoading = true;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        this.draft.imageUrl = reader.result;
        this.imageFileName = file.name;
      }
      this.imageLoading = false;
    };
    reader.onerror = () => {
      this.imageLoading = false;
      this.error = 'No se pudo cargar la imagen seleccionada.';
    };
    reader.readAsDataURL(file);
  }

  async ngOnInit() {
    try {
      await this.service.load();
    } catch {
      this.error = 'No se pudieron cargar las vacantes.';
    }
  }

  async create() {
    if (this.busy || this.imageLoading) return;
    this.busy = true;
    this.error = '';

    try {
      await this.service.create({
        ...this.draft,
        requirements: this.requirements
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      this.open = false;
      this.draft = { ...this.draft, title: '', description: '', imageUrl: '' };
      this.imageFileName = '';
      this.notice = 'Vacante publicada.';
      this.feedback.show(
        'success',
        'Vacante publicada',
        'La convocatoria ya está disponible para postulantes.',
      );
    } catch (e) {
      this.error = e instanceof Error ? e.message : 'No se pudo guardar';
      this.feedback.show('error', 'No se pudo publicar la vacante', this.error);
    } finally {
      this.busy = false;
    }
  }

  async status(v: Vacancy, status: Vacancy['status']) {
    this.error = '';
    this.busy = true;
    try {
      await this.service.status(v.id, status);
      this.feedback.show(
        'success',
        `Vacante ${status.toLowerCase()}`,
        `${v.title} ahora figura como ${status.toLowerCase()}.`,
      );
    } catch (e) {
      this.error = e instanceof Error ? e.message : 'No se pudo actualizar';
      this.feedback.show('error', 'No se pudo cambiar el estado', this.error);
    } finally {
      this.busy = false;
    }
  }
}
