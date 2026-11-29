export interface CitaAgenda {
  id: number;
  applicationId: number;
  hora: string;
  sede: string;
  tipo: string;
  nombre: string;
  puesto: string;
  recomendaciones?: string;
  estadoAtencion: 'Pendiente' | 'Atendida' | 'Inasistencia';
  motivoInasistencia?: string;
}
