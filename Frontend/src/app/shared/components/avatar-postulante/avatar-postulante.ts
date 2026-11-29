import { Component, inject, Input } from '@angular/core';
import { ApplicantsService } from '../../../features/recursos-humanos/services/servicio-postulantes';

const FOTOS = [
  'https://images.unsplash.com/photo-1758691462651-611d730c5272?auto=format&fit=crop&w=160&h=160&q=78&crop=faces',
  'https://images.unsplash.com/photo-1758691463333-c79215e8bc3b?auto=format&fit=crop&w=160&h=160&q=78&crop=faces',
  'https://images.unsplash.com/photo-1758691461916-dc7894eb8f94?auto=format&fit=crop&w=160&h=160&q=78&crop=faces',
  'https://images.unsplash.com/photo-1758691462878-6edc3d3da1be?auto=format&fit=crop&w=160&h=160&q=78&crop=faces',
  'https://images.unsplash.com/photo-1758691462370-cef1774278cd?auto=format&fit=crop&w=160&h=160&q=78&crop=faces',
];

@Component({
  selector: 'app-avatar-postulante',
  standalone: true,
  templateUrl: './avatar-postulante.html',
  styleUrl: './avatar-postulante.scss',
  host: { '[class.avatar-postulante--small]': 'size === "small"', '[class.avatar-postulante--large]': 'size === "large"' },
})
export class AvatarPostulante {
  private readonly applicants = inject(ApplicantsService, { optional: true });

  @Input() id = 0;
  @Input() nombre = '';
  @Input() puesto = '';
  @Input() experiencia = '';
  @Input() ubicacion = '';
  @Input() fotoUrl?: string;
  @Input() size: 'small' | 'medium' | 'large' = 'medium';

  get foto(): string {
    if (this.fotoUrl?.trim()) return this.fotoUrl.trim();
    const candidatePhoto = this.applicants
      ?.candidates()
      .find((c) => c.id === this.id)?.photoUrl;
    if (candidatePhoto?.trim()) return candidatePhoto.trim();
    return FOTOS[Math.abs(this.id) % FOTOS.length];
  }

  fallback(event: Event): void {
    const image = event.currentTarget as HTMLImageElement;
    image.onerror = null;
    image.src = '/assets/avatar-placeholder.svg';
  }
}
