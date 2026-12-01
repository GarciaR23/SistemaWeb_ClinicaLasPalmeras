import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';

import { Icono } from '../../components/icono/icono';
import { Modal } from '../../../../shared/components/modal/modal';
import {
  CandidateDocument,
  RequestedDocument,
} from '../../../recursos-humanos/models/postulante';
import { PerfilPostulante, ServicioPerfilPostulante } from '../../services/servicio-perfil';
import { ServicioPostulaciones } from '../../services/servicio-postulaciones';
import { Feedback } from '../../../../core/services/feedback';
import { iniciales } from '../../../../core/utils/formato';

@Component({
  selector: 'app-informacion-personal',
  imports: [FormsModule, RouterLink, Icono, Modal],
  templateUrl: './informacion-personal.html',
  styleUrl: './informacion-personal.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InformacionPersonal {
  private readonly perfilService = inject(ServicioPerfilPostulante);
  private readonly postulacionesService = inject(ServicioPostulaciones);
  private readonly feedback = inject(Feedback);
  private readonly sanitizer = inject(DomSanitizer);

  async ngOnInit(): Promise<void> { try { await this.perfilService.load(); this.borrador = this.crearBorrador(); this.editando.set(!this.perfilService.estaCompleto()); } catch(e) { this.error.set(String(e)); } }

  protected readonly perfil = this.perfilService.perfil;
  protected readonly estaCompleto = this.perfilService.estaCompleto;
  protected readonly solicitudesActualizacion = this.perfilService.solicitudesActualizacion;
  protected readonly tieneSolicitudPendiente = this.perfilService.tieneSolicitudPendiente;
  protected readonly misPostulaciones = this.postulacionesService.misPostulaciones;

  protected readonly experienceRanges = [
    'Sin experiencia',
    'Menos de 1 año',
    '1 a 2 años',
    '3 a 5 años',
    'Más de 5 años',
  ] as const;

  protected readonly studyLevels = [
    'Secundaria completa',
    'Técnico en curso / egresado',
    'Universitario en curso',
    'Bachiller',
    'Titulado / Licenciado',
    'Maestría / Especialidad',
  ] as const;

  protected readonly availabilityOptions = [
    'Tiempo completo',
    'Part-time',
  ] as const;

  protected readonly salaryRanges = [
    'S/ 1,200 – S/ 1,800',
    'S/ 1,800 – S/ 2,500',
    'S/ 2,500 – S/ 3,500',
    'S/ 3,500 – S/ 5,000',
    'S/ 5,000 – S/ 7,000',
    'Más de S/ 7,000',
  ] as const;

  protected readonly camposEditables = [
    'Nombre completo',
    'Correo electrónico',
    'DNI',
    'Teléfono',
    'Experiencia',
    'Estudios',
    'Pretensión salarial',
    'Disponibilidad',
    'Ubicación',
    'CV (PDF)',
    'Foto de perfil',
  ] as const;

  protected readonly editando = signal(!this.perfilService.estaCompleto());
  protected readonly error = signal('');
  protected readonly exito = signal('');
  protected readonly errorDoc = signal('');

  protected readonly modalSolicitud = signal<'seleccion' | 'confirmacion' | ''>('');
  protected readonly mapaAmpliado = signal(false);
  protected readonly cvVisible = signal(false);
  protected camposSeleccionados: Record<string, boolean> = {};
  protected detalleSolicitud = '';

  protected borrador: PerfilPostulante = this.crearBorrador();

  private crearBorrador(): PerfilPostulante {
    const actual = this.perfilService.perfil();
    return {
      ...actual,
      experiencia: actual.experiencia || 'Sin experiencia',
      estudios: actual.estudios || 'Secundaria completa',
      pretensionSalarial: actual.pretensionSalarial || '',
      disponibilidad: actual.disponibilidad || 'Inmediata',
    };
  }

  protected readonly cvEmbedUrl = computed<SafeResourceUrl | null>(() => {
    const url = this.perfil().cv?.url;
    if (!url) return null;
    return this.sanitizer.bypassSecurityTrustResourceUrl(url);
  });

  protected readonly postulacionesConDocumentos = computed(() =>
    this.misPostulaciones()
      .filter(
        (p) =>
          p.status === 'Preseleccionado' &&
          Boolean(p.requestedDocuments?.length),
      )
      .sort((a, b) => b.id - a.id)
      .slice(0, 1),
  );

  protected readonly mapEmbedUrl = computed<SafeResourceUrl>(() => {
    const query = encodeURIComponent(this.perfil().ubicacion?.trim() || 'Lima, Perú');
    return this.sanitizer.bypassSecurityTrustResourceUrl(
      `https://maps.google.com/maps?q=${query}&t=&z=14&ie=UTF8&iwloc=&output=embed`,
    );
  });

  protected get googleMapsExternalUrl(): string {
    const query = encodeURIComponent(this.perfil().ubicacion?.trim() || 'Lima, Perú');
    return `https://www.google.com/maps/search/?api=1&query=${query}`;
  }

  protected get inicialesPerfil(): string {
    return iniciales(this.perfil().nombre || 'Postulante');
  }

  protected get listaCamposSeleccionados(): string[] {
    return Object.entries(this.camposSeleccionados)
      .filter(([, marcado]) => marcado)
      .map(([campo]) => campo);
  }

  protected iniciarEdicion(): void {
    this.borrador = this.crearBorrador();
    this.error.set('');
    this.editando.set(true);
  }

  protected cancelarEdicion(): void {
    if (!this.estaCompleto()) return;
    this.borrador = this.crearBorrador();
    this.error.set('');
    this.editando.set(false);
  }

  protected onNameKeydown(event: KeyboardEvent): void {
    const allowed = ['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'Home', 'End'];
    if (event.ctrlKey || event.metaKey || allowed.includes(event.key)) return;

    const input = event.target as HTMLInputElement;
    if (event.key === ' ') {
      if (!input.value.trim() || input.value.endsWith(' ')) {
        event.preventDefault();
      }
      return;
    }

    if (!/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]$/.test(event.key)) {
      event.preventDefault();
    }
  }

  protected onNameInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const clean = input.value
      .replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ ]/g, '')
      .replace(/^\s+/, '')
      .replace(/\s{2,}/g, ' ');
    input.value = clean;
    this.borrador.nombre = clean;
  }

  protected onNoSpaceTabKeydown(event: KeyboardEvent): void {
    if (event.key === ' ' || event.key === 'Tab') {
      event.preventDefault();
    }
  }

  protected onNoSpaceInput(event: Event, field: 'correo'): void {
    const input = event.target as HTMLInputElement;
    const clean = input.value.replace(/\s+/g, '');
    input.value = clean;
    this.borrador[field] = clean;
  }

  protected onLocationKeydown(event: KeyboardEvent): void {
    const input = event.target as HTMLInputElement;
    if (event.key === ' ' && (!input.value.trim() || input.value.endsWith(' '))) {
      event.preventDefault();
    }
  }

  protected onLocationInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const clean = input.value.replace(/^\s+/, '').replace(/\s{2,}/g, ' ');
    input.value = clean;
    this.borrador.ubicacion = clean;
  }

  protected onNumericKeydown(event: KeyboardEvent, blockTab = false): void {
    if (blockTab && event.key === 'Tab') {
      event.preventDefault();
      return;
    }
    const allowed = ['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Home', 'End'];
    if (!blockTab) allowed.push('Tab');
    if (event.ctrlKey || event.metaKey || allowed.includes(event.key)) return;
    if (!/^[0-9]$/.test(event.key)) {
      event.preventDefault();
    }
  }

  protected onNumericInput(
    event: Event,
    field: 'dni' | 'telefono' | 'pretensionSalarial',
    maxLen: number,
  ): void {
    const input = event.target as HTMLInputElement;
    const clean = input.value.replace(/\D/g, '').slice(0, maxLen);
    input.value = clean;
    this.borrador[field] = clean;
  }

  protected alSeleccionarFoto(evento: Event): void {
    const input = evento.target as HTMLInputElement;
    const archivo = input.files?.[0];
    input.value = '';
    if (!archivo) return;

    this.error.set('');
    if (!archivo.type.startsWith('image/')) {
      this.error.set('Selecciona un archivo de imagen válido para la foto de perfil.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        this.borrador = { ...this.borrador, photoUrl: reader.result };
      }
    };
    reader.readAsDataURL(archivo);
  }

  protected alSeleccionarCv(evento: Event): void {
    const input = evento.target as HTMLInputElement;
    const archivo = input.files?.[0];
    input.value = '';
    if (!archivo) return;

    this.error.set('');
    if (!this.esPdf(archivo)) {
      this.error.set(`"${archivo.name}" no es un archivo PDF válido. Adjunta tu CV en formato PDF.`);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const url = typeof reader.result === 'string' ? reader.result : '';
      const cv: CandidateDocument = {
        name: archivo.name,
        url,
        sizeBytes: archivo.size,
      };
      this.borrador = { ...this.borrador, cv };
    };
    reader.readAsDataURL(archivo);
  }

  protected async guardarPerfil(form: NgForm): Promise<void> {
    this.error.set('');
    this.exito.set('');

    if (form.invalid) {
      form.control.markAllAsTouched();
      this.error.set('Completa todos los campos obligatorios con el formato correcto.');
      return;
    }

    if (!this.borrador.cv) {
      this.error.set('Adjunta tu CV en formato PDF antes de guardar.');
      return;
    }

    try { await this.perfilService.guardar({
      ...this.borrador,
      nombre: this.borrador.nombre.trim(),
      correo: this.borrador.correo.trim().toLowerCase(),
      dni: this.borrador.dni.trim(),
      telefono: this.borrador.telefono.trim(),
      experiencia: this.borrador.experiencia.trim(),
      estudios: (this.borrador.estudios ?? '').trim(),
      pretensionSalarial: (this.borrador.pretensionSalarial ?? '').trim(),
      disponibilidad: (this.borrador.disponibilidad ?? '').trim(),
      ubicacion: this.borrador.ubicacion.trim(),
    });

    } catch (e) { this.error.set(String(e)); return; }
    this.editando.set(false);
    this.exito.set('Información personal y CV guardados correctamente.');
    this.feedback.show('success', 'Información guardada', 'Tus datos están listos para postular a las vacantes.');
  }

  protected abrirSolicitudEdicion(): void {
    this.camposSeleccionados = {};
    this.detalleSolicitud = '';
    this.modalSolicitud.set('seleccion');
  }

  protected cerrarSolicitudEdicion(): void {
    this.modalSolicitud.set('');
  }

  protected pasarAConfirmacionSolicitud(): void {
    if (!this.listaCamposSeleccionados.length) return;
    this.modalSolicitud.set('confirmacion');
  }

  protected confirmarSolicitudEdicion(): void {
    const campos = this.listaCamposSeleccionados;
    if (!campos.length) return;

    this.error.set("Solicitud de actualización pendiente de integración en Supabase.");
    this.modalSolicitud.set('');
    return; // No simular una solicitud enviada.
  }

  protected archivosDocumento(doc: RequestedDocument): CandidateDocument[] {
    if (doc.files?.length) return doc.files;
    return doc.file ? [doc.file] : [];
  }

  protected async adjuntarDocumento(
    candidateId: number,
    doc: RequestedDocument,
    evento: Event,
  ): Promise<void> {
    const input = evento.target as HTMLInputElement;
    const archivo = input.files?.[0];
    input.value = '';
    if (!archivo) return;

    this.errorDoc.set('');
    if (this.archivosDocumento(doc).length >= 2) {
      this.errorDoc.set('Solo puedes subir un máximo de 2 archivos PDF por ítem.');
      return;
    }

    if (!this.esPdf(archivo)) {
      this.errorDoc.set(`"${archivo.name}" no es válido. Solo se permiten archivos PDF.`);
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const url = typeof reader.result === 'string' ? reader.result : '';
      try {
        await this.postulacionesService.adjuntarDocumentoSolicitado(candidateId, doc.id, {
          name: archivo.name,
          url,
          sizeBytes: archivo.size,
        });
        this.feedback.show('success', 'Archivo adjuntado', `"${archivo.name}" listo. Pulsa "Enviar documentos" cuando termines.`);
      } catch (e) {
        this.errorDoc.set(e instanceof Error ? e.message : 'No se pudo adjuntar el archivo.');
      }
    };
    reader.readAsDataURL(archivo);
  }

  protected tieneDocumentosAdjuntos(docs?: RequestedDocument[]): boolean {
    return (docs ?? []).some((doc) => this.archivosDocumento(doc).length > 0);
  }

  protected async enviarDocumentos(candidateId: number): Promise<void> {
    this.errorDoc.set('');
    try {
      await this.postulacionesService.enviarDocumentosSolicitados(candidateId);
      this.feedback.show(
        'success',
        'Documentos enviados',
        'Todos los documentos adjuntados se enviaron correctamente a Recursos Humanos.',
      );
    } catch (e) {
      this.errorDoc.set(e instanceof Error ? e.message : 'No se pudieron enviar los documentos.');
    }
  }

  protected async eliminarArchivoDocumento(
    candidateId: number,
    doc: RequestedDocument,
    fileIndex: number,
  ): Promise<void> {
    this.errorDoc.set('');
    try {
      await this.postulacionesService.eliminarArchivoDocumentoSolicitado(candidateId, doc.id, fileIndex);
      this.feedback.show('success', 'Archivo eliminado', 'Puedes volver a subir un archivo PDF si lo necesitas.');
    } catch (e) {
      this.errorDoc.set(e instanceof Error ? e.message : 'No se pudo eliminar el archivo.');
    }
  }

  private esPdf(archivo: File): boolean {
    return (
      archivo.type === 'application/pdf' ||
      archivo.name.toLowerCase().endsWith('.pdf')
    );
  }
}
