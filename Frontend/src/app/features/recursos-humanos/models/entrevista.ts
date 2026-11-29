export type InterviewModality = 'Presencial' | 'Virtual';

export interface Appointment {
  id: number;
  applicationId: number;
  date: string;
  time: string;
  place?: string;
  modality?: InterviewModality;
  meetingLink?: string;
  site?: string;
  type?: string;
  recommendations?: string;
  attendanceStatus?: 'Pendiente' | 'Atendida' | 'Inasistencia';
  noShowReason?: string;
  rescheduled?: boolean;
}

export interface InterviewEvaluation {
  id: number;
  applicationId: number;
  result: string;
  score: number;
  notes: string;
}
