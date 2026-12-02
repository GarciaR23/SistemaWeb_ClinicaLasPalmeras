import { Component, inject, OnInit } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

import { ApplicantsService } from '../../services/servicio-postulantes';
import { InterviewsService } from '../../services/servicio-entrevistas';
import { HealthService } from '../../services/servicio-resultados-medicos';
import { VacanciesService } from '../../services/servicio-vacantes';

import { ScheduleForm } from '../../components/programar-entrevista/programar-entrevista';
import { Badge } from '../../../../shared/components/badge/badge';
import { Modal } from '../../../../shared/components/modal/modal';
import { Icon } from '../../../../shared/components/icono/icono';
import { AvatarPostulante } from '../../../../shared/components/avatar-postulante/avatar-postulante';
import { Feedback } from '../../../../core/services/feedback';
import { LocalStore } from '../../../../core/services/almacenamiento-local';
import { Notifications } from '../../../../core/services/notificaciones';
import { ApartadoResultado } from '../../../salud-ocupacional/models/resultado-aptitud';
import { ClienteSupabase } from '../../../../core/supabase/cliente-supabase';
import { InformesMedicosRepository } from '../../../salud-ocupacional/repositories/informes-medicos.repository';
import {
  CandidateDocument,
  RequestedDocument,
  Status,
} from '../../models/postulante';

type DetailModal =
  | ''
  | 'preselect'
  | 'reject'
  | 'rejectDoc'
  | 'rejectMedicalDoc'
  | 'requestMedical'
  | 'hire'
  | 'evaluate'
  | 'schedule'
  | 'previewPdf';


@Component({
  selector: 'app-candidate-page',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    RouterLink,
    FormsModule,
    ScheduleForm,
    Badge,
    Modal,
    Icon,
    AvatarPostulante,
  ],
  templateUrl: './detalle-postulante.html',
  styleUrl: './detalle-postulante.scss',
})
export class CandidatePage implements OnInit {
  readonly service = inject(ApplicantsService);
  readonly interviews = inject(InterviewsService);
  readonly health = inject(HealthService);
  readonly vacancies = inject(VacanciesService);
  private readonly feedback = inject(Feedback);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly store = inject(LocalStore);
  private readonly sb = inject(ClienteSupabase);
  private readonly informes = inject(InformesMedicosRepository);
  private readonly notifications = inject(Notifications);

  private readonly route = inject(ActivatedRoute);
  readonly id = Number(this.route.snapshot.paramMap.get('id'));

  readonly stages = [
    'Registrado',
    'Preselección',
    'Entrevista',
    'Examen médico',
    'Revisión final',
  ];

  private readonly phases: Record<
    Exclude<Status, 'Rechazado'>,
    number
  > = {
      'En revisión': 1,
      Preseleccionado: 2,
      Entrevista: 3,
      'Solicitud médica': 3,
      'Examen médico': 4,
      Evaluado: 4,
      Contratado: 5,
    };

  modal: DetailModal = '';
  loading = true;
  busy = false;

  error = '';
  notice = '';
  reason = '';
  docReason = '';
  selectedDoc: RequestedDocument | null = null;
  selectedRequirements: Record<string, boolean> = {};
  viewedDocs: Record<string, boolean> = {};
  medicalSections: ApartadoResultado[] = [];
  viewedMedicalDocs: Record<string, boolean> = {};
  selectedMedicalSection: ApartadoResultado | null = null;
  medicalDocReason = '';
  result = 'APROBADO';
  score: number | null = 80;
  notes = '';
  previewPdfTitle = '';
  previewPdfRawUrl = '';
  previewPdfUrl: SafeResourceUrl | null = null;

  get candidate() {
    return this.service.candidates().find(
      (item) => item.id === this.id,
    );
  }

  get vacancy() {
    const c = this.candidate;
    if (!c) return undefined;
    return (
      this.vacancies.vacancies().find((v) => v.id === c.vacancyId) ??
      this.vacancies.vacancies().find((v) => v.title.toLowerCase() === c.role.toLowerCase())
    );
  }

