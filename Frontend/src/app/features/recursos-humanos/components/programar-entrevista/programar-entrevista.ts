import { Component, inject, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Modal } from '../../../../shared/components/modal/modal';
import { AvatarPostulante } from '../../../../shared/components/avatar-postulante/avatar-postulante';
import { InterviewsService } from '../../services/servicio-entrevistas';
import { ApplicantsService } from '../../services/servicio-postulantes';
import { InterviewModality } from '../../models/entrevista';

@Component({
  selector: 'app-schedule-form',
  styleUrl: './programar-entrevista.scss',
  imports: [FormsModule, Modal, AvatarPostulante],
  template: `<app-modal title="Programar entrevista" (close)="close.emit()">
    <form #form="ngForm" class="page-stack" (ngSubmit)="form.valid && save()">
      <div class="candidate-banner">
        <app-avatar-postulante
          [id]="id()"
          [nombre]="name()"
          [puesto]="candidate?.role || ''"
          [experiencia]="candidate?.experience || ''"
          [ubicacion]="candidate?.location || ''"
          size="medium"
        />
        <div class="candidate-banner__info">
          <strong>{{ name() }}</strong>
          <span>{{ candidate?.role || 'Postulante en proceso' }}</span>
          @if (candidate?.email || candidate?.phone) {
            <small>
              {{ candidate?.email }}
              @if (candidate?.email && candidate?.phone) { · }
              {{ candidate?.phone }}
            </small>
          }
        </div>
      </div>
      <div class="form-grid">
        <label class="field">
          Fecha
          <input name="date" type="date" [min]="minDate" required [(ngModel)]="date" />
        </label>
        <label class="field">
          Hora
          <input name="time" type="time" required [(ngModel)]="time" />
        </label>
        <label class="field">
          Modalidad
          <select name="modality" required [(ngModel)]="modality">
            <option value="Presencial">Presencial</option>
            <option value="Virtual">Virtual</option>
          </select>
        </label>
        @if (modality === 'Presencial') {
          <label class="field">
            Lugar o sala
            <input name="place" required [(ngModel)]="place" placeholder="Ej. San Isidro · Sala 2" />
          </label>
        } @else {
          <label class="field">
            Enlace de la reunión
            <input
              name="meetingLink"
              type="url"
              required
              [(ngModel)]="meetingLink"
              placeholder="https://meet.google.com/..."
            />
          </label>
        }
      </div>
      @if (error) {
        <p class="form-error" role="alert">{{ error }}</p>
      }
      <div class="modal-actions">
        <button type="button" class="btn btn-secondary" (click)="close.emit()">Cancelar</button>
        <button class="btn btn-primary" [disabled]="busy || form.invalid">
          {{ busy ? 'Guardando…' : 'Confirmar programación' }}
        </button>
      </div>
    </form>
  </app-modal>`,
})
export class ScheduleForm {
  id = input.required<number>();
  name = input('');
  close = output();
  saved = output();
  interviews = inject(InterviewsService);
  applicants = inject(ApplicantsService);

  get candidate() {
    return this.applicants.candidates().find((c) => c.id === this.id());
  }

  date = '';
  time = '09:00';
  modality: InterviewModality = 'Presencial';
  place = 'San Isidro';
  meetingLink = '';
  error = '';
  busy = false;
  minDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

  async save() {
    if (this.busy) return;
    this.error = '';
    if (this.date < this.minDate) {
      this.error = 'Selecciona una fecha actual o futura.';
      return;
    }
    this.busy = true;
    try {
      await this.interviews.schedule(
        this.id(),
        this.date,
        this.time,
        this.place,
        this.modality,
        this.meetingLink,
      );
      this.saved.emit();
    } catch (e) {
      this.error = e instanceof Error ? e.message : 'No se pudo programar';
    } finally {
      this.busy = false;
    }
  }
}
