import {inject, Injectable} from '@angular/core';
import {ClienteSupabase} from '../../../core/supabase/cliente-supabase';

@Injectable({providedIn:'root'})
export class PerfilPostulanteRepository {
 private sb=inject(ClienteSupabase);
 perfil<T>(){return this.sb.rpc<T>('fn_mi_perfil');}
 async guardar(datos:unknown){const perfil={...(datos as Record<string,unknown>)};const cv=perfil['cv'] as {name:string;url:string;sizeBytes?:number}|undefined;
 if(cv?.url?.startsWith('data:')||cv?.url?.startsWith('blob:')){const {data,error}=await this.sb.db.auth.getUser();if(error||!data.user)throw Error('Inicia sesión');const archivo=await (await fetch(cv.url)).blob();if(archivo.type!=='application/pdf'||archivo.size>10*1024*1024)throw Error('CV PDF de hasta 10 MB');const ruta=data.user.id+'/'+crypto.randomUUID()+'.pdf';await this.sb.resultado(this.sb.db.storage.from('documentos-privados').upload(ruta,archivo,{contentType:'application/pdf'}));perfil['cv']={name:cv.name,path:ruta,sizeBytes:archivo.size};}else if(cv){delete perfil['cv'];}return this.sb.rpc('fn_guardar_perfil',{p_datos:perfil});}
 async obtenerUrl(ruta:string){const data=await this.sb.resultado<{signedUrl:string}>(this.sb.db.storage.from('documentos-privados').createSignedUrl(ruta,600));return data.signedUrl;}
 async perfilConCv<T>(){const p=await this.perfil<Record<string,unknown>>();const cv=p['cv'] as {path?:string;name:string}|undefined;if(cv?.path)p['cv']={...cv,url:await this.obtenerUrl(cv.path)};return p as T;}
}
