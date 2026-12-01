import { Component, inject, OnDestroy, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EstadoSistema } from '../../components/estado-sistema/estado-sistema';

import { Session } from '../../../../core/services/sesion';
import { ROLE_LABELS, UserRole } from '../../../../core/services/modelos-sesion';
import { primerNombre } from '../../../../core/utils/formato';
import { Icon } from '../../../../shared/components/icono/icono';
import { environment } from '../../../../../environments/environment';
import {
  AccesoRapido,
  ResumenAdministrador,
} from '../../models/resumen-administrador';
import { ServicioResumenAdministrador } from '../../services/servicio-resumen';
import { ServicioUsuarios } from '../../services/servicio-usuarios';
import { ServicioAuditoria } from '../../services/servicio-auditoria';
import { RegistroAuditoria } from '../../models/registro-auditoria';

/** Foto del banner compartida con la ventana emergente de bienvenida de Administrador. */
const FOTO_BANNER =
  'https://images.unsplash.com/photo-1556761175-5973dc0f32e7?auto=format&fit=crop&w=1000&q=80';
const ILUSTRACION_BANNER = 'images/administrador/administracion-personal.svg';

export type AdminChartView = 'roles' | 'estado' | 'actividad';

export interface AdminChartItem {
  nombre: string;
  cantidad: number;
  porcentaje: number;
  color: string;
}

@Component({
  selector: 'app-inicio-administrador',
  standalone: true,
  imports: [RouterLink, Icon, EstadoSistema],
  templateUrl: './inicio-administrador.html',
  styleUrl: './inicio-administrador.scss',
})
export class InicioAdministrador implements OnInit, OnDestroy {
  private readonly servicio = inject(ServicioResumenAdministrador);
  private readonly usuariosServicio = inject(ServicioUsuarios);
  private readonly auditoriaServicio = inject(ServicioAuditoria);
  private readonly session = inject(Session);

  /** Primer nombre de la cuenta en sesión para el saludo del banner. */
  readonly nombre = primerNombre(this.session.user()?.name ?? '');

  /** Un color de icono por tarjeta y por acceso (mismas familias que Postulante). */
  readonly tonos = ['azul', 'celeste', 'verde', 'violeta'] as const;

  readonly circunferencia = 2 * Math.PI * 72;
  readonly coloresRoles = ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b'];

  chartView: AdminChartView = 'roles';
  rolSeleccionado = 0;
  ringProgress = 0;
  barsProgress = 0;
  private animFrameId = 0;
  private registrosAuditoria: RegistroAuditoria[] = [];

  /** Usa la foto si existe; si no, la ilustración incluida. */
  imagen = FOTO_BANNER;

  usarIlustracion(): void {
    if (this.imagen !== ILUSTRACION_BANNER) this.imagen = ILUSTRACION_BANNER;
  }

  readonly origenServicios = environment.demoMode
    ? 'Servicios de la demostración'
    : 'Servicios de la plataforma';

  readonly accesos: AccesoRapido[] = [
    {
      titulo: 'Gestionar usuarios',
      descripcion: 'Cuentas, roles y activación',
      ruta: '/administrador/usuarios',
      icono: 'user',
    },
    {
      titulo: 'Revisar auditoría',
      descripcion: 'Actividad reciente del sistema',
      ruta: '/administrador/auditoria',
      icono: 'file',
    },
    {
      titulo: 'Configuración general',
      descripcion: 'Institución y accesibilidad',
      ruta: '/administrador/configuracion',
      icono: 'settings',
    },
  ];

  resumen: ResumenAdministrador | null = null;
  loading = true;
  error = '';

