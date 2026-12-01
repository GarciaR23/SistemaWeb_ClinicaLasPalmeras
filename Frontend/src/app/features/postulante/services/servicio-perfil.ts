import { ApiClient } from '../../../core/services/cliente-api';
import { Injectable, computed, inject, signal } from '@angular/core';
import { LocalStore } from '../../../core/services/almacenamiento-local';
import { Notifications } from '../../../core/services/notificaciones';
import { Session } from '../../../core/services/sesion';
import {
  resolveProfilePhotoByEmail,
  syncProfilePhotoByEmail,
} from '../../../core/utils/foto-perfil';
import { CandidateDocument } from '../../recursos-humanos/models/postulante';
import { ApplicantsService } from '../../recursos-humanos/services/servicio-postulantes';

export interface PerfilPostulante {
  nombre: string;
  correo: string;
  dni: string;
  telefono: string;
  experiencia: string;
  estudios?: string;
  pretensionSalarial?: string;
  disponibilidad?: string;
  ubicacion: string;
  photoUrl?: string;
  cv?: CandidateDocument;
}

export interface SolicitudActualizacionDatos {
  id: number;
  campos: string[];
  detalle?: string;
  fecha: string;
  estado: 'Pendiente de revisión';
}

@Injectable({ providedIn: 'root' })
export class ServicioPerfilPostulante {
  private readonly store = inject(LocalStore);
  private readonly session = inject(Session);
  private readonly notifications = inject(Notifications);
  private readonly applicants = inject(ApplicantsService, { optional: true });

  private readonly _version = signal(0);
  private readonly api = inject(ApiClient);
  private readonly remote = signal<PerfilPostulante | null>(null);
  async load(): Promise<void> { this.remote.set(await this.api.request<PerfilPostulante>('/perfil')); }

  private storageKey(): string {
    const email = this.session.user()?.email?.toLowerCase() || 'anonimo';
    return `perfil-postulante.${email}`;
  }

  private requestsKey(): string {
    const email = this.session.user()?.email?.toLowerCase() || 'anonimo';
    return `perfil-solicitudes.${email}`;
  }

  readonly perfil = computed<PerfilPostulante>(() => {
    this._version();
    const user = this.session.user();
    const cached = this.remote();
    const saved = cached?.correo === user?.email ? cached : null;
    const email = saved?.correo || user?.email || '';
    const syncedPhoto = saved?.photoUrl?.trim()
      ? saved.photoUrl
      : resolveProfilePhotoByEmail(this.store, email);

    if (saved) {
      return syncedPhoto ? { ...saved, photoUrl: syncedPhoto } : saved;
    }

    return {
      nombre: user?.name ?? '',
      correo: user?.email ?? '',
      dni: '',
      telefono: '',
      experiencia: '',
      estudios: '',
      pretensionSalarial: '',
      disponibilidad: '',
      ubicacion: '',
      ...(syncedPhoto ? { photoUrl: syncedPhoto } : {}),
    };
  });

  readonly estaCompleto = computed(() => {
    const p = this.perfil();
    return Boolean(
      p.nombre.trim().length >= 3 &&
        p.correo.trim() &&
        /^[0-9]{8}$/.test(p.dni.trim()) &&
        p.telefono.trim().length >= 9 &&
        p.cv,
    );
  });

  readonly solicitudesActualizacion = computed<SolicitudActualizacionDatos[]>(() => {
    this._version();
    return this.store.read<SolicitudActualizacionDatos[]>(this.requestsKey(), []);
  });

  readonly tieneSolicitudPendiente = computed(() =>
    this.solicitudesActualizacion().some((s) => s.estado === 'Pendiente de revisión'),
  );

  async guardar(datos: PerfilPostulante): Promise<void> {
    await this.api.request('/perfil', 'PUT', datos);
    await this.load();
  }

  solicitarActualizacion(campos: string[], detalle?: string): void {
    const actuales = this.solicitudesActualizacion();
    const nueva: SolicitudActualizacionDatos = {
      id: Date.now(),
      campos,
      ...(detalle?.trim() ? { detalle: detalle.trim() } : {}),
      fecha: new Date().toISOString().slice(0, 10),
      estado: 'Pendiente de revisión',
    };
    this.store.write(this.requestsKey(), [nueva, ...actuales], false);
    this._version.update((v) => v + 1);

    const user = this.session.user();
    this.notifications.add(
      'rrhh@clinicapalmeras.com',
      'Solicitud de actualización de datos',
      `${user?.name ?? 'Un postulante'} solicitó actualizar: ${campos.join(', ')}.`,
      { role: 'rrhh', route: '/recursos-humanos/postulantes' },
    );
  }
}
