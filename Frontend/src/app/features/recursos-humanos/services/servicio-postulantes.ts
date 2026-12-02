import { inject, Injectable, signal } from '@angular/core';

import { ApiClient } from '../../../core/services/cliente-api';
import {
  LocalStore,
  nextId,
  today,
} from '../../../core/services/almacenamiento-local';

import { environment } from '../../../../environments/environment';
import {
  Candidate,
  CandidateDocument,
  RequestedDocument,
  Status,
} from '../models/postulante';
import { DEMO_CANDIDATES } from '../models/postulantes-demostracion';
import { Notifications } from '../../../core/services/notificaciones';
import {
  resolveProfilePhotoByEmail,
  syncProfilePhotoByEmail,
} from '../../../core/utils/foto-perfil';
import { ClienteSupabase } from '../../../core/supabase/cliente-supabase';

@Injectable({
  providedIn: 'root',
})
export class ApplicantsService {
  private readonly store = inject(LocalStore);
  private readonly api = inject(ApiClient);
  private readonly notifications = inject(Notifications);
  private readonly sb = inject(ClienteSupabase);

  readonly candidates = signal<Candidate[]>(
    environment.demoMode
      ? this.store.read<Candidate[]>('candidates', DEMO_CANDIDATES)
      : [],
  );

  async load(): Promise<void> {
    if (environment.demoMode) {
      this.candidates.set(
        this.store.read<Candidate[]>('candidates', DEMO_CANDIDATES)
      );
      return;
    }

    const state = await this.api.request<{
      candidates: Candidate[]
    }>('/state');

    const candidatos = await Promise.all(
      state.candidates.map(async candidato => ({
        ...candidato,

        requestedDocuments: await Promise.all(
          (candidato.requestedDocuments ?? []).map(async doc => {

            const archivosOriginales = doc.files?.length
              ? doc.files
              : doc.file
                ? [doc.file]
                : [];

            const archivos = await Promise.all(
              archivosOriginales.map(archivo =>
                this.obtenerUrlDocumentoPrivado(archivo)
              )
            );

            return {
              ...doc,
              files: archivos,
              file: archivos[0]
            };
          })
        )
      }))
    );

    this.candidates.set(candidatos);
  }

  private save(items: Candidate[]): void {
    this.store.write('candidates', items);
    this.candidates.set(items);
  }

  async create(
    data: Omit<Candidate, 'id' | 'date' | 'status'>,
  ): Promise<number> {
    if (!environment.demoMode) {
      const result = await this.api.request<{ id: number }>(
        '/postulantes',
        'POST',
        data,
      );

      await this.load();
      return result.id;
    }

    const id = nextId(this.candidates());
    const photoUrl =
      data.photoUrl?.trim() ||
      resolveProfilePhotoByEmail(this.store, data.email);

    this.save([
      {
        ...data,
        ...(photoUrl ? { photoUrl } : {}),
        id,
        date: today(),
        status: 'En revisión',
      },
      ...this.candidates(),
    ]);

    if (photoUrl) {
      syncProfilePhotoByEmail(this.store, data.email, photoUrl);
    }

    this.notifications.add(
      data.email,
      'Postulación registrada',
      `Tu postulación a ${data.role} está en revisión.`,
      { role: 'applicant', route: '/postulante/informacion-personal' },
    );

    this.notifications.add(
      'rrhh@clinicapalmeras.com',
      'Nueva postulación recibida',
      `${data.name} se postuló al puesto de ${data.role}.`,
      { role: 'rrhh', route: `/recursos-humanos/postulantes/${id}` },
    );

    return id;
  }

