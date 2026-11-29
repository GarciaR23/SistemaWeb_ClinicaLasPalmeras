import { computed, inject, Injectable, signal } from '@angular/core';
import { LocalStore, nextId } from './almacenamiento-local';
import { ApiClient } from './cliente-api';
import { Session } from './sesion';
import { UserRole } from './modelos-sesion';
import { environment } from '../../../environments/environment';

export interface PortalNotification {
  id: number;
  email?: string;
  role?: UserRole;
  title?: string;
  message?: string;
  mensaje?: string;
  fecha?: string;
  leida?: boolean;
  route?: string;
}

@Injectable({ providedIn: 'root' })
export class Notifications {
  private readonly store = inject(LocalStore);
  private readonly session = inject(Session);
  private readonly api = inject(ApiClient);

  private readonly _all = signal<PortalNotification[]>(
    environment.demoMode
      ? this.store.read<PortalNotification[]>('notifications', [])
      : [],
  );

  readonly forCurrentUser = computed<PortalNotification[]>(() => {
    const user = this.session.user();
    if (!user) return [];
    return this._all().filter(
      (n) =>
        (n.email && n.email.toLowerCase() === user.email.toLowerCase()) ||
        (n.role && n.role === user.role),
    );
  });

  readonly unreadCount = computed(
    () => this.forCurrentUser().filter((n) => !n.leida).length,
  );

  readonly hasUnread = computed(() => this.unreadCount() > 0);

  add(
    email: string,
    title: string,
    message: string,
    options?: { role?: UserRole; route?: string },
  ): void {
    if (!environment.demoMode) return;
    const entries = this.store.read<PortalNotification[]>('notifications', []);
    const next: PortalNotification = {
      id: nextId(entries),
      email,
      ...(options?.role ? { role: options.role } : {}),
      ...(options?.route ? { route: options.route } : {}),
      title,
      message,
      fecha: new Date().toISOString().slice(0, 10),
      leida: false,
    };
    const updated = [next, ...entries].slice(0, 200);
    this.store.write('notifications', updated, false);
    this._all.set(updated);
  }

  markRead(id: number): void {
    if (!environment.demoMode) return;
    const updated = this._all().map((n) => (n.id === id ? { ...n, leida: true } : n));
    this.store.write('notifications', updated, false);
    this._all.set(updated);
  }

  markAllRead(): void {
    const user = this.session.user();
    if (!environment.demoMode || !user) return;
    const updated = this._all().map((n) => {
      const matches =
        (n.email && n.email.toLowerCase() === user.email.toLowerCase()) ||
        (n.role && n.role === user.role);
      return matches ? { ...n, leida: true } : n;
    });
    this.store.write('notifications', updated, false);
    this._all.set(updated);
  }

  remove(id: number): void {
    if (!environment.demoMode) return;
    const updated = this._all().filter((n) => n.id !== id);
    this.store.write('notifications', updated, false);
    this._all.set(updated);
  }

  clearForCurrentUser(): void {
    const user = this.session.user();
    if (!environment.demoMode || !user) return;
    const updated = this._all().filter((n) => {
      const matches =
        (n.email && n.email.toLowerCase() === user.email.toLowerCase()) ||
        (n.role && n.role === user.role);
      return !matches;
    });
    this.store.write('notifications', updated, false);
    this._all.set(updated);
  }

  async load(): Promise<PortalNotification[]> {
    if (environment.demoMode) {
      const items = this.store.read<PortalNotification[]>('notifications', []);
      this._all.set(items);
      return this.forCurrentUser();
    }
    const items = await this.api.request<PortalNotification[]>('/notificaciones');
    this._all.set(items);
    return items;
  }
}
