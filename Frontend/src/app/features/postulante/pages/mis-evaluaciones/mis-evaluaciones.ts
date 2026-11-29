import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { EstadoVacio } from '../../components/estado-vacio/estado-vacio';
import { Icono } from '../../components/icono/icono';
import { ServicioEvaluaciones } from '../../services/servicio-evaluaciones';
import { Evaluacion } from '../../models/evaluacion';
import { Feedback } from '../../../../core/services/feedback';

@Component({
  selector: 'app-mis-evaluaciones',
  imports: [EstadoVacio, Icono],
  templateUrl: './mis-evaluaciones.html',
  styleUrl: './mis-evaluaciones.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MisEvaluaciones {
  private readonly servicio = inject(ServicioEvaluaciones);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly feedback = inject(Feedback);

  protected readonly evaluaciones = this.servicio.lista;

  protected readonly evaluacionPrincipal = computed(
    () => this.evaluaciones()[0] ?? null,
  );

  protected readonly sedePrincipal = computed(
    () => this.evaluacionPrincipal()?.sede.trim() ?? '',
  );

  protected readonly mapEmbedUrl = computed<SafeResourceUrl | null>(() => {
    const sede = this.sedePrincipal();
    if (!sede) return null;
    const query = encodeURIComponent(`Clínica Las Palmeras ${sede} Lima Perú`);
    return this.sanitizer.bypassSecurityTrustResourceUrl(
      `https://maps.google.com/maps?q=${query}&output=embed`,
    );
  });

  protected mapsLink(sede: string): string {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `Clínica Las Palmeras ${sede} Lima Perú`,
    )}`;
  }

  protected abrirComoLlegar(): void {
    const sede = this.sedePrincipal();
    if (!sede) return;
    window.open(this.mapsLink(sede), '_blank', 'noopener,noreferrer');
  }

  protected obtenerDia(fecha: string): string {
    return fecha.split('-')[2] || '—';
  }

  protected obtenerMes(fecha: string): string {
    const meses = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SET', 'OCT', 'NOV', 'DIC'];
    const m = parseInt(fecha.split('-')[1] || '0', 10);
    return meses[m - 1] || '—';
  }

  protected fechaLarga(fecha: string): string {
    if (!fecha) return 'Pendiente';
    const texto = new Date(`${fecha}T12:00:00`).toLocaleDateString('es-PE', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  }

  protected descargarOrden(ev: Evaluacion): void {
    if (ev.ordenUrl) {
      const link = document.createElement('a');
      link.href = ev.ordenUrl;
      link.download = `orden-medica-${ev.id}.pdf`;
      link.click();
      this.feedback.show(
        'success',
        'Orden médica descargada',
        'El documento autorizado se descargó correctamente.',
      );
      return;
    }

    this.feedback.show(
      'error',
      'Orden médica autorizada',
      'Orden médica aún no disponible para descarga.',
    );
  }
}
