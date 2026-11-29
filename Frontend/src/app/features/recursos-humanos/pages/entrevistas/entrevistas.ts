import {
  Component,
  OnDestroy,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { Session } from '../../../../core/services/sesion';
import { Notifications } from '../../../../core/services/notificaciones';
import { ApplicantsService } from '../../services/servicio-postulantes';
import { InterviewsService } from '../../services/servicio-entrevistas';
import { ScheduleForm } from '../../components/programar-entrevista/programar-entrevista';
import { Icon } from '../../../../shared/components/icono/icono';
import { AvatarPostulante } from '../../../../shared/components/avatar-postulante/avatar-postulante';
import { Feedback } from '../../../../core/services/feedback';

type AgendaFilter = 'all' | 'today' | 'tomorrow';

interface CalendarDay {
  key: string;
  day: number;
  currentMonth: boolean;
}

interface ReminderAppointment {
  id: number;
  applicationId: number;
  date: string;
  time: string;
  place?: string;
}

@Component({
  selector: 'app-interviews-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    ScheduleForm,
    Icon,
    AvatarPostulante,
  ],
  templateUrl: './entrevistas.html',
  styleUrl: './entrevistas.scss',
})
export class InterviewsPage implements OnInit, OnDestroy {
  readonly service = inject(InterviewsService);
  readonly applicants = inject(ApplicantsService);
  readonly session = inject(Session);

  private readonly notifications = inject(Notifications);
  private readonly feedback = inject(Feedback);

  readonly weekdays = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

  readonly reminderMessage = signal('');

  private reminderTimer?: ReturnType<typeof setTimeout>;

  private readonly reminded = new Set<string>();

  private readonly initialDate = new Date();

  displayedMonth = new Date(
    this.initialDate.getFullYear(),
    this.initialDate.getMonth(),
    1,
  );

  query = '';
  date = '';
  filter: AgendaFilter = 'all';
  statusFilter = 'Todos';
  modalityFilter = 'Todas';
  filtrosAbiertos = false;
  page = 1;
  readonly pageSize = 5;

  get hayFiltros(): boolean {
    return Boolean(
      this.date ||
        this.filter !== 'all' ||
        this.statusFilter !== 'Todos' ||
        this.modalityFilter !== 'Todas',
    );
  }

  get filtrosActivosCount(): number {
    let count = 0;
    if (this.date || this.filter !== 'all') count++;
    if (this.statusFilter !== 'Todos') count++;
    if (this.modalityFilter !== 'Todas') count++;
    return count;
  }

  selected = 0;
  loading = true;

  error = '';
  notice = '';

  get isRrhh(): boolean {
    return this.session.role() === 'rrhh';
  }

  get monthLabel(): string {
    return this.displayedMonth.toLocaleDateString('es-PE', {
      month: 'long',
      year: 'numeric',
    });
  }