  async status(
    id: number,
    status: Status,
    rejectionReason?: string,
  ): Promise<void> {
    const candidate = this.candidates().find(
      (item) => item.id === id,
    );

    if (!candidate) {
      throw new Error('No se encontró el postulante.');
    }

    const reason = rejectionReason?.trim();

    if (status === 'Rechazado' && !reason) {
      throw new Error('Ingresa el motivo del rechazo.');
    }

    const previousStatus =
      candidate.status === 'Rechazado'
        ? candidate.statusBeforeRejection
        : candidate.status;

    if (!environment.demoMode) {
      await this.api.request(
        `/postulaciones/${id}/estado`,
        'PATCH',
        {
          status,
          ...(status === 'Rechazado'
            ? {
              rejectionReason: reason,
              statusBeforeRejection: previousStatus,
            }
            : {}),
        },
      );

      await this.load();
      return;
    }

    const updated: Candidate = {
      ...candidate,
      status,
    };

    if (status === 'Rechazado') {
      updated.rejectionReason = reason;
      updated.statusBeforeRejection = previousStatus;
    } else {
      delete updated.rejectionReason;
      delete updated.statusBeforeRejection;
    }

    this.save(
      this.candidates().map((item) =>
        item.id === id ? updated : item,
      ),
    );

    if (status === 'Preseleccionado') {
      this.notifications.add(
        candidate.email,
        'Postulación en Preselección',
        `Tu postulación a ${candidate.role} avanzó a Preselección.`,
        { role: 'applicant', route: '/postulante/informacion-personal' },
      );
    } else if (status === 'Solicitud médica') {
      this.notifications.add(
        'salud@clinicapalmeras.com',
        'Nueva solicitud de examen médico',
        `RR. HH. solicitó evaluación ocupacional para ${candidate.name} (${candidate.role}).`,
        { role: 'health', route: '/salud-ocupacional/solicitudes' },
      );
    } else if (status === 'Contratado') {
      this.notifications.add(
        candidate.email,
        'Decisión final: Seleccionado',
        `¡Felicitaciones! Fuiste seleccionado para ${candidate.role}. RR. HH. se comunicará contigo con las indicaciones de ingreso.`,
        { role: 'applicant', route: '/postulante/informacion-personal' },
      );
    } else if (status === 'Rechazado') {
      this.notifications.add(
        candidate.email,
        'Actualización de postulación',
        `${candidate.role}: ${reason}`,
        { role: 'applicant', route: '/postulante/informacion-personal' },
      );
    }
  }

  async requestDocuments(id: number, requirements: string[]): Promise<void> {
    if (!environment.demoMode) { await this.api.request(`/postulaciones/${id}/documentos`, 'POST', { operation: 'request', requirements }); await this.load(); return; }
    const candidate = this.candidates().find((item) => item.id === id);
    if (!candidate) throw new Error('No se encontró el postulante.');

    const cleanReqs = requirements.map((r) => r.trim()).filter(Boolean);
    if (!cleanReqs.length) {
      throw new Error('Selecciona al menos un requisito de la vacante.');
    }

    const existing = candidate.requestedDocuments ?? [];
    const nextDocs: RequestedDocument[] = cleanReqs.map((req, index) => {
      const found = existing.find((d) => d.requirement === req);
      return (
        found ?? {
          id: `doc-${id}-${index + 1}-${Date.now()}`,
          requirement: req,
          status: 'Pendiente',
        }
      );
    });

    this.save(
      this.candidates().map((item) =>
        item.id === id ? { ...item, requestedDocuments: nextDocs } : item,
      ),
    );

    this.notifications.add(
      candidate.email,
      'Documentos adicionales solicitados',
      `RR. HH. solicitó documentos en formato PDF para ${candidate.role}.`,
      { role: 'applicant', route: '/postulante/informacion-personal' },
    );
  }

