import {inject, Injectable} from '@angular/core';
import {ClienteSupabase} from '../supabase/cliente-supabase';
@Injectable({providedIn:'root'}) export class CuentaRepository {
 private sb=inject(ClienteSupabase);
 cuenta<T>(){return this.sb.rpc<T>('fn_mi_cuenta');}
 guardar(datos:unknown){return this.sb.rpc('fn_guardar_cuenta',{p_datos:datos});}
 preferencias<T>(){return this.sb.rpc<T>('fn_mis_preferencias');}
 guardarPreferencias(datos:unknown){return this.sb.rpc('fn_guardar_preferencias',{p_datos:datos});}
 notificaciones<T>(){return this.sb.vista<T>('vw_notificaciones');}
 async marcar(id?:number){const q=this.sb.db.from('notificaciones').update({leida:true});return this.sb.resultado(id===undefined?q.eq('leida',false):q.eq('id',id));}
 async eliminar(id?:number){const q=this.sb.db.from('notificaciones').delete();return this.sb.resultado(id===undefined?q.gt('id',0):q.eq('id',id));}
}
