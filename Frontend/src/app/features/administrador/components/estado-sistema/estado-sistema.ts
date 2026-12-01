import { Component, inject, signal, computed, OnInit, OnDestroy } from '@angular/core';
import { DatePipe } from '@angular/common';
import { EstadoSistemaRepository } from '../../repositories/estado-sistema.repository';
import { environment } from '../../../../../environments/environment';

type Estado = 'Sin verificar' | 'Verificando' | 'Operativo' | 'No comprobado';
interface Servicio { nombre: string; detalle: string; icono: string; estado: Estado; ms: number | null; }
@Component({ selector: 'app-estado-sistema', standalone: true, imports: [DatePipe], templateUrl: './estado-sistema.html', styleUrl: './estado-sistema.scss' })
export class EstadoSistema implements OnInit, OnDestroy {
  private readonly repo = inject(EstadoSistemaRepository);
  private destruido = false;
  readonly demo = environment.demoMode;
  readonly busy = signal(false);
  readonly ultima = signal<Date | null>(null);
  readonly servicios = signal<Servicio[]>([
    {nombre:'Base de datos',detalle:'PostgreSQL · RPC',icono:'db',estado:'Sin verificar',ms:null},
    {nombre:'Autenticación',detalle:'Supabase Auth · sesión',icono:'auth',estado:'Sin verificar',ms:null},
    {nombre:'Almacenamiento',detalle:'Storage · listado',icono:'storage',estado:'Sin verificar',ms:null},
    {nombre:'API de datos',detalle:'REST · consulta',icono:'api',estado:'Sin verificar',ms:null},
    {nombre:'Funciones del servidor',detalle:'Edge Functions · sin diagnóstico',icono:'edge',estado:'Sin verificar',ms:null},
  ]);
  readonly operativos = computed(() => this.servicios().filter(s=>s.estado==='Operativo').length);
  readonly latencia = computed(() => this.servicios()[3].ms);
  ngOnInit(): void { if (!this.demo) void this.verificar(); }
  ngOnDestroy(): void { this.destruido = true; }
  async verificar(): Promise<void> {
    if (this.busy() || this.demo || this.destruido) return;
    this.busy.set(true);
    try { await Promise.all([
      this.probar(0,()=>this.repo.baseDatos()), this.probar(1,()=>this.repo.autenticacion()),
      this.probar(2,()=>this.repo.almacenamiento()), this.probar(3,()=>this.repo.api())
    ]); if (!this.destruido) this.ultima.set(new Date()); }
    finally { if (!this.destruido) this.busy.set(false); }
  }
  private actualizar(i:number,estado:Estado,ms:number|null):void {
    if (!this.destruido) this.servicios.update(list=>list.map((s,j)=>i===j?{...s,estado,ms}:s));
  }
  private async probar(i:number,fn:()=>Promise<void>):Promise<void> {
    const inicio=performance.now(); this.actualizar(i,'Verificando',null);
    let timer: ReturnType<typeof setTimeout> | undefined;
    try { await Promise.race([fn(),new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new Error('Timeout')),8000);})]);
      this.actualizar(i,'Operativo',Math.round(performance.now()-inicio));
    } catch { this.actualizar(i,'No comprobado',null); }
    finally { if(timer!==undefined) clearTimeout(timer); }
  }
}
