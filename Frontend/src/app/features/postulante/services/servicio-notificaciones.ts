import { Injectable, computed, inject } from '@angular/core';
import { Notifications } from '../../../core/services/notificaciones';
import { Session } from '../../../core/services/sesion';
import { Notificacion } from '../models/notificacion';

@Injectable({ providedIn: 'root' })
export class ServicioNotificaciones {
  private readonly core = inject(Notifications);
  private readonly session = inject(Session);

  readonly lista = computed<Notificacion[]>(() =>
    this.core.forCurrentUser().map((n) => ({
      id: n.id,
      titulo: n.title || 'Actualización',
      mensaje: n.message || n.mensaje || '',
      fecha: n.fecha || new Date().toISOString().slice(0, 10),
      leida: Boolean(n.leida),
    })),
  );

  readonly noLeidas = this.core.unreadCount;
  readonly hayNoLeidas = this.core.hasUnread;

  marcarLeida(id: number): void {
    this.core.markRead(id);
  }

  marcarTodas(): void {
    this.core.markAllRead();
  }

  eliminar(id: number): void {
    this.core.remove(id);
  }

  limpiarTodas(): void {
    this.core.clearForCurrentUser();
  }

  agregar(titulo: string, mensaje: string): void {
    const email = this.session.user()?.email || 'postulante@clinicapalmeras.com';
    this.core.add(email, titulo, mensaje, { role: 'applicant', route: '/postulante/notificaciones' });
  }
}
