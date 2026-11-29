import { LocalStore } from '../services/almacenamiento-local';

interface PhotoOwner {
  email?: string;
  correo?: string;
  photoUrl?: string;
}

/** Resuelve la foto de perfil guardada para un correo entre perfil, postulaciones y cuentas. */
export function resolveProfilePhotoByEmail(
  store: LocalStore,
  email?: string,
): string | undefined {
  const normalized = email?.trim().toLowerCase();
  if (!normalized) return undefined;

  const profile = store.read<PhotoOwner | null>(`perfil-postulante.${normalized}`, null);
  if (profile?.photoUrl?.trim()) return profile.photoUrl.trim();

  const candidates = store.read<PhotoOwner[]>('candidates', []);
  const candidatePhoto = candidates.find(
    (c) => c.email?.trim().toLowerCase() === normalized && c.photoUrl?.trim(),
  )?.photoUrl;
  if (candidatePhoto?.trim()) return candidatePhoto.trim();

  const accounts = store.read<PhotoOwner[]>('accounts', []);
  const accountPhoto = accounts.find(
    (a) => a.email?.trim().toLowerCase() === normalized && a.photoUrl?.trim(),
  )?.photoUrl;
  if (accountPhoto?.trim()) return accountPhoto.trim();

  return undefined;
}

/** Sincroniza la foto de perfil de un correo en perfil-postulante, postulaciones, cuentas y sesión. */
export function syncProfilePhotoByEmail(
  store: LocalStore,
  email?: string,
  photoUrl?: string,
): void {
  const normalized = email?.trim().toLowerCase();
  const cleanPhoto = photoUrl?.trim();
  if (!normalized || !cleanPhoto) return;

  const profileKey = `perfil-postulante.${normalized}`;
  const profile = store.read<PhotoOwner | null>(profileKey, null);
  if (profile && profile.photoUrl !== cleanPhoto) {
    store.write(profileKey, { ...profile, photoUrl: cleanPhoto }, false);
  }

  const candidates = store.read<PhotoOwner[]>('candidates', []);
  let candidatesChanged = false;
  const nextCandidates = candidates.map((c) => {
    if (c.email?.trim().toLowerCase() === normalized && c.photoUrl !== cleanPhoto) {
      candidatesChanged = true;
      return { ...c, photoUrl: cleanPhoto };
    }
    return c;
  });
  if (candidatesChanged) {
    store.write('candidates', nextCandidates, false);
  }

  const accounts = store.read<PhotoOwner[]>('accounts', []);
  let accountsChanged = false;
  const nextAccounts = accounts.map((a) => {
    if (a.email?.trim().toLowerCase() === normalized && a.photoUrl !== cleanPhoto) {
      accountsChanged = true;
      return { ...a, photoUrl: cleanPhoto };
    }
    return a;
  });
  if (accountsChanged) {
    store.write('accounts', nextAccounts, false);
  }

  try {
    const sessionKey = 'palmeras.login-rrhh.sesion';
    const raw = sessionStorage.getItem(sessionKey);
    if (raw) {
      const user = JSON.parse(raw) as PhotoOwner;
      if (user?.email?.trim().toLowerCase() === normalized && user.photoUrl !== cleanPhoto) {
        sessionStorage.setItem(sessionKey, JSON.stringify({ ...user, photoUrl: cleanPhoto }));
      }
    }
  } catch {
    /* La sesión es opcional al sincronizar la foto. */
  }
}