  async attachRequestedDocument(
    id: number,
    docId: string,
    file: CandidateDocument,
  ): Promise<void> {

    if (!environment.demoMode) {

      const documentoPrivado =
        await this.subirDocumentoPrivado(file);

      await this.api.request(
        `/postulaciones/${id}/documentos`,
        'POST',
        {
          operation: 'attach',
          docId,
          file: documentoPrivado,
        },
      );

      await this.load();
      return;
    }

    const candidate = this.candidates().find((item) => item.id === id);
    if (!candidate) throw new Error('No se encontró el postulante.');

    const docs = (candidate.requestedDocuments ?? []).map((doc) => {
      if (doc.id !== docId) return doc;
      const existingFiles = doc.files?.length ? doc.files : doc.file ? [doc.file] : [];
      if (existingFiles.length >= 2) {
        throw new Error('Solo se permiten hasta 2 archivos PDF por ítem.');
      }
      const nextFiles = [...existingFiles, file];
      return {
        ...doc,
        file: nextFiles[0],
        files: nextFiles,
        status: 'Adjunto' as const,
        rejectionReason: undefined,
      };
    });

    this.save(
      this.candidates().map((item) =>
        item.id === id
          ? { ...item, requestedDocuments: docs, documentsSubmitted: false }
          : item,
      ),
    );
  }

  async submitRequestedDocuments(id: number): Promise<void> {
    if (!environment.demoMode) { await this.api.request(`/postulaciones/${id}/documentos`, 'POST', { operation: 'submit' }); await this.load(); return; }
    const candidate = this.candidates().find((item) => item.id === id);
    if (!candidate) throw new Error('No se encontró el postulante.');

    const hasAnyFile = (candidate.requestedDocuments ?? []).some(
      (doc) => (doc.files?.length ?? 0) > 0 || Boolean(doc.file),
    );
    if (!hasAnyFile) {
      throw new Error('Adjunta al menos un archivo PDF antes de enviar.');
    }

    this.save(
      this.candidates().map((item) =>
        item.id === id ? { ...item, documentsSubmitted: true } : item,
      ),
    );

    this.notifications.add(
      'rrhh@clinicapalmeras.com',
      'Documentos adicionales enviados',
      `${candidate.name} envió los documentos solicitados para ${candidate.role}.`,
      { role: 'rrhh', route: `/recursos-humanos/postulantes/${id}` },
    );
  }

  async removeRequestedDocumentFile(
    id: number,
    docId: string,
    fileIndex: number,
  ): Promise<void> {

    if (!environment.demoMode) {

      const candidate = this.candidates().find(
        item => item.id === id
      );

      if (!candidate) {
        throw new Error('No se encontró el postulante.');
      }

      const documento = candidate.requestedDocuments?.find(
        doc => doc.id === docId
      );

      if (!documento) {
        throw new Error('Documento no encontrado.');
      }

      if (documento.status === 'Aceptado') {
        throw new Error(
          'No se puede eliminar un documento aceptado.'
        );
      }

      const archivos = documento.files?.length
        ? documento.files
        : documento.file
          ? [documento.file]
          : [];

      const archivo = archivos[fileIndex];

      if (!archivo?.path) {
        throw new Error('No se encontró la ruta del archivo.');
      }

      const ruta = archivo.path;

      // Retirar el documento y autorizar su eliminación.
      await this.api.request(
        `/postulaciones/${id}/documentos`,
        'POST',
        {
          operation: 'remove',
          docId,
          fileIndex,
        },
      );

      // Eliminar físicamente el PDF de Storage.
      const { data, error } = await this.sb.db.storage
        .from('documentos-privados')
        .remove([ruta]);

      await this.load();

      if (error || !data?.length) {
        console.error(
          'Eliminación física pendiente:',
          ruta,
          error
        );

        throw new Error(
          'El documento fue retirado, pero falta eliminar el archivo de Storage.'
        );
      }

      console.log('PDF eliminado correctamente:', ruta);

      return;
    }

    const candidate = this.candidates().find((item) => item.id === id);
    if (!candidate) throw new Error('No se encontró el postulante.');

    const docs = (candidate.requestedDocuments ?? []).map((doc) => {
      if (doc.id !== docId) return doc;
      const existingFiles = doc.files?.length ? doc.files : doc.file ? [doc.file] : [];
      const nextFiles = existingFiles.filter((_, idx) => idx !== fileIndex);
      return {
        ...doc,
        file: nextFiles[0],
        files: nextFiles,
        status: (nextFiles.length ? 'Adjunto' : 'Pendiente') as RequestedDocument['status'],
        rejectionReason: undefined,
      };
    });

    this.save(
      this.candidates().map((item) =>
        item.id === id
          ? { ...item, requestedDocuments: docs, documentsSubmitted: false }
          : item,
      ),
    );
  }

