import { Account, UserRole } from '../../../core/services/modelos-sesion';

/** Roles que solo puede asignar el administrador (los postulantes se registran solos). */
export const ROLES_PRIVILEGIADOS: UserRole[] = ['rrhh', 'health'];

export interface NuevoUsuario {
  name: string;
  role: UserRole;
  email?: string;
  phone?: string;
  dni?: string;
  photoUrl?: string;
}

export interface ResultadoCreacion {
  account: Account;
  /** Solo disponible en la demostración; el backend enviará la invitación por correo. */
  temporaryPassword?: string;
}
