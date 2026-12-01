import { VisorPdf } from '../../components/visor-pdf/visor-pdf';
import { Component, inject, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule, NgForm } from '@angular/forms';

import { Feedback } from '../../../../core/services/feedback';
import { fechaCorta } from '../../../../core/utils/formato';
import { AvatarPostulante } from '../../../../shared/components/avatar-postulante/avatar-postulante';
import { Icon } from '../../../../shared/components/icono/icono';
import { Modal } from '../../../../shared/components/modal/modal';
import {
  ApartadoResultado,
  CONCLUSIONES,
  Conclusion,
  FilaAptitud,
} from '../../models/resultado-aptitud';
import { ServicioSaludOcupacional } from '../../services/servicio-salud';

@Component({
  selector: 'app-resultados-aptitud',
  standalone: true,
  imports: [FormsModule, Icon, Modal, AvatarPostulante, VisorPdf],
  templateUrl: './resultados-aptitud.html',
  styleUrl: './resultados-aptitud.scss',
})
export class ResultadosAptitud implements OnInit {
  readonly servicio = inject(ServicioSaludOcupacional);
  private readonly router = inject(Router);
  private readonly feedback = inject(Feedback);

  readonly conclusiones = CONCLUSIONES;

  loading = true;
  saving = false;
  error = '';

  busqueda = '';
  conclusionFiltro = 'todas';
  sedeFiltro = 'todas';
  puestoFiltro = 'todos';
  filtrosAbiertos = false;
  pagePendientes = 1;
  pageRegistrados = 1;
  pageSize = 5;
  vista: 'pendientes' | 'registrados' = 'pendientes';

  get totalPendientes(): number {
    return this.servicio.resultados().filter(f => f.conclusion === null).length;
  }
  get totalRegistrados(): number {
    return this.servicio.resultados().filter(f => f.conclusion !== null).length;
  }
  get totalVista(): number {
    return this.vista === 'pendientes' ? this.pendientesFiltradas.length : this.registradosFiltradas.length;
  }
  cambiarVista(vista: 'pendientes' | 'registrados'): void {
    if (this.vista === vista) return;
    this.vista = vista;
    this.conclusionFiltro = 'todas';
    this.resetPages();
  }


  seleccion: FilaAptitud | null = null;
  detalle: FilaAptitud | null = null;
  detalleApartados: ApartadoResultado[] = [];
  formError = '';
  form: { conclusion: Conclusion; note: string } = {
    conclusion: 'Apto',
    note: '',
  };

  get puestos(): string[] {
    return Array.from(
      new Set(
        this.servicio
          .resultados()
          .map((f) => f.puesto)
          .filter(Boolean),
      ),
    ).sort();
  }

  get sedesFiltro(): string[] {
    return this.servicio.sedes.map((s) => s.name);
  }

  get filtradas(): FilaAptitud[] {
    const texto = this.normalizar(this.busqueda);

    return this.servicio.resultados().filter((fila) => {
      if (this.conclusionFiltro === 'Pendiente' && fila.conclusion !== null) {
        return false;
      }
      if (
        this.conclusionFiltro !== 'todas' &&
        this.conclusionFiltro !== 'Pendiente' &&
        fila.conclusion !== this.conclusionFiltro
      ) {
        return false;
      }
      if (this.sedeFiltro !== 'todas' && fila.sede !== this.sedeFiltro) {
        return false;
      }
      if (this.puestoFiltro !== 'todos' && fila.puesto !== this.puestoFiltro) {
        return false;
      }
      if (
        texto &&
        !this.normalizar(
          `${fila.nombre} ${fila.puesto} ${fila.sede} ${fila.conclusion ?? 'Pendiente'}`,
        ).includes(texto)
      ) {
        return false;
      }
      return true;
    });
  }

  get pendientesFiltradas(): FilaAptitud[] {
    return this.filtradas.filter((f) => f.conclusion === null);
  }

  get registradosFiltradas(): FilaAptitud[] {
    return this.filtradas.filter((f) => f.conclusion !== null);
  }

  get totalPagesPendientes(): number {
    return Math.max(1, Math.ceil(this.pendientesFiltradas.length / this.pageSize));
  }

  get currentPagePendientes(): number {
    return Math.min(this.pagePendientes, this.totalPagesPendientes);
  }

  get pagedPendientes(): FilaAptitud[] {
    const start = (this.currentPagePendientes - 1) * this.pageSize;
    return this.pendientesFiltradas.slice(start, start + this.pageSize);
  }

  get pageNumbersPendientes(): number[] {
    return Array.from({ length: this.totalPagesPendientes }, (_, i) => i + 1);
  }

  get totalPagesRegistrados(): number {
    return Math.max(1, Math.ceil(this.registradosFiltradas.length / this.pageSize));
  }

  get currentPageRegistrados(): number {
    return Math.min(this.pageRegistrados, this.totalPagesRegistrados);
  }

  get pagedRegistrados(): FilaAptitud[] {
    const start = (this.currentPageRegistrados - 1) * this.pageSize;
    return this.registradosFiltradas.slice(start, start + this.pageSize);
  }

  get pageNumbersRegistrados(): number[] {
    return Array.from({ length: this.totalPagesRegistrados }, (_, i) => i + 1);
  }

  get filtrosActivosCount(): number {
    let count = 0;
    if (this.conclusionFiltro !== 'todas') count++;
    if (this.sedeFiltro !== 'todas') count++;
    if (this.puestoFiltro !== 'todos') count++;
    return count;
  }

