import {inject, Injectable} from '@angular/core';
import {ClienteSupabase} from '../../../core/supabase/cliente-supabase';

@Injectable({providedIn:'root'})
export class SaludOcupacionalRepository {
 private sb=inject(ClienteSupabase);
 citas<T>(){return this.sb.vista<T>('vw_examenes_medicos');}
 aptitudes<T>(){return this.sb.rpc<T>('fn_aptitudes_visibles');}
 programar(datos:unknown){return this.sb.rpc('fn_programar_examen',{p_datos:datos});}
 registrarAptitud(datos:unknown){return this.sb.rpc('fn_registrar_aptitud',{p_datos:datos});}
}