  async reviewRequestedDocument(
    id: number,
    docId: string,
    decision: 'Aceptado' | 'Rechazado',
    rejectionReason?: string,
  ): Promise<void> {

    if (!environment.demoMode) {
      await this.api.request(
        `/postulaciones/${id}/documentos`,
        'POST',
        {
          operation: 'review',
          docId,
          decision,
          rejectionReason,
        },
      );

      await this.load();
      return;
    }

    const candidate = this.candidates().find(
      (item) => item.id === id,
    );

    if (!candidate) {
      throw new Error('No se encontró el postulante.');
    }

    const reason = rejectionReason?.trim();

    if (decision === 'Rechazado' && !reason) {
      throw new Error(
        'Ingresa el motivo del rechazo del documento.'
      );
    }

    let docName = '';

    const docs = (candidate.requestedDocuments ?? []).map(
      (doc) => {
        if (doc.id !== docId) return doc;

        docName = doc.requirement;

        return {
          ...doc,
          status: decision,
          ...(decision === 'Rechazado'
            ? { rejectionReason: reason }
            : { rejectionReason: undefined }),
        };
      },
    );

    this.save(
      this.candidates().map((item) =>
        item.id === id
          ? { ...item, requestedDocuments: docs }
          : item,
      ),
    );

    if (decision === 'Rechazado') {
      this.notifications.add(
        candidate.email,
        'Documento observado',
        `Tu documento "${docName}" para ${candidate.role} fue rechazado: ${reason}`,
        {
          role: 'applicant',
          route: '/postulante/informacion-personal',
        },
      );
    }

  }


  private async subirDocumentoPrivado(
    file: CandidateDocument,
  ): Promise<CandidateDocument> {

    if (!file.url?.startsWith(
      'data:application/pdf;base64,'
    )) {
      throw new Error('Selecciona un archivo PDF válido.');
    }

    const { data, error: authError } =
      await this.sb.db.auth.getUser();

    if (authError || !data.user) {
      throw new Error('No se encontró una sesión activa.');
    }

    const archivo = await (await fetch(file.url)).blob();

    if (archivo.size === 0) {
      throw new Error('El archivo está vacío.');
    }

    if (archivo.size > 10 * 1024 * 1024) {
      throw new Error('El PDF no debe superar los 10 MB.');
    }

    const ruta =
      `${data.user.id}/${crypto.randomUUID()}.pdf`;

    const bucket = this.sb.db.storage.from(
      'documentos-privados'
    );

    const { error } = await bucket.upload(
      ruta,
      archivo,
      {
        contentType: 'application/pdf',
        upsert: false,
      },
    );

    if (error) {
      throw new Error(
        `No se pudo subir el documento: ${error.message}`
      );
    }

    console.log('PDF subido correctamente:', {
      name: file.name,
      path: ruta,
      sizeBytes: archivo.size,
    });

    return {
      name: file.name,
      url: '',
      path: ruta,
      sizeBytes: archivo.size,
    };
  }

  private async obtenerUrlDocumentoPrivado(
    archivo: CandidateDocument,
  ): Promise<CandidateDocument> {

    if (!archivo.path) {
      return archivo;
    }

    const { data, error } = await this.sb.db.storage
      .from('documentos-privados')
      .createSignedUrl(archivo.path, 600);

    if (error || !data?.signedUrl) {
      console.error(
        'Error al generar URL del documento:',
        archivo.name,
        error
      );

      return {
        ...archivo,
        url: '',
      };
    }

    return {
      ...archivo,
      url: data.signedUrl,
    };
  }
}


