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
  auditWarning?: string;
  account: Account;
  /** Contraseña inicial devuelta una sola vez por la Edge Function; no persistir en el cliente. */
  temporaryPassword?: string;
}
