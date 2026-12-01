import { Component, Input, OnDestroy, OnChanges, inject } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ApartadoResultado } from '../../models/resultado-aptitud';
import { InformesMedicosRepository } from '../../repositories/informes-medicos.repository';
@Component({selector:'app-visor-pdf', standalone:true, templateUrl:'./visor-pdf.html', styleUrl:'./visor-pdf.scss'})
export class VisorPdf implements OnChanges, OnDestroy {
  @Input() archivo?: ApartadoResultado['archivo'];
  private readonly repo=inject(InformesMedicosRepository);
  private readonly sanitizer=inject(DomSanitizer);
  private objectUrl='';
  private generation=0;
  vista: SafeResourceUrl | null=null;
  error=''; cargando=false;
  async abrir(): Promise<void> {
    if (this.vista) { this.cerrar(); return; }
    if (this.cargando || !this.archivo) return;
    const generation=++this.generation;
    this.error=''; this.cargando=true;
    try {
      const arch=this.archivo;
      const blob=arch.localFile ?? (arch.path ? await this.repo.descargar(arch.path) : null);
      if (!blob) throw Error('No se dispone del PDF original.');
      await this.repo.validarPdf(blob);
      if (generation!==this.generation) return;
      this.objectUrl=URL.createObjectURL(new Blob([blob],{type:'application/pdf'}));
      this.vista=this.sanitizer.bypassSecurityTrustResourceUrl(this.objectUrl);
    } catch(e) { if(generation===this.generation) this.error=e instanceof Error?e.message:'No se pudo abrir el PDF.'; }
    finally { if(generation===this.generation) this.cargando=false; }
  }
  cerrar():void { ++this.generation; if(this.objectUrl) URL.revokeObjectURL(this.objectUrl); this.objectUrl=''; this.vista=null; this.cargando=false; this.error=''; }
  ngOnChanges():void { this.cerrar(); }
  ngOnDestroy():void { this.cerrar(); }
}
