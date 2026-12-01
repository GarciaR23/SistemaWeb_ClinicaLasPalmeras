import { Injectable } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { supabaseConfig } from '../../../environments/supabase.generated';
@Injectable({providedIn:'root'})
export class ClienteSupabase {
  private instancia?: SupabaseClient;
  get db(): SupabaseClient {
    if (!this.instancia) {
      if (!supabaseConfig.url || !supabaseConfig.key) throw Error('Configura .env antes de ejecutar Angular.');
      this.instancia = createClient(supabaseConfig.url, supabaseConfig.key, {auth:{persistSession:true,autoRefreshToken:true,storage:sessionStorage}});
    }
    return this.instancia;
  }
  async resultado<T>(consulta: PromiseLike<{data: unknown; error: {message:string}|null}>): Promise<T> {
    const {data,error}=await consulta;
    if(error) throw Error(error.message);
    return data as T;
  }
  rpc<T>(nombre:string, args:Record<string,unknown>={}):Promise<T>{return this.resultado<T>(this.db.rpc(nombre,args));}
  vista<T>(nombre:string):Promise<T>{return this.resultado<T>(this.db.from(nombre).select('*'));}
}
