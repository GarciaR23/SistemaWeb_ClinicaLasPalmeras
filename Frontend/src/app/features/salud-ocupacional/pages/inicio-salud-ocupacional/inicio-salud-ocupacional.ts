import { Component, inject, OnDestroy, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Session } from '../../../../core/services/sesion';
import { primerNombre } from '../../../../core/utils/formato';
import { AvatarPostulante } from '../../../../shared/components/avatar-postulante/avatar-postulante';
import { Badge } from '../../../../shared/components/badge/badge';
import { Icon } from '../../../../shared/components/icono/icono';
import { CONCLUSIONES } from '../../models/resultado-aptitud';
import { ServicioSaludOcupacional } from '../../services/servicio-salud';

export type SaludChartViewMode = 'estados' | 'sedes' | 'aptitud';

export interface SaludChartItem {
  nombre: string;
  cantidad: number;
  porcentaje: number;
  color: string;
}

/** Foto del banner (opcional): public/images/salud-ocupacional/banner-salud.jpg */
const FOTO_BANNER = 'images/salud-ocupacional/banner-salud.jpg';
const ILUSTRACION_BANNER = 'images/salud-ocupacional/evaluacion-ocupacional.svg';

@Component({
  selector: 'app-inicio-salud-ocupacional',
  standalone: true,
  imports: [RouterLink, Badge, Icon, AvatarPostulante],
  templateUrl: './inicio-salud-ocupacional.html',
  styleUrl: './inicio-salud-ocupacional.scss',
})
export class InicioSaludOcupacional implements OnInit, OnDestroy {
  readonly servicio = inject(ServicioSaludOcupacional);
  private readonly session = inject(Session);

  /** «Bienvenido, Dr. Paredes.»: título y apellido de la cuenta en sesión. */
  readonly saludo = this.crearSaludo(this.session.user()?.name ?? '');

  /** Un color de icono por tarjeta (mismas familias que Postulante). */
  readonly tonos = ['azul', 'celeste', 'verde', 'violeta'] as const;

  /** Usa la foto si existe; si no, la ilustración incluida. */
  imagen = FOTO_BANNER;

  usarIlustracion(): void {
    if (this.imagen !== ILUSTRACION_BANNER) this.imagen = ILUSTRACION_BANNER;
  }

  loading = true;
  error = '';

  readonly circunferencia = 2 * Math.PI * 72;
  readonly coloresEstados = ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b'];
  estadoSeleccionado = 0;
  chartView: SaludChartViewMode = 'estados';
  ringProgress = 0;
  barsProgress = 0;
  private animFrameId = 0;

  async ngOnInit(): Promise<void> {
    try {
      await this.servicio.cargar();
    } catch (error) {
      this.error =
        error instanceof Error
          ? error.message
          : 'No se pudo cargar el resumen.';
    } finally {
      this.loading = false;
      this.animateChart();
    }
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.animFrameId);
  }

  get estadosGrafico(): { nombre: string; cantidad: number }[] {
    return this.servicio.indicadores().map((item) => ({
      nombre: item.titulo,
      cantidad: item.valor,
    }));
  }

  get totalEstados(): number {
    return this.estadosGrafico.reduce((acc, item) => acc + item.cantidad, 0);
  }

  get estadoActivo(): { nombre: string; cantidad: number } {
    return (
      this.estadosGrafico[this.estadoSeleccionado] ??
      this.estadosGrafico[0] ?? { nombre: 'Sin datos', cantidad: 0 }
    );
  }

  longitudSegmento(index: number): number {
    if (!this.totalEstados) return 0;
    const cantidad = this.estadosGrafico[index].cantidad;
    if (cantidad <= 0) return 0;

    const activos = this.estadosGrafico.filter((e) => e.cantidad > 0).length;
    const raw = (cantidad / this.totalEstados) * this.circunferencia;
    const gap = activos > 1 ? 8 : 0;

    return Math.max(4, raw - gap) * this.ringProgress;
  }

  desplazamientoSegmento(index: number): number {
    const acumulado = this.estadosGrafico
      .slice(0, index)
      .reduce((total, item) => total + item.cantidad, 0);
    return (
      -(acumulado / Math.max(1, this.totalEstados)) *
      this.circunferencia *
      this.ringProgress
    );
  }

  seleccionarEstado(index: number): void {
    this.estadoSeleccionado = index;
  }

  cambiarVistaGrafico(mode: SaludChartViewMode): void {
    if (this.chartView === mode) return;
    this.chartView = mode;
    this.animateChart();
  }

  get citasPorSede(): SaludChartItem[] {
    const counts = new Map<string, number>();
    for (const sede of this.servicio.sedes) {
      counts.set(sede.name, 0);
    }
    for (const cita of this.servicio.citas()) {
      const key = cita.site ?? cita.place ?? 'Otra sede';
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const entries = [...counts.entries()].sort((a, b) => b[1] - a[1]);
    const max = Math.max(1, ...entries.map(([, n]) => n));
    const palette = ['#143b48', '#267d76', '#3b82f6', '#10b981', '#8b5cf6'];

    return entries.map(([nombre, cantidad], i) => ({
      nombre,
      cantidad,
      porcentaje: Math.round((cantidad / max) * 100),
      color: palette[i % palette.length],
    }));
  }

  get aptitudesGrafico(): SaludChartItem[] {
    const list = this.servicio.aptitudes();
    const total = Math.max(1, list.length);
    const colors: Record<string, string> = {
      Apto: '#10b981',
      'Apto con restricciones': '#f59e0b',
      'No apto': '#ef4444',
    };

    return CONCLUSIONES.map((conclusion) => {
      const cantidad = list.filter((a) => a.conclusion === conclusion).length;
      return {
        nombre: conclusion,
        cantidad,
        porcentaje: list.length ? Math.round((cantidad / total) * 100) : 0,
        color: colors[conclusion] ?? '#267d76',
      };
    });
  }

  private animateChart(): void {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      this.ringProgress = 1;
      this.barsProgress = 1;
      return;
    }

    this.ringProgress = 0;
    this.barsProgress = 0;
    const duration = 650;
    const start = performance.now();

    const step = (now: number): void => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      this.ringProgress = eased;
      this.barsProgress = eased;
      if (t < 1) {
        this.animFrameId = requestAnimationFrame(step);
      }
    };

    cancelAnimationFrame(this.animFrameId);
    this.animFrameId = requestAnimationFrame(step);
  }


  private crearSaludo(nombre: string): string {
    const partes = nombre.trim().split(/\s+/).filter(Boolean);
    const titulo = /^(dr|dra)\.?$/i.exec(partes[0] ?? '');
    const bienvenida = titulo && /^dra/i.test(titulo[0]) ? 'Bienvenida' : 'Bienvenido';

    if (titulo && partes.length > 1) {
      return `${bienvenida}, ${partes[0]} ${partes[partes.length - 1]}.`;
    }

    const primero = primerNombre(nombre);

    return primero ? `${bienvenida}, ${primero}.` : `${bienvenida}.`;
  }
}