  readonly standardAdditionalDocuments: readonly string[] = [
    'Título profesional o grado académico',
    'Constancia de colegiatura vigente',
    'Constancias o certificados de experiencia laboral',
    'Constancia o resolución de SERUMS',
    'Declaración de antecedentes penales y policiales',
  ];

  get vacancyRequirements(): string[] {
    return [...this.standardAdditionalDocuments];
  }

  requestedDocFor(req: string): RequestedDocument | undefined {
    return this.candidate?.requestedDocuments?.find((d) => d.requirement === req);
  }

  docFiles(doc: RequestedDocument): CandidateDocument[] {
    if (doc.files?.length) return doc.files;
    return doc.file ? [doc.file] : [];
  }

  get canContinueToInterview(): boolean {
    const docs = this.candidate?.requestedDocuments ?? [];
    if (!docs.length) return false;
    return docs.every((d) => d.status === 'Aceptado');
  }

  get interviewBlockReason(): string {
    const docs = this.candidate?.requestedDocuments ?? [];
    if (!docs.length) {
      return 'Solicita al menos un documento adicional antes de continuar a Entrevista';
    }
    if (docs.some((d) => d.status === 'Pendiente' || d.status === 'Rechazado')) {
      return 'Espera a que el postulante adjunte todos los documentos solicitados';
    }
    return 'Visualiza y acepta cada documento adjuntado antes de continuar a Entrevista';
  }

  get interview() {
    return this.interviews.appointments().find(
      (item) => item.applicationId === this.id,
    );
  }

  get evaluation() {
    return this.interviews.evaluations().find(
      (item) => item.applicationId === this.id,
    );
  }

  get fitness() {
    return this.health.fitness().find(
      (item) => item.applicationId === this.id,
    );
  }

