export type Status =
  | 'En revisión'
  | 'Preseleccionado'
  | 'Entrevista'
  | 'Solicitud médica'
  | 'Examen médico'
  | 'Evaluado'
  | 'Contratado'
  | 'Rechazado';

export interface CandidateDocument {
  name: string;
  url?: string;
  path?: string;
  sizeBytes?: number;
}

export type RequestedDocumentStatus =
  | 'Pendiente'
  | 'Adjunto'
  | 'Aceptado'
  | 'Rechazado';

export interface RequestedDocument {
  id: string;
  requirement: string;
  status: RequestedDocumentStatus;
  file?: CandidateDocument;
  files?: CandidateDocument[];
  rejectionReason?: string;
}

export type Candidate = {
  id: number;
  vacancyId?: number;
  name: string;
  role: string;
  date: string;
  status: Status;
  email: string;
  phone: string;
  dni: string;
  experience: string;
  studies?: string;
  salaryExpectation?: string;
  location: string;
  photoUrl?: string;

  availability?: string;
  workMode?: string;
  cv?: CandidateDocument;
  requestedDocuments?: RequestedDocument[];
  documentsSubmitted?: boolean;

  rejectionReason?: string;
  statusBeforeRejection?: Exclude<Status, 'Rechazado'>;
};
