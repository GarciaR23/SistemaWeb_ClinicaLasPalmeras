import { Injectable } from '@angular/core';

export interface LocalAudit {
  id: number;
  action: string;
  email: string;
  createdAt: string;
  name?: string;
  module?: string;
  timestamp?: number;
}

const PREFIX = 'palmeras.login-rrhh.';
const IDB_PREFIX = 'idb-file:';
const LARGE_DATA_URL_THRESHOLD = 4096;
const IDB_NAME = 'palmeras-files-db';
const IDB_STORE = 'files';

@Injectable({ providedIn: 'root' })
export class LocalStore {
  private readonly idbToBlob = new Map<string, string>();
  private readonly blobToIdb = new Map<string, string>();
  private dbPromise?: Promise<IDBDatabase | null>;

  /** Inicializa el almacén de archivos en IndexedDB y migra archivos grandes fuera de localStorage. */
  async init(): Promise<void> {
    const db = await this.openDb();
    if (db) {
      await this.preloadFiles(db);
    }
    await this.migrateLegacyDataUrls();
  }

  read<T>(key: string, fallback: T): T {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      if (!raw) return structuredClone(fallback);
      const parsed = JSON.parse(raw) as T;
      return this.hydrateFileUrls(parsed) as T;
    } catch {
      return structuredClone(fallback);
    }
  }

  write<T>(key: string, value: T, audit = true): void {
    const prepared = this.externalizeLargeFiles(value);
    const serialized = JSON.stringify(prepared);

    try {
      localStorage.setItem(PREFIX + key, serialized);
    } catch {
      // Libera espacio recortando auditoría antigua y reintenta una vez.
      this.trimAudit(40);
      try {
        localStorage.setItem(PREFIX + key, serialized);
      } catch {
        throw new Error(
          'No se pudo guardar el archivo porque el almacenamiento del navegador está lleno.',
        );
      }
    }

    if (!audit) return;
    const names: Record<string, { action: string; module: string }> = {
      accounts: { action: 'Actualización de usuarios', module: 'Seguridad' },
      candidates: { action: 'Actualización de postulaciones', module: 'Postulaciones' },
      vacancies: { action: 'Actualización de vacantes', module: 'Vacantes' },
      interviews: { action: 'Programación de entrevistas', module: 'Entrevistas' },
      evaluations: { action: 'Evaluación laboral', module: 'Entrevistas' },
      medical: { action: 'Programación de exámenes', module: 'Salud Ocupacional' },
      fitness: { action: 'Resultado de aptitud', module: 'Salud Ocupacional' },
    };
    if (key.startsWith('preferences.')) {
      this.audit('Actualización de preferencias', 'Configuración');
      return;
    }
    const entry = names[key];
    if (entry) this.audit(entry.action, entry.module);
  }

  /** Registra un evento en la auditoría local de la demostración. */
  audit(action: string, module: string): void {
    let email = 'Demostración';
    let name: string | undefined;
    try {
      const session = JSON.parse(
        sessionStorage.getItem(PREFIX + 'sesion') || '{}',
      ) as { email?: string; name?: string };
      email = session.email || email;
      name = session.name;
    } catch {
      /* A session is optional for the demo log. */
    }
    const entries = this.read<LocalAudit[]>('audit', []);
    const now = new Date();
    const updated = [
      {
        id: nextId(entries),
        action,
        email,
        name,
        module,
        timestamp: now.getTime(),
        createdAt: now.toLocaleString('es-PE', { timeZone: 'America/Lima' }),
      },
      ...entries,
    ].slice(0, 200);
    try {
      localStorage.setItem(PREFIX + 'audit', JSON.stringify(updated));
    } catch {
      /* Ignora errores de cuota al registrar auditoría. */
    }
  }

  private trimAudit(maxEntries: number): void {
    try {
      const raw = localStorage.getItem(PREFIX + 'audit');
      if (!raw) return;
      const entries = JSON.parse(raw) as LocalAudit[];
      if (Array.isArray(entries) && entries.length > maxEntries) {
        localStorage.setItem(
          PREFIX + 'audit',
          JSON.stringify(entries.slice(0, maxEntries)),
        );
      }
    } catch {
      /* Ignora errores al recortar auditoría. */
    }
  }

  private externalizeLargeFiles(value: unknown): unknown {
    if (typeof value === 'string') {
      const existingIdbKey = this.blobToIdb.get(value);
      if (existingIdbKey) return existingIdbKey;

      if (value.startsWith('data:') && value.length > LARGE_DATA_URL_THRESHOLD) {
        const blob = dataUrlToBlob(value);
        if (!blob) return value;
        const idbKey = IDB_PREFIX + generateFileId();
        const blobUrl = URL.createObjectURL(blob);
        this.idbToBlob.set(idbKey, blobUrl);
        this.blobToIdb.set(blobUrl, idbKey);
        void this.saveBlob(idbKey, blob);
        return idbKey;
      }
      return value;
    }

    if (Array.isArray(value)) {
      return value.map((item) => this.externalizeLargeFiles(item));
    }

    if (value && typeof value === 'object') {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(value)) {
        out[k] = this.externalizeLargeFiles(v);
      }
      return out;
    }

    return value;
  }

  private hydrateFileUrls(value: unknown): unknown {
    if (typeof value === 'string') {
      if (value.startsWith(IDB_PREFIX)) {
        return this.idbToBlob.get(value) ?? value;
      }
      return value;
    }

    if (Array.isArray(value)) {
      return value.map((item) => this.hydrateFileUrls(item));
    }

    if (value && typeof value === 'object') {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(value)) {
        out[k] = this.hydrateFileUrls(v);
      }
      return out;
    }

    return value;
  }

  private openDb(): Promise<IDBDatabase | null> {
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise((resolve) => {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      try {
        const request = indexedDB.open(IDB_NAME, 1);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE, { keyPath: 'id' });
          }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });

    return this.dbPromise;
  }

  private async preloadFiles(db: IDBDatabase): Promise<void> {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const store = tx.objectStore(IDB_STORE);
        const req = store.getAll();
        req.onsuccess = () => {
          const rows = (req.result ?? []) as Array<{ id: string; blob: Blob }>;
          for (const row of rows) {
            if (row?.id && row?.blob instanceof Blob && !this.idbToBlob.has(row.id)) {
              const blobUrl = URL.createObjectURL(row.blob);
              this.idbToBlob.set(row.id, blobUrl);
              this.blobToIdb.set(blobUrl, row.id);
            }
          }
          resolve();
        };
        req.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  private async saveBlob(id: string, blob: Blob): Promise<void> {
    const db = await this.openDb();
    if (!db) return;
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put({ id, blob });
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  private async migrateLegacyDataUrls(): Promise<void> {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const fullKey = localStorage.key(i);
        if (!fullKey || !fullKey.startsWith(PREFIX) || fullKey === PREFIX + 'audit') {
          continue;
        }
        const raw = localStorage.getItem(fullKey);
        if (!raw || !raw.includes('data:')) continue;
        const parsed = JSON.parse(raw) as unknown;
        const prepared = this.externalizeLargeFiles(parsed);
        const nextRaw = JSON.stringify(prepared);
        if (nextRaw.length < raw.length) {
          localStorage.setItem(fullKey, nextRaw);
        }
      }
    } catch {
      /* Ignora errores de migración de datos previos. */
    }
  }
}

function generateFileId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function dataUrlToBlob(dataUrl: string): Blob | null {
  try {
    const commaIndex = dataUrl.indexOf(',');
    if (commaIndex === -1) return null;
    const header = dataUrl.slice(0, commaIndex);
    const body = dataUrl.slice(commaIndex + 1);
    const mimeMatch = header.match(/data:([^;]+)/);
    const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';

    if (header.includes(';base64')) {
      const binary = atob(body);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      return new Blob([bytes], { type: mime });
    }
    return new Blob([decodeURIComponent(body)], { type: mime });
  } catch {
    return null;
  }
}

export function nextId(items: { id: number }[]): number {
  return Math.max(0, ...items.map((x) => x.id)) + 1;
}

export function today(): string {
  return new Date().toLocaleDateString('es-PE', { timeZone: 'America/Lima' });
}
