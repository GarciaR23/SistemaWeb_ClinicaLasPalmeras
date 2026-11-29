import { Component, inject, OnInit } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';

import { Session } from '../../../../core/services/sesion';
import {
  Account,
  ROLE_LABELS,
  UserRole,
} from '../../../../core/services/modelos-sesion';
import {
  formatearFechaHora,
  iniciales,
} from '../../../../core/utils/formato';
import { Feedback } from '../../../../core/services/feedback';
import { Icon } from '../../../../shared/components/icono/icono';
import { Modal } from '../../../../shared/components/modal/modal';
import { NuevoUsuario, ROLES_PRIVILEGIADOS } from '../../models/usuario';
import { ServicioUsuarios } from '../../services/servicio-usuarios';

const FOTOS_BASE: Record<UserRole, string> = {
  admin:
    'https://images.unsplash.com/photo-1556761175-5973dc0f32e7?auto=format&fit=crop&w=240&q=80',
  rrhh:
    'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=240&q=80',
  health:
    'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&w=240&q=80',
  applicant:
    'https://images.unsplash.com/photo-1594824476967-48c8b964273f?auto=format&fit=crop&w=240&q=80',
};

const FOTOS_GALERIA = [
  'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=240&q=80',
  'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&w=240&q=80',
  'https://images.unsplash.com/photo-1594824476967-48c8b964273f?auto=format&fit=crop&w=240&q=80',
  'https://images.unsplash.com/photo-1537368910025-700350fe46c7?auto=format&fit=crop&w=240&q=80',
];

@Component({
  selector: 'app-gestion-usuarios',
  standalone: true,
  imports: [FormsModule, Icon, Modal],
  templateUrl: './gestion-usuarios.html',
  styleUrl: './gestion-usuarios.scss',
})
export class GestionUsuarios implements OnInit {
  private readonly servicio = inject(ServicioUsuarios);
  private readonly session = inject(Session);
  private readonly feedback = inject(Feedback);

  readonly photoPresets = FOTOS_GALERIA;
  readonly roles = Object.entries(ROLE_LABELS) as [UserRole, string][];
  readonly rolesPrivilegiados = ROLES_PRIVILEGIADOS.map((valor) => ({
    valor,
    etiqueta: ROLE_LABELS[valor],
  }));

  search = '';
  roleFilter: UserRole | 'todos' = 'todos';
  estadoFilter: 'todos' | 'activos' | 'inactivos' = 'todos';
  ordenFilter: 'recientes' | 'nombre' = 'recientes';
  filtrosAbiertos = false;
  page = 1;
  readonly pageSize = 6;

  loading = true;
  busyId: number | null = null;
  /** Usuario cuyo estado cambió hace un momento; resalta su card unos instantes. */
  cambioId: number | null = null;
  private temporizadorCambio?: ReturnType<typeof setTimeout>;
  saving = false;
  error = '';
  notice = '';
  fotosFallidas = new Set<number>();

  modalOpen = false;
  formError = '';
  draft: NuevoUsuario = this.emptyDraft();

  get filtrados(): Account[] {
    const texto = this.normalizar(this.search);

    const lista = this.servicio.usuarios().filter((usuario) => {
      if (this.roleFilter !== 'todos' && usuario.role !== this.roleFilter) {
        return false;
      }
      if (this.estadoFilter === 'activos' && !usuario.active) {
        return false;
      }
      if (this.estadoFilter === 'inactivos' && usuario.active) {
        return false;
      }
      if (
        texto &&
        !this.normalizar(`${usuario.name} ${usuario.email}`).includes(texto)
      ) {
        return false;
      }
      return true;
    });

    if (this.ordenFilter === 'nombre') {
      return [...lista].sort((a, b) => a.name.localeCompare(b.name, 'es'));
    }

    return lista;
  }

  get filtrosActivosCount(): number {
    let count = 0;
    if (this.roleFilter !== 'todos') count++;
    if (this.estadoFilter !== 'todos') count++;
    if (this.ordenFilter !== 'recientes') count++;
    return count;
  }