  get agendaLabel(): string {
    if (!this.date) {
      return 'Todas las entrevistas registradas';
    }

    return this.parseDate(this.date).toLocaleDateString('es-PE', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }

  get visibleAppointments() {
    const email = this.session.user()?.email;

    return this.service.appointments().filter((appointment) => {
      const candidate = this.candidate(appointment.applicationId);
      if (candidate?.status !== 'Entrevista') {
        return false;
      }

      if (this.session.role() !== 'applicant') {
        return true;
      }

      return candidate.email === email;
    });
  }

  get appointmentDates(): Set<string> {
    return new Set(
      this.visibleAppointments.map((appointment) => appointment.date),
    );
  }

  get calendarDays(): CalendarDay[] {
    const year = this.displayedMonth.getFullYear();
    const month = this.displayedMonth.getMonth();

    const firstDay = new Date(year, month, 1);

    // La semana comienza el lunes.
    const offset = (firstDay.getDay() + 6) % 7;

    const daysInMonth = new Date(
      year,
      month + 1,
      0,
    ).getDate();

    const cellCount =
      Math.ceil((offset + daysInMonth) / 7) * 7;

    return Array.from({ length: cellCount }, (_, index) => {
      const value = new Date(
        year,
        month,
        index - offset + 1,
      );

      return {
        key: this.dateKey(value),
        day: value.getDate(),
        currentMonth: value.getMonth() === month,
      };
    });
  }

  interviewStatus(
    appointment: {
      applicationId: number;
      date: string;
      time: string;
      rescheduled?: boolean;
    },
  ): 'Programada' | 'Reprogramada' | 'Realizada' | 'Pendiente de resultado' {
    const candidate = this.candidate(appointment.applicationId);
    const hasEvaluation = this.service
      .evaluations()
      .some((e) => e.applicationId === appointment.applicationId);

    if (
      hasEvaluation ||
      ['Solicitud médica', 'Examen médico', 'Evaluado', 'Contratado'].includes(
        candidate?.status ?? '',
      )
    ) {
      return 'Realizada';
    }
    if (appointment.rescheduled) {
      return 'Reprogramada';
    }
    const scheduledAt = new Date(`${appointment.date}T${appointment.time}:00`).getTime();
    if (Number.isFinite(scheduledAt) && scheduledAt < Date.now()) {
      return 'Pendiente de resultado';
    }
    return 'Programada';
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.rows.length / this.pageSize));
  }

  get currentPage(): number {
    return Math.min(this.page, this.totalPages);
  }

  get pagedRows() {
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

  get rows() {
    const query = this.query
      .trim()
      .toLocaleLowerCase('es');

    return this.visibleAppointments
      .filter((appointment) => {
        const candidate = this.candidate(
          appointment.applicationId,
        );

        const searchable = [
          candidate?.name,
          candidate?.role,
          appointment.place,
          appointment.modality,
          appointment.meetingLink,
        ]
          .filter(Boolean)
          .join(' ')
          .toLocaleLowerCase('es');

        const matchesStatus =
          this.statusFilter === 'Todos' ||
          this.interviewStatus(appointment) === this.statusFilter;

        const matchesModality =
          this.modalityFilter === 'Todas' ||
          (appointment.modality || 'Presencial') === this.modalityFilter;

        return (
          (!this.date || appointment.date === this.date) &&
          matchesStatus &&
          matchesModality &&
          (!query || searchable.includes(query))
        );
      })
      .sort((first, second) =>
        `${first.date}T${first.time}`.localeCompare(
          `${second.date}T${second.time}`,
        ),
      );
  }

  async ngOnInit(): Promise<void> {
    try {
      await Promise.all([
        this.applicants.load(),
        this.service.load(),
      ]);
    } catch {
      this.error =
        'No se pudo cargar toda la agenda de entrevistas.';
    } finally {
      this.loading = false;
    }
  }

  ngOnDestroy(): void {
    this.clearReminderTimer();
  }

  candidate(id: number) {
    return this.applicants
      .candidates()
      .find((candidate) => candidate.id === id);
  }

  name(id: number): string {
    return this.candidate(id)?.name ?? 'Postulante';
  }

  role(id: number): string {
    return this.candidate(id)?.role ?? 'Puesto sin registrar';
  }

  initials(id: number): string {
    const name = this.name(id)
      .replace(
        /^(?:(?:dr|dra|lic|tec|ing|mg|sr|sra)\.?\s+)+/i,
        '',
      )
      .trim();

    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase();
  }

  formatDate(value: string): string {
    return this.parseDate(value).toLocaleDateString('es-PE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  }

  isToday(value: string): boolean {
    return value === this.dateKey(new Date());
  }

  changeMonth(offset: number): void {
    this.displayedMonth = new Date(
      this.displayedMonth.getFullYear(),
      this.displayedMonth.getMonth() + offset,
      1,
    );
  }

  selectDay(day: CalendarDay): void {
    this.date = day.key;

    const today = new Date();
    const tomorrow = new Date();

    tomorrow.setDate(tomorrow.getDate() + 1);

    if (day.key === this.dateKey(today)) {
      this.filter = 'today';
    } else if (day.key === this.dateKey(tomorrow)) {
      this.filter = 'tomorrow';
    } else {
      this.filter = 'all';
    }

    const selectedDate = this.parseDate(day.key);

    this.displayedMonth = new Date(
      selectedDate.getFullYear(),
      selectedDate.getMonth(),
      1,
    );
  }

  changeFilter(filter: AgendaFilter): void {
    this.filter = filter;

    if (filter === 'all') {
      this.date = '';
      return;
    }

    const target = new Date();

    if (filter === 'tomorrow') {
      target.setDate(target.getDate() + 1);
    }

    this.date = this.dateKey(target);

    this.displayedMonth = new Date(
      target.getFullYear(),
      target.getMonth(),
      1,
    );
  }

  clearFilters(): void {
    this.query = '';
    this.date = '';
    this.filter = 'all';
    this.statusFilter = 'Todos';
    this.modalityFilter = 'Todas';
    this.page = 1;
  }

  openSchedule(applicationId: number): void {
    if (!this.isRrhh) return;

    this.error = '';
    this.notice = '';
    this.selected = applicationId;
  }

  async onRescheduled(): Promise<void> {
    this.selected = 0;
    this.error = '';

    try {
      await Promise.all([
        this.service.load(),
        this.applicants.load(),
      ]);

      this.notice =
        'Entrevista actualizada correctamente.';
      this.feedback.show('success', 'Entrevista actualizada', 'La agenda y el proceso del postulante ya reflejan los cambios.');
    } catch {
      this.error =
        'La entrevista se guardó, pero no se pudo actualizar la agenda.';
      this.feedback.show('error', 'No se pudo actualizar la agenda', this.error);
    }
  }

  reminderKey(
    appointment: Pick<
      ReminderAppointment,
      'id' | 'date' | 'time' | 'place'
    >,
  ): string {
    return [
      appointment.id,
      appointment.date,
      appointment.time,
      appointment.place ?? '',
    ].join('|');
  }

  wasReminded(
    appointment: Pick<
      ReminderAppointment,
      'id' | 'date' | 'time' | 'place'
    >,
  ): boolean {
    return this.reminded.has(
      this.reminderKey(appointment),
    );
  }

remind(appointment: ReminderAppointment): void {
  if (!this.isRrhh || this.wasReminded(appointment)) {
    return;
  }

  this.error = '';
  this.notice = '';

  const candidate = this.candidate(
    appointment.applicationId,
  );

  if (!candidate?.email) {
    this.error =
      'El postulante no tiene un correo registrado.';
    return;
  }

  try {
    const place = appointment.place
      ? ` Lugar o enlace: ${appointment.place}.`
      : '';

    this.notifications.add(
      candidate.email,
      'Recordatorio de entrevista',
      `Tu entrevista está programada para el ${
        this.formatDate(appointment.date)
      } a las ${appointment.time}.${place}`,
    );

    this.reminded.add(
      this.reminderKey(appointment),
    );

    this.playBellSound();
    this.feedback.show(
      'success',
      'Recordatorio enviado',
      `Se notificó a ${candidate.name} sobre su entrevista del ${this.formatDate(appointment.date)} a las ${appointment.time}.`,
    );
  } catch {
    this.error =
      'No se pudo registrar el recordatorio.';
  }
}

  private playBellSound(): void {
    try {
      const ctx = new AudioContext();
      const notes = [880, 1174.66];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const start = ctx.currentTime + idx * 0.14;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.36, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.35);
        osc.connect(gain).connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.36);
      });
      window.setTimeout(() => void ctx.close(), 900);
    } catch {
      // Omitido si el navegador bloquea AudioContext.
    }
  }

  private showReminder(message: string): void {
    this.clearReminderTimer();

    this.reminderMessage.set(message);

    this.reminderTimer = setTimeout(() => {
      this.reminderMessage.set('');
      this.reminderTimer = undefined;
    }, 4000);
  }

  private clearReminderTimer(): void {
    if (this.reminderTimer !== undefined) {
      clearTimeout(this.reminderTimer);
      this.reminderTimer = undefined;
    }
  }

  private dateKey(value: Date): string {
    const year = value.getFullYear();

    const month = String(
      value.getMonth() + 1,
    ).padStart(2, '0');

    const day = String(
      value.getDate(),
    ).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  private parseDate(value: string): Date {
    const [year, month, day] = value
      .split('-')
      .map(Number);

    return new Date(year, month - 1, day);
  }
}
