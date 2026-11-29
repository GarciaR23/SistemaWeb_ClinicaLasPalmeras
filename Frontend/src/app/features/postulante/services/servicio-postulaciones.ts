import { Injectable, computed, inject } from '@angular/core';
import { Session } from '../../../core/services/sesion';
import { ApplicantsService } from '../../recursos-humanos/services/servicio-postulantes';
import { Candidate, CandidateDocument, Status } from '../../recursos-humanos/models/postulante';
import { Vacante } from '../models/vacante';
import { PerfilPostulante } from './servicio-perfil';

const ETAPAS_POR_ESTADO: Record<Status, number> = {
  'En revisión': 0,
  Preseleccionado: 1,
  Entrevista: 2,
  'Solicitud médica': 3,
  'Examen médico': 3,
  Evaluado: 4,
  Contratado: 4,
  Rechazado: 0,
};

@Injectable({ providedIn: 'root' })
export class ServicioPostulaciones {
  private readonly applicants = inject(ApplicantsService);
  private readonly session = inject(Session);

  readonly misPostulaciones = computed<Candidate[]>(() => {
    const email = this.session.user()?.email?.toLowerCase();
    if (!email) return [];
    return this.applicants
      .candidates()
      .filter((c) => c.email.toLowerCase() === email);
  });

  /** Compatibilidad con ServicioInicio. */
  readonly lista = computed(() =>
    this.misPostulaciones().map((c) => ({
      id: c.id,
      vacanteId: c.vacancyId ?? 0,
      puesto: c.role,
      area: '',
      fechaEnvio: c.date,
      etapaActual: ETAPAS_POR_ESTADO[c.status] ?? 0,
      estado: c.status,
    })),
  );

  yaPostulo(vacanteId: number): boolean {
    return this.misPostulaciones().some(
      (c) =>
        (c.vacancyId === vacanteId || c.vacancyId === undefined) &&
        c.status !== 'Rechazado' &&
        (c.vacancyId === vacanteId),
    );
  }

  async postularConPerfil(vacante: Vacante, perfil: PerfilPostulante): Promise<number> {
    if (this.yaPostulo(vacante.id)) {
      throw new Error('Ya tienes una postulación activa para esta vacante.');
    }

    return this.applicants.create({
      vacancyId: vacante.id,
      name: perfil.nombre.trim(),
      role: vacante.titulo,
      email: perfil.correo.trim().toLowerCase(),
      phone: perfil.telefono.trim(),
      dni: perfil.dni.trim(),
      experience: perfil.experiencia.trim() || 'Sin especificar',
      studies: perfil.estudios?.trim() || 'Sin especificar',
      salaryExpectation: perfil.pretensionSalarial?.trim()
        ? `S/ ${perfil.pretensionSalarial.trim()}`
        : 'Sin especificar',
      availability: perfil.disponibilidad?.trim() || 'Sin especificar',
      location: perfil.ubicacion.trim() || 'Lima',
      cv: perfil.cv,
    });
  }

  async adjuntarDocumentoSolicitado(
    candidateId: number,
    docId: string,
    file: CandidateDocument,
  ): Promise<void> {
    await this.applicants.attachRequestedDocument(candidateId, docId, file);
  }

  async eliminarArchivoDocumentoSolicitado(
    candidateId: number,
    docId: string,
    fileIndex: number,
  ): Promise<void> {
    await this.applicants.removeRequestedDocumentFile(candidateId, docId, fileIndex);
  }

  async enviarDocumentosSolicitados(candidateId: number): Promise<void> {
    await this.applicants.submitRequestedDocuments(candidateId);
  }
}