  get hayFiltros(): boolean {
    return this.filtrosActivosCount > 0 || !!this.busqueda.trim();
  }

  prevPendientes(): void {
    if (this.currentPagePendientes > 1) {
      this.pagePendientes = this.currentPagePendientes - 1;
    }
  }

  nextPendientes(): void {
    if (this.currentPagePendientes < this.totalPagesPendientes) {
      this.pagePendientes = this.currentPagePendientes + 1;
    }
  }

  goToPendientes(p: number): void {
    this.pagePendientes = p;
  }

  prevRegistrados(): void {
    if (this.currentPageRegistrados > 1) {
      this.pageRegistrados = this.currentPageRegistrados - 1;
    }
  }

  nextRegistrados(): void {
    if (this.currentPageRegistrados < this.totalPagesRegistrados) {
      this.pageRegistrados = this.currentPageRegistrados + 1;
    }
  }

  goToRegistrados(p: number): void {
    this.pageRegistrados = p;
  }

  resetPages(): void {
    this.pagePendientes = 1;
    this.pageRegistrados = 1;
  }

  limpiarFiltros(): void {
    this.busqueda = '';
    this.conclusionFiltro = 'todas';
    this.sedeFiltro = 'todas';
    this.puestoFiltro = 'todos';
    this.resetPages();
  }

  async ngOnInit(): Promise<void> {
    try {
      await this.servicio.cargar();
    } catch (error) {
      this.error = this.mensaje(error, 'No se pudieron cargar los resultados.');
    } finally {
      this.loading = false;
    }
  }

  fecha(fila: FilaAptitud): string {
    return fila.fecha ? fechaCorta(fila.fecha) : '—';
  }

  /** Color de la conclusión (mismas familias que Postulante); sin conclusión es «Pendiente». */
  tono(conclusion: string | null): string {
    if (!conclusion) return 'ambar';
    if (conclusion === 'Apto') return 'verde';

    return conclusion === 'No apto' ? 'rojo' : 'celeste';
  }

  detalleCargando = false;
  detalleError = '';
  repararInformes = false;
  detalleGuardando = false;
  async verDetalle(fila: FilaAptitud): Promise<void> {
    this.detalle = fila; this.detalleApartados = []; this.detalleError = ''; this.repararInformes=false;
    this.detalleCargando=true;
    try {
      const datos=await this.servicio.cargarApartados(fila.applicationId);
      if(this.detalle===fila) this.detalleApartados=datos;
    } catch(e) { if(this.detalle===fila) this.detalleError=this.mensaje(e,'No se pudo cargar el expediente.'); }
    finally {if(this.detalle===fila) this.detalleCargando=false;}
  }
  cerrarDetalle(): void {
    if(this.detalleGuardando) return;
    this.detalle=null; this.detalleApartados=[]; this.detalleError=''; this.repararInformes=false; this.detalleCargando=false;
  }
  get informesAlmacenados(): number { return this.detalleApartados.filter(a => !!a.archivo?.path).length; }
  get faltanInformes(): boolean { return this.detalleApartados.length===4 && this.detalleApartados.some(a=>!a.archivo); }
  async adjuntarHistorico(ap: ApartadoResultado, event: Event): Promise<void> {
    const input=event.target as HTMLInputElement; const file=input.files?.[0]; input.value='';
    if(!file || !this.repararInformes || this.detalleGuardando) return;
    this.detalleGuardando=true; this.detalleError='';
    try {await this.servicio.informes.validarPdf(file); ap.archivo={name:file.name,url:'',sizeBytes:file.size,localFile:file};}
    catch(e){this.detalleError=this.mensaje(e,'PDF inválido.');} finally{this.detalleGuardando=false;}
  }
  async guardarHistorico(): Promise<void> {
    if(!this.detalle || this.detalleGuardando || !this.repararInformes) return;
    if(this.detalleApartados.some(a=>!a.archivo || !a.comentario.trim())) {this.detalleError='Completa los informes y comentarios faltantes.';return;}
    this.detalleGuardando=true; this.detalleError='';
    try {this.detalleApartados=await this.servicio.persistirApartados(this.detalle.applicationId,this.detalleApartados);this.repararInformes=false;this.feedback.show('success','Expediente guardado','La conclusión registrada no fue modificada.');}
    catch(e){this.detalleError=this.mensaje(e,'No se pudieron guardar los informes.');}finally{this.detalleGuardando=false;}
  }

  abrir(fila: FilaAptitud): void {
    void this.router.navigate(['/salud-ocupacional/agenda'], {queryParams:{fecha:fila.fecha}});
  }

  cerrar(): void {
    if (this.saving) return;

    this.seleccion = null;
  }

  async guardar(formulario: NgForm): Promise<void> {
    if (this.saving || !this.seleccion) return;

    formulario.control.markAllAsTouched();
    this.formError = '';

    this.saving = true;

    try {
      const fila = this.seleccion;

      await this.servicio.registrarAptitud({
        applicationId: fila.applicationId,
        conclusion: this.form.conclusion,
        note: this.form.note,
      });

      this.seleccion = null;
      this.error = '';
      this.feedback.show(
        'success',
        'Aptitud registrada',
        `Se envió la conclusión "${this.form.conclusion}" para ${fila.nombre} a RR. HH.`,
      );
    } catch (error) {
      this.formError = this.mensaje(error, 'No se pudo registrar el resultado.');
      this.feedback.show('error', 'No se pudo registrar', this.formError);
    } finally {
      this.saving = false;
    }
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
