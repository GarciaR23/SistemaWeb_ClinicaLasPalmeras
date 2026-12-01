import {inject, Injectable} from '@angular/core';
import type { Account } from '../../../core/services/modelos-sesion';
import {ClienteSupabase} from '../../../core/supabase/cliente-supabase';

@Injectable({providedIn:'root'})
export class AdministracionRepository {
 private sb=inject(ClienteSupabase);
 async usuarios():Promise<Account[]> {
  const filas=await this.sb.resultado<(Account & {photoPath?:string|null})[]>(this.sb.db.from('vw_usuarios').select('*').order('id',{ascending:false}));
  return Promise.all(filas.map(async ({photoPath,...cuenta})=>{
    if (!photoPath) return cuenta;
    const {data,error}=await this.sb.db.storage.from('fotos-usuarios').createSignedUrl(photoPath,3600);
    return {...cuenta,photoUrl:error?undefined:data?.signedUrl};
  }));
 }
 crearUsuario<T>(datos:unknown){return this.sb.resultado<T>(this.sb.db.functions.invoke('crear-trabajador',{body:datos as Record<string,unknown>}));}
 async gestionarCuenta<T>(datos:Record<string,unknown>):Promise<T>{const {data,error}=await this.sb.db.functions.invoke('gestionar-cuenta',{body:datos});if(error){let mensaje=error.message;try{const info=await error.context?.json();if(typeof info?.error==='string')mensaje=info.error;}catch{}throw Error(mensaje);}return data as T;}
 estadoUsuario(id:number,activo:boolean){return this.sb.rpc('fn_estado_usuario',{p_id:id,p_activo:activo});}
 auditoria<T>(){return this.sb.vista<T>('vw_auditoria');}
 resumen<T>(){return this.sb.rpc<T>('fn_dashboard_administrador');}
}
