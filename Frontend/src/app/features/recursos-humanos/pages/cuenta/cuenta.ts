import { Component, inject, OnInit } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import {
  Session,
  ROLE_LABELS,
} from '../../../../core/services/sesion';
import { ApiClient } from '../../../../core/services/cliente-api';
import { PreferencesService } from '../../services/servicio-preferencias';
import { ServicioPerfilPostulante } from '../../../postulante/services/servicio-perfil';
import { Icon } from '../../../../shared/components/icono/icono';
import { iniciales } from '../../../../core/utils/formato';
import { environment } from '../../../../../environments/environment';
import { Feedback } from '../../../../core/services/feedback';

@Component({
  selector: 'app-account-page',
  standalone: true,
  imports: [FormsModule, Icon, RouterLink],
  templateUrl: './cuenta.html',
  styleUrl: './cuenta.scss',
})
export class AccountPage implements OnInit {
  readonly session = inject(Session);
  readonly preferences = inject(PreferencesService);
  private readonly perfilPostulante = inject(ServicioPerfilPostulante);

  get isApplicant(): boolean {
    return this.session.role() === 'applicant';
  }

  private readonly api = inject(ApiClient);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly feedback = inject(Feedback);

  readonly labels = ROLE_LABELS;

  mode = this.route.snapshot.data['mode'] as string;

  loading = true;
  busy = false;
  error = '';
  notice = '';

  firstName = '';
  lastName = '';

  // Título profesional (Dr., Lic., etc.): se conserva al guardar.
  private title = '';

  draft = {
    name: this.session.user()?.name || '',
    phone: '',
    location: '',
    dni: '',
    experience: '',
  };

  appearance = { ...this.preferences.preferences() };

  get roleLabel(): string {
    const role = this.session.role();

    return role ? this.labels[role] : '';
  }

  get initials(): string {
    return iniciales(this.session.user()?.name ?? '');
  }

  async ngOnInit(): Promise<void> {
    try {
      if (this.mode === 'settings') {
        await this.preferences.load();

        this.appearance = {
          ...this.preferences.preferences(),
        };
      } else {
        const account = environment.demoMode
          ? this.session
              .accounts()
              .find(
                (item) =>
                  item.email === this.session.user()?.email,
              )
          : await this.api.request<typeof this.draft>('/cuenta');

        if (account) {
          this.draft = {
            name: account.name ?? this.draft.name,
            phone: account.phone ?? '',
            location: account.location ?? '',
            dni: account.dni ?? '',
            experience: account.experience ?? '',
          };
        }

        if (this.isApplicant) {
          const p = this.perfilPostulante.perfil();
          this.draft = {
            name: p.nombre || this.draft.name,
            phone: p.telefono || this.draft.phone,
            location: p.ubicacion || this.draft.location,
            dni: p.dni || this.draft.dni,
            experience: p.experiencia || this.draft.experience,
          };
        }

        this.splitName();
      }
    } catch {
      this.error = 'No se pudo cargar la cuenta.';
    } finally {
      this.loading = false;
    }
  }

  async save(form: NgForm): Promise<void> {
    if (this.busy || this.loading || (this.mode !== 'settings' && this.isApplicant)) return;

    form.control.markAllAsTouched();

    this.error = '';
    this.notice = '';

    if (form.invalid) return;

    if (this.mode !== 'settings') {
      const firstName = this.cleanText(this.firstName);
      const lastName = this.cleanText(this.lastName);

      if (!firstName || !lastName) {
        this.error = 'Completa el nombre y los apellidos.';
        return;
      }

      this.firstName = firstName;
      this.lastName = lastName;

      this.draft = {
        ...this.draft,
        name: [this.title, firstName, lastName].filter(Boolean).join(' '),
        phone: this.draft.phone.trim(),
        location: this.cleanText(this.draft.location),
        dni: this.draft.dni.trim(),
        experience: this.draft.experience.trim(),
      };
    }

    this.busy = true;

    try {
      if (this.mode === 'settings') {
        await this.preferences.save(this.appearance);
      } else {
        await this.session.updateAccount(this.draft);
      }

      this.notice = 'Cambios guardados correctamente.';
      this.feedback.show('success', 'Cambios guardados', 'Tu perfil y preferencias se actualizaron correctamente.');
      form.form.markAsPristine();
    } catch (error) {
      this.error =
        error instanceof Error
          ? error.message
          : 'No se pudieron guardar los cambios.';
      this.feedback.show('error', 'No se pudieron guardar los cambios', this.error);
    } finally {
      this.busy = false;
    }
  }

  logout(): void {
    if (this.busy) return;

    this.session.logout();
    void this.router.navigateByUrl('/iniciar-sesion');
  }

  async copyEmail(): Promise<void> {
    const email = this.session.user()?.email ?? '';
    if (!email) return;
    try {
      await navigator.clipboard.writeText(email);
      this.feedback.show('success', 'Correo copiado', `${email} se copió al portapapeles.`);
    } catch {
      this.feedback.show('error', 'No se pudo copiar', 'Copia el correo manualmente desde el campo.');
    }
  }

  get settingsRoute(): string {
    const role = this.session.role();
    if (role === 'admin') return '/administrador/configuracion';
    if (role === 'health') return '/salud-ocupacional/configuracion';
    if (role === 'applicant') return '/postulante/configuracion';
    return '/recursos-humanos/configuracion';
  }

  private splitName(): void {
    // El modelo actual guarda el nombre completo en un solo campo.
    // Esta separación inicial puede corregirse en el formulario.
    const match = this.draft.name
      .trim()
      .match(/^((?:dr|dra|lic|ing|mg|tec)\.?)\s+(.+)$/i);

    this.title = match ? match[1] : '';

    const parts = (match ? match[2] : this.draft.name)
      .trim()
      .split(/\s+/)
      .filter(Boolean);

    this.firstName = parts.shift() ?? '';
    this.lastName = parts.join(' ');
  }

  private cleanText(value: string): string {
    return value.trim().replace(/\s+/g, ' ');
  }
}
