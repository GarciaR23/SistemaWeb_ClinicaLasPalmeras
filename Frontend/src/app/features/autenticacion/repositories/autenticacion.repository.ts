import {inject, Injectable} from '@angular/core';
import {ClienteSupabase} from '../../../core/supabase/cliente-supabase';
import type { Account } from '../../../core/services/modelos-sesion';
@Injectable({providedIn:'root'})
export class AutenticacionRepository {
 private sb=inject(ClienteSupabase);
 async ingresar(email:string,password:string) {const {error}=await this.sb.db.auth.signInWithPassword({email,password}); if(error)throw Error(error.message); return this.cuenta();}
 async registrar(name:string,email:string,password:string){const {data,error}=await this.sb.db.auth.signUp({email,password,options:{data:{nombre:name}}});if(error)throw Error(error.message);if(!data.session)throw Error('Confirma tu correo y luego inicia sesión.');return this.cuenta();}
 async cuenta(){try{return await this.sb.rpc<Account>('fn_mi_cuenta');}catch(e){await this.sb.db.auth.signOut();throw e;}}
 async restaurar(){const {data,error}=await this.sb.db.auth.getSession();if(error||!data.session)return null;return this.cuenta();}
 async cambiarContrasena(actual:string,nueva:string){const {error}=await this.sb.db.functions.invoke('gestionar-cuenta',{body:{accion:'cambiar-propia',actual,nueva}});if(error){let mensaje=error.message;try{const info=await error.context?.json();if(typeof info?.error==='string')mensaje=info.error;}catch{}throw Error(mensaje);}}
 async salir(){const {error}=await this.sb.db.auth.signOut();if(error)throw Error(error.message);}
}
