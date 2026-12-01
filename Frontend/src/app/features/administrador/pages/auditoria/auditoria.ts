import { Component, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';

import {
  claveFecha,
  formatearFechaHora,
  iniciales,
} from '../../../../core/utils/formato';
import { Icon } from '../../../../shared/components/icono/icono';
import { ServicioAuditoria } from '../../services/servicio-auditoria';
import { RegistroAuditoria } from '../../models/registro-auditoria';

interface EventoAuditoria {
  registro: RegistroAuditoria;
  hora: string;
  icono: string;
  modulo: string;
  tono: string;
  iniciales: string;
}

interface GrupoAuditoria {
  dia: string;
  eventos: EventoAuditoria[];
}

interface ResumenModulo {
  nombre: string;
  clave: string;
  tono: string;
  total: number;
}

interface CalendarDay {
  key: string;
  day: number;
  currentMonth: boolean;
}

const SIN_FECHA = 'Sin fecha';

@Component({
  selector: 'app-auditoria',
  standalone: true,
  imports: [Icon, FormsModule],
  templateUrl: './auditoria.html',
  styleUrl: './auditoria.scss',
})
export class Auditoria implements OnInit {
  private readonly servicio = inject(ServicioAuditoria);

  registros: RegistroAuditoria[] = [];
  modulos: ResumenModulo[] = [];
  grupos: GrupoAuditoria[] = [];
  readonly weekdays = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

  moduloActivo = 'todos';
  responsableActivo = 'todos';
  periodoActivo: 'todos' | 'hoy' | 'anteriores' = 'todos';
  busqueda = '';
  filtrosAbiertos = false;
  page = 1;
  readonly pageSize = 5;

  fechaSeleccionada: string | null = claveFecha(new Date());
  displayedMonth = new Date(
    new Date().getFullYear(),
    new Date().getMonth(),
    1,
  );

  loading = true;
  error = '';

  get totalEventosVisibles(): number {
    return this.grupos.reduce((acc, g) => acc + g.eventos.length, 0);
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.totalEventosVisibles / this.pageSize));
  }

  get currentPage(): number {
    return Math.min(this.page, this.totalPages);
  }

  get pageNumbers(): number[] {
    return Array.from({ length: this.totalPages }, (_, i) => i + 1);
  }

  get pagedGrupos(): GrupoAuditoria[] {
    const start = (this.currentPage - 1) * this.pageSize;
    const end = start + this.pageSize;
    const result: GrupoAuditoria[] = [];
    let cursor = 0;

    for (const grupo of this.grupos) {
      const len = grupo.eventos.length;
      const groupStart = cursor;
      const groupEnd = cursor + len;
      cursor = groupEnd;

      if (groupEnd <= start || groupStart >= end) continue;

      const sliceStart = Math.max(0, start - groupStart);
      const sliceEnd = Math.min(len, end - groupStart);
      result.push({
        dia: grupo.dia,
        eventos: grupo.eventos.slice(sliceStart, sliceEnd),
      });
    }

    return result;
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

  get eventosHoy(): number {
    return this.grupos.find((g) => g.dia === 'Hoy')?.eventos.length ?? 0;
  }

  get ultimoResponsable(): string {
    return this.registros[0]?.responsable ?? '—';
  }

  get monthLabel(): string {
    const label = this.displayedMonth.toLocaleDateString('es-PE', {
      month: 'long',
      year: 'numeric',
    });
    return label.charAt(0).toUpperCase() + label.slice(1);
  }

  get eventDates(): Set<string> {
    const fechas = new Set<string>();
    for (const r of this.registros) {
      const key = this.claveDia(r);
      if (key) fechas.add(key);
    }
    return fechas;
  }

  get ultimaFechaConEventos(): string | null {
    const fechas = [...this.eventDates].sort((a, b) => b.localeCompare(a));
    return fechas[0] ?? null;
  }

  get calendarDays(): CalendarDay[] {
    const year = this.displayedMonth.getFullYear();
    const month = this.displayedMonth.getMonth();
    const first = new Date(year, month, 1);
    const offset = (first.getDay() + 6) % 7;
    const start = new Date(year, month, 1 - offset);

    return Array.from({ length: 42 }, (_, index) => {
      const current = new Date(start);
      current.setDate(start.getDate() + index);
      return {
        key: claveFecha(current),
        day: current.getDate(),
        currentMonth: current.getMonth() === month,
      };
    });
  }

  get tituloDia(): string {
    if (!this.fechaSeleccionada) return 'Historial completo de actividad';
    const texto = new Date(`${this.fechaSeleccionada}T00:00:00`).toLocaleDateString(
      'es-PE',
      { weekday: 'long', day: 'numeric', month: 'long' },
    );
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  }

  async ngOnInit(): Promise<void> {
    try {
      this.registros = await this.servicio.listar();
      this.modulos = this.resumirModulos(this.registros);
      const hoy = claveFecha(new Date());
      if (!this.eventDates.has(hoy) && this.ultimaFechaConEventos) {
        this.irAFecha(this.ultimaFechaConEventos);
      } else {
        this.agrupar();
      }
    } catch (error) {
      this.error =
        error instanceof Error
          ? error.message
          : 'No se pudo cargar la auditoría.';
    } finally {
      this.loading = false;
    }
  }

  changeMonth(delta: number): void {
    this.displayedMonth = new Date(
      this.displayedMonth.getFullYear(),
      this.displayedMonth.getMonth() + delta,
      1,
    );
  }

  selectDay(day: CalendarDay): void {
    this.fechaSeleccionada = day.key;
    this.page = 1;
    if (!day.currentMonth) {
      const parsed = new Date(`${day.key}T00:00:00`);
      this.displayedMonth = new Date(parsed.getFullYear(), parsed.getMonth(), 1);
    }
    this.agrupar();
  }

  irAFecha(fecha: string): void {
    this.fechaSeleccionada = fecha;
    this.page = 1;
    const parsed = new Date(`${fecha}T00:00:00`);
    this.displayedMonth = new Date(parsed.getFullYear(), parsed.getMonth(), 1);
    this.agrupar();
  }

  verTodosLosDias(): void {
    this.fechaSeleccionada = null;
    this.page = 1;
    this.agrupar();
  }

  isToday(key: string): boolean {
    return key === claveFecha(new Date());
  }

  get responsables(): string[] {
    return Array.from(
      new Set(this.registros.map((r) => r.responsable).filter(Boolean)),
    ).sort((a, b) => a.localeCompare(b, 'es'));
  }

  get filtrosActivosCount(): number {
    let count = 0;
    if (this.moduloActivo !== 'todos') count++;
    if (this.responsableActivo !== 'todos') count++;
    if (this.periodoActivo !== 'todos') count++;
    return count;
  }

  get hayFiltros(): boolean {
    return this.filtrosActivosCount > 0 || !!this.busqueda.trim();
  }

  limpiarFiltros(): void {
    this.busqueda = '';
    this.moduloActivo = 'todos';
    this.responsableActivo = 'todos';
    this.periodoActivo = 'todos';
    this.fechaSeleccionada = null;
    this.page = 1;
    this.agrupar();
  }

  filtrarPor(clave: string): void {
    this.moduloActivo = clave;
    this.page = 1;
    this.agrupar();
  }

  buscar(): void {
    this.page = 1;
    this.agrupar();
  }

  /** Clave estable de un módulo ("Salud Ocupacional" → "salud-ocupacional"). */
  clave(modulo: string): string {
    return (
      modulo
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim()
        .replace(/\s+/g, '-') || 'general'
    );
  }

  /** Color de cada módulo (mismas familias que Postulante). */
  tono(clave: string): string {
    const tonos: Record<string, string> = {
      postulaciones: 'azul',
      'salud-ocupacional': 'verde',
      seguridad: 'violeta',
      vacantes: 'celeste',
    };

    return tonos[clave] ?? 'gris';
  }

  private agrupar(): void {
    const query = this.busqueda
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();

    const visibles = this.registros.filter((registro) => {
      if (this.fechaSeleccionada) {
        const diaClave = this.claveDia(registro);
        if (diaClave !== this.fechaSeleccionada) return false;
      }

      const coincideModulo =
        this.moduloActivo === 'todos' ||
        this.clave(registro.modulo) === this.moduloActivo;
      if (!coincideModulo) return false;

      if (
        this.responsableActivo !== 'todos' &&
        registro.responsable !== this.responsableActivo
      ) {
        return false;
      }

      if (this.periodoActivo !== 'todos') {
        const { dia } = this.partesFecha(registro);
        if (this.periodoActivo === 'hoy' && dia !== 'Hoy') return false;
        if (this.periodoActivo === 'anteriores' && dia === 'Hoy') return false;
      }

      if (!query) return true;

      const texto = `${registro.accion} ${registro.responsable} ${registro.modulo} ${registro.afectado ?? ''} ${registro.accionOriginal ?? ''}`
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      return texto.includes(query);
    });

    const grupos: GrupoAuditoria[] = [];

    for (const registro of visibles) {
      const { dia, hora } = this.partesFecha(registro);
      let grupo = grupos.find((g) => g.dia === dia);

      if (!grupo) {
        grupo = { dia, eventos: [] };
        grupos.push(grupo);
      }

      grupo.eventos.push({
        registro,
        hora,
        icono: this.iconoAccion(registro.accion),
        modulo: this.clave(registro.modulo),
        tono: this.tono(this.clave(registro.modulo)),
        iniciales: iniciales(registro.responsable),
      });
    }

    this.grupos = grupos;
  }

  private resumirModulos(registros: RegistroAuditoria[]): ResumenModulo[] {
    const cuenta = new Map<string, ResumenModulo>();

    for (const registro of registros) {
      const clave = this.clave(registro.modulo);
      const actual = cuenta.get(clave);

      if (actual) actual.total += 1;
      else {
        cuenta.set(clave, {
          nombre: registro.modulo,
          clave,
          tono: this.tono(clave),
          total: 1,
        });
      }
    }

    return [...cuenta.values()].sort((a, b) => b.total - a.total);
  }

  /** Separa "Hoy · 09:42" en día ("Hoy") y hora ("09:42"). */
  private partesFecha(registro: RegistroAuditoria): {
    dia: string;
    hora: string;
  } {
    const texto =
      formatearFechaHora(registro.marca) ??
      formatearFechaHora(registro.fechaTexto);

    if (!texto) return { dia: SIN_FECHA, hora: registro.fechaTexto || '—' };

    const [dia, hora] = texto.split(' · ');

    return { dia, hora: hora ?? '' };
  }

  private claveDia(registro: RegistroAuditoria): string | null {
    const raw = registro.marca ?? registro.fechaTexto;
    if (raw === undefined || raw === null || raw === '') return null;
    const d = new Date(raw);
    return Number.isNaN(d.getTime()) ? null : claveFecha(d);
  }

  /** Ícono según el tipo de acción realizada. */
  private iconoAccion(accion: string): string {
    const texto = accion
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    if (/preselecc|aprob|contrat/.test(texto)) return 'check';
    if (/resultado|aptitud|medic/.test(texto)) return 'medical';
    if (/public|vacante/.test(texto)) return 'briefcase';
    if (/program|entrevista|examen|agenda/.test(texto)) return 'calendar';
    if (/permiso|cuenta|usuario|activ|cre[oó]/.test(texto)) return 'user';
    if (/configur|ajust/.test(texto)) return 'settings';

    return 'file';
  }
}