  async ngOnInit(): Promise<void> {
    try {
      const [resumen, auditoria] = await Promise.all([
        this.servicio.obtenerResumen(),
        this.auditoriaServicio.listar().catch(() => [] as RegistroAuditoria[]),
      ]);
      this.resumen = resumen;
      this.registrosAuditoria = auditoria;
    } catch (error) {
      this.error =
        error instanceof Error
          ? error.message
          : 'No se pudo cargar el resumen.';
    } finally {
      this.loading = false;
      this.iniciarAnimacionGraficos();
    }
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.animFrameId);
  }

  get distribucionRoles(): AdminChartItem[] {
    const usuarios = this.usuariosServicio.usuarios();
    const total = Math.max(1, usuarios.length);
    const orden: UserRole[] = ['admin', 'rrhh', 'health', 'applicant'];

    return orden.map((rol, index) => {
      const cantidad = usuarios.filter((u) => u.role === rol).length;
      return {
        nombre: ROLE_LABELS[rol],
        cantidad,
        porcentaje: Math.round((cantidad / total) * 100),
        color: this.coloresRoles[index % this.coloresRoles.length],
      };
    });
  }

  get totalUsuarios(): number {
    return this.distribucionRoles.reduce((acc, item) => acc + item.cantidad, 0);
  }

  get rolActivo(): AdminChartItem {
    return (
      this.distribucionRoles[this.rolSeleccionado] ??
      this.distribucionRoles[0]
    );
  }

  get estadoCuentasGrafico(): AdminChartItem[] {
    const usuarios = this.usuariosServicio.usuarios();
    const total = Math.max(1, usuarios.length);
    const activos = usuarios.filter((u) => u.active).length;
    const inactivos = usuarios.length - activos;
    const conAcceso = usuarios.filter(
      (u) => u.lastAccess && u.lastAccess !== '—',
    ).length;

    return [
      {
        nombre: 'Cuentas activas',
        cantidad: activos,
        porcentaje: Math.round((activos / total) * 100),
        color: '#059669',
      },
      {
        nombre: 'Cuentas inactivas',
        cantidad: inactivos,
        porcentaje: Math.round((inactivos / total) * 100),
        color: '#64748b',
      },
      {
        nombre: 'Con acceso registrado',
        cantidad: conAcceso,
        porcentaje: Math.round((conAcceso / total) * 100),
        color: '#15467e',
      },
    ];
  }

  get actividadModulosGrafico(): AdminChartItem[] {
    const conteo = new Map<string, number>();
    for (const r of this.registrosAuditoria) {
      const mod = r.modulo || 'General';
      conteo.set(mod, (conteo.get(mod) ?? 0) + 1);
    }

    const entradas = [...conteo.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const max = Math.max(1, ...entradas.map(([, c]) => c));
    const colores = ['#6d28d9', '#15467e', '#0369a1', '#059669'];

    return entradas.map(([nombre, cantidad], idx) => ({
      nombre,
      cantidad,
      porcentaje: Math.round((cantidad / max) * 100),
      color: colores[idx % colores.length],
    }));
  }

  seleccionarRol(index: number): void {
    this.rolSeleccionado = index;
  }

  cambiarVistaGrafico(view: AdminChartView): void {
    if (this.chartView === view) return;
    this.chartView = view;
    this.iniciarAnimacionGraficos();
  }

  longitudSegmento(index: number): number {
    if (!this.totalUsuarios) return 0;
    const cantidad = this.distribucionRoles[index].cantidad;
    if (cantidad <= 0) return 0;

    const activos = this.distribucionRoles.filter((r) => r.cantidad > 0).length;
    const raw = (cantidad / this.totalUsuarios) * this.circunferencia;
    const gap = activos > 1 ? 8 : 0;

    return Math.max(4, raw - gap) * this.ringProgress;
  }

  desplazamientoSegmento(index: number): number {
    const acumulado = this.distribucionRoles
      .slice(0, index)
      .reduce((total, item) => total + item.cantidad, 0);
    return (
      -(acumulado / Math.max(1, this.totalUsuarios)) *
      this.circunferencia *
      this.ringProgress
    );
  }

  private iniciarAnimacionGraficos(): void {
    cancelAnimationFrame(this.animFrameId);
    const inicio = performance.now();
    const duracion = 650;

    const animar = (ahora: number) => {
      const progreso = Math.min(1, (ahora - inicio) / duracion);
      const ease = 1 - Math.pow(1 - progreso, 3);
      this.ringProgress = ease;
      this.barsProgress = ease;
      if (progreso < 1) {
        this.animFrameId = requestAnimationFrame(animar);
      }
    };

    this.animFrameId = requestAnimationFrame(animar);
  }
}
