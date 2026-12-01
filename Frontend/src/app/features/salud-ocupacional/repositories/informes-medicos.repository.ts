import { Injectable, inject } from '@angular/core';
import { ClienteSupabase } from '../../../core/supabase/cliente-supabase';
import { ApartadoResultado } from '../models/resultado-aptitud';

@Injectable({providedIn: 'root'})
export class InformesMedicosRepository {
  private readonly sb = inject(ClienteSupabase);
  private get bucket() { return this.sb.db.storage.from('informes-medicos'); }
  private carpeta(examenId: number): string {
    if (!Number.isSafeInteger(examenId) || examenId <= 0) throw Error('Examen inválido.');
    return `examenes/${examenId}`;
  }
  async leer(examenId: number): Promise<ApartadoResultado[] | null> {
    const carpeta = this.carpeta(examenId);
    const {data: lista, error: listadoError} = await this.bucket.list(carpeta, {search:'expediente.json', limit:10});
    if (listadoError) throw Error(listadoError.message);
    if (!lista?.some(x => x.name === 'expediente.json')) return null;
    const {data, error} = await this.bucket.download(`${carpeta}/expediente.json`);
    if (error || !data) throw Error(error?.message || 'No se pudo leer el expediente.');
    const contenido = JSON.parse(await data.text()) as {apartados: ApartadoResultado[]};
    if (!Array.isArray(contenido.apartados)) throw Error('Expediente inválido.');
    return contenido.apartados;
  }
  async validarPdf(file: Blob): Promise<void> {
    if (file.size < 5 || file.size > 10 * 1024 * 1024) throw Error('El PDF debe pesar como máximo 10 MB.');
    if (await file.slice(0,5).text() !== '%PDF-') throw Error('El archivo no es un PDF válido.');
  }
  async guardar(examenId: number, apartados: ApartadoResultado[]): Promise<ApartadoResultado[]> {
    const carpeta = this.carpeta(examenId);
    const nuevos: ApartadoResultado[] = [];
    const subidos: string[] = [];
    let publicando = false;
    try {
      for (const ap of apartados) {
        if (!/^apartado-[1-4]$/.test(ap.id)) throw Error('Apartado inválido.');
        const arch = ap.archivo;
        let archivo: ApartadoResultado['archivo'];
        if (arch?.localFile) {
          await this.validarPdf(arch.localFile);
          const path = `${carpeta}/${ap.id}-${crypto.randomUUID()}.pdf`;
          const {error} = await this.bucket.upload(path, arch.localFile, {contentType:'application/pdf', upsert:false, cacheControl:'0'});
          if (error) throw Error(error.message);
          subidos.push(path);
          archivo = {name:arch.name, sizeBytes:arch.localFile.size, path, url:''};
        } else if (arch?.path) {
          if (!arch.path.startsWith(carpeta + '/')) throw Error('Ruta de informe inválida.');
          archivo = {name:arch.name, sizeBytes:arch.sizeBytes, path:arch.path, url:''};
        } else if (arch) { throw Error('Vuelve a adjuntar el PDF original.'); }
        nuevos.push({id:ap.id, titulo:ap.titulo, comentario:ap.comentario, ...(archivo ? {archivo} : {})});
      }
      publicando = true;
      const manifest = new Blob([JSON.stringify({apartados:nuevos})], {type:'application/json'});
      const {error} = await this.bucket.upload(`${carpeta}/expediente.json`, manifest, {contentType:'application/json', upsert:true, cacheControl:'0'});
      if (error) throw Error(error.message);
      return nuevos;
    } catch (e) {
      // Do not delete on uncertain manifest commit; preserve evidence.
      if (!publicando && subidos.length) await this.bucket.remove(subidos).catch(() => undefined);
      throw e;
    }
  }
  async descargar(path: string): Promise<Blob> {
    if (!/^examenes\/\d+\/apartado-[1-4]-[a-f0-9-]+\.pdf$/i.test(path)) throw Error('Ruta de PDF inválida.');
    const {data,error} = await this.bucket.download(path);
    if (error || !data) throw Error(error?.message || 'PDF no disponible.');
    await this.validarPdf(data);
    return new Blob([data], {type:'application/pdf'});
  }
}