  get hayFiltros(): boolean {
    return this.filtrosActivosCount > 0 || !!this.search.trim();
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.filtrados.length / this.pageSize));
  }

  get currentPage(): number {
    return Math.min(this.page, this.totalPages);
  }

  get pagedUsuarios(): Account[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filtrados.slice(start, start + this.pageSize);
  }

  get pageNumbers(): number[] {
    return Array.from({ length: this.totalPages }, (_, i) => i + 1);
  }

  prevPage(): void {
    if (this.currentPage > 1) this.page = this.currentPage - 1;
  }

  nextPage(): void {
    if (this.currentPage < this.totalPages) this.page = this.currentPage + 1;
  }

  goToPage(p: number): void {
    this.page = p;
  }

  limpiarFiltros(): void {
    this.search = '';
    this.roleFilter = 'todos';
    this.estadoFilter = 'todos';
    this.ordenFilter = 'recientes';
    this.page = 1;
  }

  async ngOnInit(): Promise<void> {
    try {
      await this.servicio.cargar();
    } catch (error) {
      this.error = this.mensaje(error, 'No se pudo cargar la lista de usuarios.');
    } finally {
      this.loading = false;
    }
  }

  etiquetaRol(role: UserRole): string {
    return ROLE_LABELS[role];
  }

  iniciales(nombre: string): string {
    return iniciales(nombre);
  }

  ultimoAcceso(usuario: Account): string {
    return formatearFechaHora(usuario.lastAccess) ?? '—';
  }

  esCuentaPropia(usuario: Account): boolean {
    return usuario.email === this.session.user()?.email;
  }

  fotoUsuario(usuario: Account): string {
    if (usuario.photoUrl) return usuario.photoUrl;
    if (usuario.id <= 4) return FOTOS_BASE[usuario.role] ?? FOTOS_GALERIA[0];
    return FOTOS_GALERIA[Math.abs(usuario.id) % FOTOS_GALERIA.length];
  }

  alFallarFoto(id: number): void {
    this.fotosFallidas.add(id);
  }

  onPhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        this.draft.photoUrl = reader.result;
      }
    };
    reader.readAsDataURL(file);
  }

  openCreate(): void {
    this.draft = this.emptyDraft();
    this.formError = '';
    this.modalOpen = true;
  }

  closeCreate(): void {
    if (this.saving) return;

    this.modalOpen = false;
  }

  onNumericKeydown(event: KeyboardEvent): void {
    const allowed = ['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'Home', 'End'];
    if (event.ctrlKey || event.metaKey || allowed.includes(event.key)) return;
    if (!/^[0-9]$/.test(event.key)) {
      event.preventDefault();
    }
  }

  onNumericInput(event: Event, field: 'dni' | 'phone', maxLen: number): void {
    const input = event.target as HTMLInputElement;
    const clean = input.value.replace(/\D/g, '').slice(0, maxLen);
    input.value = clean;
    this.draft[field] = clean;
  }

  onNameKeydown(event: KeyboardEvent): void {
    const input = event.target as HTMLInputElement;
    if (/^[0-9]$/.test(event.key)) {
      event.preventDefault();
      return;
    }
    if (event.key === ' ' && (!input.value.trim() || input.value.endsWith(' '))) {
      event.preventDefault();
    }
  }

  onNameInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const clean = input.value
      .replace(/[0-9]/g, '')
      .replace(/^\s+/, '')
      .replace(/\s{2,}/g, ' ');
    input.value = clean;
    this.draft.name = clean;
  }

  onEmailKeydown(event: KeyboardEvent): void {
    if (event.key === ' ') {
      event.preventDefault();
    }
  }

  async create(form: NgForm): Promise<void> {
    if (this.saving) return;

    form.control.markAllAsTouched();
    this.formError = '';

    if (form.invalid) {
      this.formError = 'Revisa los campos obligatorios o con formato inválido.';
      return;
    }

    const name = this.draft.name.trim();
    const email = this.draft.email?.trim().toLowerCase() || '';
    const dni = this.draft.dni?.trim() || '';
    const phone = this.draft.phone?.trim() || '';

    if (name.length < 3) {
      this.formError = 'Ingresa un nombre válido de al menos 3 letras.';
      return;
    }

    if (dni && !/^\d{8}$/.test(dni)) {
      this.formError = 'El DNI debe tener exactamente 8 dígitos numéricos.';
      return;
    }

    if (phone && !/^9\d{8}$/.test(phone)) {
      this.formError = 'El teléfono debe tener 9 dígitos y empezar con 9.';
      return;
    }

    this.saving = true;

    try {
      const { account, temporaryPassword } = await this.servicio.crear({
        name,
        role: this.draft.role,
        email,
        phone,
        dni,
        photoUrl: this.draft.photoUrl,
      });

      this.modalOpen = false;
      this.error = '';
      this.notice = temporaryPassword
        ? `Cuenta creada para ${account.name}. Correo: ${account.email} · Contraseña temporal: ${temporaryPassword}`
        : `Cuenta creada para ${account.name}. Recibirá las indicaciones de acceso.`;

      this.feedback.show(
        'success',
        'Usuario creado',
        temporaryPassword
          ? `${account.name} (${account.email}) · Clave temporal: ${temporaryPassword}`
          : `Se registró la cuenta de ${account.name} correctamente.`,
      );
    } catch (error) {
      const msg = this.mensaje(error, 'No se pudo crear la cuenta.');
      this.formError = msg;
      this.feedback.show('error', 'No se pudo crear el usuario', msg);
    } finally {
      this.saving = false;
    }
  }

  async alternarEstado(usuario: Account): Promise<void> {
    if (this.busyId !== null || this.esCuentaPropia(usuario)) return;

    const nuevoEstado = !usuario.active;
    this.busyId = usuario.id;
    this.error = '';
    this.notice = '';

    try {
      await this.servicio.cambiarEstado(usuario, nuevoEstado);
      this.resaltarCambio(usuario.id);
      this.feedback.show(
        'success',
        nuevoEstado ? 'Cuenta activada' : 'Cuenta desactivada',
        `${usuario.name} ahora se encuentra ${nuevoEstado ? 'activo' : 'inactivo'} en el sistema.`,
      );
    } catch (error) {
      const msg = this.mensaje(error, 'No se pudo actualizar la cuenta.');
      this.error = msg;
      this.feedback.show('error', 'Error al actualizar estado', msg);
    } finally {
      this.busyId = null;
    }
  }

  private emptyDraft(): NuevoUsuario {
    return {
      name: '',
      role: 'rrhh',
      email: '',
      phone: '',
      dni: '',
      photoUrl: FOTOS_GALERIA[0],
    };
  }

  /** Color de la etiqueta y del avatar según el rol (mismas familias que Postulante). */
  tonoRol(rol: UserRole): string {
    const tonos: Record<UserRole, string> = {
      admin: 'azul',
      rrhh: 'violeta',
      applicant: 'celeste',
      health: 'verde',
    };

    return tonos[rol] ?? 'gris';
  }

  private resaltarCambio(id: number): void {
    clearTimeout(this.temporizadorCambio);
    this.cambioId = id;

    this.temporizadorCambio = setTimeout(() => {
      this.cambioId = null;
    }, 1200);
  }

  private normalizar(valor: string): string {
    return valor
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }

  private mensaje(error: unknown, alternativo: string): string {
    return error instanceof Error ? error.message : alternativo;
  }
}