  get initials(): string {
    const name = (this.candidate?.name ?? '')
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

  get reachedPhase(): number {
    const candidate = this.candidate;

    if (!candidate) return 0;

    const status =
      candidate.status === 'Rechazado'
        ? candidate.statusBeforeRejection
        : candidate.status;

    return status ? this.phases[status] : 0;
  }

  get rejectionPhaseUnknown(): boolean {
    return (
      this.candidate?.status === 'Rechazado' &&
      !this.candidate.statusBeforeRejection
    );
  }

  documentDescription(document: CandidateDocument): string {
    if (!document.sizeBytes) {
      return 'Documento adjunto';
    }

    const size = document.sizeBytes / (1024 * 1024);
    return `Documento adjunto · ${size.toFixed(1)} MB`;
  }

  async ngOnInit(): Promise<void> {
    try {
      await Promise.all([
        this.service.load(),
        this.interviews.load(),
        this.health.load(),
        this.vacancies.load(),
      ]);
      for (const req of this.vacancyRequirements) {
        const already = this.candidate?.requestedDocuments?.some((d) => d.requirement === req);
        this.selectedRequirements[req] = already ?? false;
      }
      if (this.evaluation) {
        this.result = this.evaluation.result;
        this.score = this.evaluation.score;
        this.notes = this.evaluation.notes ?? '';
      }
      await this.loadMedicalSections();
    } catch {
      this.error =
        'No se pudo cargar toda la información del perfil.';
    } finally {
      this.loading = false;
    }
  }

  openModal(modal: DetailModal): void {
    if (this.busy) return;

    this.error = '';
    this.notice = '';

    if (modal === 'reject') {
      this.reason = '';
    }

    if (modal === 'evaluate') {
      const evaluation = this.evaluation;

      this.result = evaluation?.result ?? 'APROBADO';
      this.score = evaluation?.score ?? 80;
      this.notes = evaluation?.notes ?? '';
    }

    this.modal = modal;
  }

  openCvPreview(document: CandidateDocument): void {
    if (!document.url || this.busy) return;
    this.error = '';
    this.previewPdfTitle = document.name || 'Currículum Vitae';
    this.previewPdfRawUrl = document.url;
    this.previewPdfUrl = this.sanitizer.bypassSecurityTrustResourceUrl(document.url);
    this.modal = 'previewPdf';
  }

  closeModal(): void {
    if (!this.busy) {
      this.modal = '';
      this.previewPdfTitle = '';
      this.previewPdfRawUrl = '';
      this.previewPdfUrl = null;
    }
  }

  async update(status: Status): Promise<void> {
    if (this.busy) return;

    this.error = '';

    // Validar motivo de rechazo
    if (status === 'Rechazado' && !this.reason.trim()) {
      this.error = 'Ingresa el motivo del rechazo.';
      return;
    }

    // Validaciones para contratación
    if (status === 'Contratado') {

      if (this.candidate?.status !== 'Evaluado') {
        this.error = 'La postulación debe estar evaluada.';
        return;
      }

      if (!this.canFinalReview) {
        this.error = 'Debes aceptar los cuatro apartados médicos.';
        return;
      }

      if (!this.medicalSections.every(s => s.archivo?.url)) {
        this.error = 'Todos los apartados deben tener un PDF.';
        return;
      }

      if (!this.evaluation) {
        this.error = 'No existe una evaluación de entrevista.';
        return;
      }

      if (
        !this.fitness ||
        !['Apto', 'Apto con restricciones'].includes(
          this.fitness.conclusion
        )
      ) {
        this.error = 'Se requiere una aptitud médica favorable.';
        return;
      }
    }

    this.busy = true;

    try {

      if (status === 'Contratado') {

        await this.sb.rpc('fn_guardar_revision', {
          p_id: this.id,
          p_datos: {
            interviewResult: this.evaluation?.result,
            interviewNotes: this.evaluation?.notes ?? '',
            medicalConclusion: this.fitness?.conclusion,
          },
        });

        console.log('Revisión final guardada correctamente');
      }

      await this.service.status(
        this.id,
        status,
        status === 'Rechazado'
          ? this.reason.trim()
          : undefined,
      );

      this.modal = '';
      this.notice = 'Estado actualizado correctamente.';

      this.feedback.show(
        status === 'Rechazado' ? 'rejection' : 'success',

        status === 'Contratado'
          ? 'Contratación confirmada'
          : status === 'Rechazado'
            ? 'Postulación rechazada'
            : 'Etapa actualizada',

        status === 'Contratado'
          ? `${this.candidate?.name ?? 'El postulante'} fue contratado correctamente.`
          : status === 'Rechazado'
            ? `${this.candidate?.name ?? 'El postulante'} ya no continúa en esta convocatoria.`
            : `${this.candidate?.name ?? 'El postulante'} ahora está en ${status.toLowerCase()}.`,
      );

    } catch (error) {

      this.error =
        error instanceof Error
          ? error.message
          : 'No se pudo actualizar.';

      this.feedback.show(
        'error',
        'No se pudo actualizar el proceso',
        this.error,
      );

    } finally {
      this.busy = false;
    }
  }

  setEvaluationResult(next: string): void {
    if (this.busy) return;
    this.result = next;
  }

  onScoreChange(value: number | null): void {
    this.score = value;
    if (value === null || !Number.isFinite(value)) return;
    if (value < 50) {
      this.result = 'DESAPROBADO';
    } else if (value < 70) {
      this.result = 'EN_OBSERVACION';
    } else {
      this.result = 'APROBADO';
    }
  }

  get canRequestMedical(): boolean {
    return Boolean(
      this.evaluation &&
      this.evaluation.score >= 50 &&
      this.evaluation.result !== 'DESAPROBADO',
    );
  }

  get mustRejectByScore(): boolean {
    return Boolean(
      this.evaluation &&
      (this.evaluation.score < 50 || this.evaluation.result === 'DESAPROBADO'),
    );
  }

  async evaluate(): Promise<void> {
    if (this.busy) return;

    this.error = '';

    if (
      this.score === null ||
      !Number.isFinite(this.score) ||
      this.score < 0 ||
      this.score > 100
    ) {
      this.error = 'Ingresa un puntaje entre 0 y 100.';
      return;
    }

    this.busy = true;

    try {
      await this.interviews.evaluate(
        this.id,
        this.result,
        this.score,
        this.notes.trim(),
      );

      this.modal = '';
      this.notice = 'Evaluación laboral guardada.';
      this.feedback.show('success', 'Evaluación guardada', `La evaluación laboral de ${this.candidate?.name ?? 'la persona'} se guardó correctamente.`);
    } catch (error) {
      this.error =
        error instanceof Error
          ? error.message
          : 'No se pudo guardar.';
      this.feedback.show('error', 'No se pudo guardar la evaluación', this.error);
    } finally {
      this.busy = false;
    }
  }

  entrevistaProgramada(): void {
    this.modal = '';
    this.feedback.show('success', 'Entrevista programada', `La cita de ${this.candidate?.name ?? 'el postulante'} se agregó a la agenda.`);
  }

  async requestSelectedDocuments(): Promise<void> {
    if (this.busy) return;
    const reqs = Object.entries(this.selectedRequirements)
      .filter(([, checked]) => checked)
      .map(([req]) => req);

    if (!reqs.length) {
      this.error = 'Selecciona al menos un requisito de la vacante para solicitar.';
      return;
    }

    this.busy = true;
    this.error = '';
    try {
      await this.service.requestDocuments(this.id, reqs);
      this.feedback.show('success', 'Documentos solicitados', 'Se notificó al postulante los documentos requeridos.');
    } catch (e) {
      this.error = e instanceof Error ? e.message : 'No se pudieron solicitar los documentos.';
    } finally {
      this.busy = false;
    }
  }

  openDocument(doc: RequestedDocument, selectedFile?: CandidateDocument): void {
    const file = selectedFile ?? this.docFiles(doc)[0];
    if (!file?.url || this.busy) return;
    this.viewedDocs[doc.id] = true;
    this.error = '';
    this.previewPdfTitle = `${doc.requirement} · ${file.name}`;
    this.previewPdfRawUrl = file.url;
    this.previewPdfUrl = this.sanitizer.bypassSecurityTrustResourceUrl(file.url);
    this.modal = 'previewPdf';
  }

  async acceptDocument(doc: RequestedDocument): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      await this.service.reviewRequestedDocument(this.id, doc.id, 'Aceptado');
      this.feedback.show('success', 'Documento aceptado', `"${doc.requirement}" fue validado.`);
    } catch (e) {
      this.error = e instanceof Error ? e.message : 'No se pudo validar el documento.';
    } finally {
      this.busy = false;
    }
  }

  openRejectDocument(doc: RequestedDocument): void {
    this.selectedDoc = doc;
    this.docReason = '';
    this.error = '';
    this.modal = 'rejectDoc';
  }

  private async loadMedicalSections(): Promise<void> {
    this.medicalSections = [
      {
        id: 'apartado-1',
        titulo: 'Evaluación médica ocupacional',
        comentario: '',
      },
      {
        id: 'apartado-2',
        titulo: 'Análisis de laboratorio',
        comentario: '',
      },
      {
        id: 'apartado-3',
        titulo: 'Evaluación de agudeza visual',
        comentario: '',
      },
      {
        id: 'apartado-4',
        titulo: 'Evaluación cardiovascular',
        comentario: '',
      },
    ];

    this.viewedMedicalDocs = {};

    if (
      !this.candidate ||
      !['Evaluado', 'Contratado'].includes(this.candidate.status)
    ) {
      return;
    }

    try {
      const cita = this.health.appointments()
        .filter(
          (item) =>
            item.applicationId === this.id &&
            item.attendanceStatus === 'Atendida',
        )
        .sort((a, b) =>
          `${b.date}T${b.time}`.localeCompare(
            `${a.date}T${a.time}`,
          ),
        )[0];

      if (!cita) {
        return;
      }

      const apartados = await this.informes.leer(cita.id);

      if (!apartados?.length) {
        return;
      }

      const documentos = await Promise.all(
        this.medicalSections.map(async (base) => {
          const apartado = apartados.find(
            (item) => item.id === base.id,
          );

          if (!apartado?.archivo?.path) {
            return base;
          }

          const ruta = apartado.archivo.path;

          if (
            !ruta.startsWith(
              `examenes/${cita.id}/${base.id}-`,
            ) ||
            !/^examenes\/\d+\/apartado-[1-4]-[a-f0-9-]+\.pdf$/.test(ruta)
          ) {
            throw new Error('Ruta de informe inválida.');
          }

          const { data, error } = await this.sb.db.storage
            .from('informes-medicos')
            .createSignedUrl(ruta, 600);

          if (error || !data) {
            throw new Error(
              error?.message || 'No se pudo obtener el PDF.',
            );
          }

          const documento: ApartadoResultado = {
            ...base,
            rrhhStatus: 'Pendiente',
            archivo: {
              name: apartado.archivo.name,
              path: ruta,
              sizeBytes: apartado.archivo.sizeBytes,
              url: data.signedUrl,
            },
          };

          return documento;
        }),
      );

      this.medicalSections = documentos;

    } catch (error) {
      this.error =
        error instanceof Error
          ? error.message
          : 'No se pudieron cargar los informes médicos.';
    }
  }

  private saveMedicalSections(): void {
    // Pendiente de persistencia de validaciones en Supabase.
    // No almacenar informes médicos ni URL firmadas
    // en el almacenamiento local del navegador.
  }

  get canFinalReview(): boolean {
    return (
      this.medicalSections.length === 4 &&
      this.medicalSections.every((s) => s.rrhhStatus === 'Aceptado')
    );
  }

  openMedicalSectionPdf(sec: ApartadoResultado): void {
    if (!sec.archivo?.url || this.busy) return;
    this.viewedMedicalDocs[sec.id] = true;
    this.error = '';
    this.previewPdfTitle = `${sec.titulo} · ${sec.archivo.name}`;
    this.previewPdfRawUrl = sec.archivo.url;
    this.previewPdfUrl = this.sanitizer.bypassSecurityTrustResourceUrl(sec.archivo.url);
    this.modal = 'previewPdf';
  }

  acceptMedicalSection(sec: ApartadoResultado): void {
    if (this.busy) return;
    this.medicalSections = this.medicalSections.map((item) =>
      item.id === sec.id
        ? { ...item, rrhhStatus: 'Aceptado', rrhhRejectionReason: undefined }
        : item,
    );
    this.saveMedicalSections();
    this.feedback.show(
      'success',
      'Resultado médico aceptado',
      `"${sec.titulo}" fue validado correctamente.`,
    );
  }

  openRejectMedicalSection(sec: ApartadoResultado): void {
    this.selectedMedicalSection = sec;
    this.medicalDocReason = '';
    this.error = '';
    this.modal = 'rejectMedicalDoc';
  }

  confirmRejectMedicalSection(): void {
    if (this.busy || !this.selectedMedicalSection) return;
    if (!this.medicalDocReason.trim()) {
      this.error = 'Ingresa el motivo del rechazo del resultado médico.';
      return;
    }

    const reason = this.medicalDocReason.trim();
    const target = this.selectedMedicalSection;
    this.medicalSections = this.medicalSections.map((item) =>
      item.id === target.id
        ? { ...item, rrhhStatus: 'Rechazado', rrhhRejectionReason: reason }
        : item,
    );
    this.saveMedicalSections();

    this.notifications.add(
      'salud@clinicapalmeras.com',
      'Resultado médico observado por RR. HH.',
      `${target.titulo} de ${this.candidate?.name ?? 'el postulante'} fue rechazado: ${reason}`,
      { role: 'health', route: '/salud-ocupacional/agenda' },
    );

    this.modal = '';
    this.selectedMedicalSection = null;
    this.feedback.show(
      'rejection',
      'Resultado rechazado',
      `Se registró el motivo de rechazo para "${target.titulo}".`,
    );
  }

  async confirmRejectDocument(): Promise<void> {
    if (this.busy || !this.selectedDoc) return;
    if (!this.docReason.trim()) {
      this.error = 'Ingresa el motivo del rechazo del documento.';
      return;
    }
    this.busy = true;
    try {
      await this.service.reviewRequestedDocument(
        this.id,
        this.selectedDoc.id,
        'Rechazado',
        this.docReason.trim(),
      );
      this.modal = '';
      this.selectedDoc = null;
      this.feedback.show('rejection', 'Documento rechazado', 'Se notificó al postulante para que adjunte un nuevo archivo.');
    } catch (e) {
      this.error = e instanceof Error ? e.message : 'No se pudo rechazar el documento.';
    } finally {
      this.busy = false;
    }
  }
}
