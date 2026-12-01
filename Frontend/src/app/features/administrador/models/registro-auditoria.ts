export interface RegistroAuditoria {
  id: number;

  // Información principal del evento
  responsable: string;
  accion: string;
  accionOriginal?: string;
  modulo: string;

  // Información temporal
  marca: number | null;
  fechaTexto: string;

  // Información del usuario afectado
  afectado?: string | null;
  afectadoId?: number | null;

  // Clasificación del evento
  origen?: string | null;
}