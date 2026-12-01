import { Injectable, inject } from '@angular/core';
import { ClienteSupabase } from '../../../core/supabase/cliente-supabase';

@Injectable({ providedIn: 'root' })
export class EstadoSistemaRepository {
  private readonly sb = inject(ClienteSupabase);
  async baseDatos(): Promise<void> { await this.sb.rpc('fn_dashboard_administrador'); }
  async autenticacion(): Promise<void> {
    const { data, error } = await this.sb.db.auth.getUser();
    if (error || !data.user) throw new Error('No se pudo verificar la sesión');
  }
  async api(): Promise<void> {
    const { error } = await this.sb.db.from('vw_usuarios').select('id').limit(1);
    if (error) throw error;
  }
  async almacenamiento(): Promise<void> {
    const { error } = await this.sb.db.storage.from('imagenes-vacantes').list('', { limit: 1 });
    if (error) throw error;
  }
}
