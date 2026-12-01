import { AdministracionRepository } from '../repositories/administracion.repository';
import { inject, Injectable, signal } from '@angular/core';

import { ApiClient } from '../../../core/services/cliente-api';
import { LocalStore } from '../../../core/services/almacenamiento-local';
import { Account } from '../../../core/services/modelos-sesion';
import { ServicioAutenticacion } from '../../autenticacion/services/servicio-autenticacion';
import { environment } from '../../../../environments/environment';
import { NuevoUsuario, ResultadoCreacion } from '../models/usuario';

@Injectable({
  providedIn: 'root',
})
export class ServicioUsuarios {
  private readonly api = inject(ApiClient);
  private readonly auth = inject(ServicioAutenticacion);
  private readonly store = inject(LocalStore);

  private readonly repo=inject(AdministracionRepository);
  async restablecer(id: number): Promise<ResultadoCreacion> {
    const resultado = await this.repo.gestionarCuenta<ResultadoCreacion>({
      accion: 'restablecer', id,
    });
    if (!resultado?.account || resultado.account.id !== id ||
        typeof resultado.temporaryPassword !== 'string' ||
        !resultado.temporaryPassword.trim()) {
      throw new Error('El servidor no devolvió las nuevas credenciales completas. La contraseña podría haber cambiado. No repitas la operación hasta revisar el backend.');
    }
    this.usuarios.update(lista => lista.map(u => u.id === id
      ? { ...u, requiereCambioContrasena: true } : u));
    return resultado;
  }
  async editar(id:number,datos:NuevoUsuario):Promise<void>{await this.repo.gestionarCuenta({accion:'editar',id,name:datos.name,dni:datos.dni,phone:datos.phone,photoUrl:datos.photoUrl});await this.cargar();}
  readonly usuarios = signal<Account[]>([]);

  async cargar(): Promise<void> {
    this.usuarios.set(
      environment.demoMode
        ? this.auth.listarCuentas()
        : await this.api.request<Account[]>('/usuarios'),
    );
  }

  async crear(datos: NuevoUsuario): Promise<ResultadoCreacion> {
    if (!environment.demoMode) {
      const result = await this.api.request<ResultadoCreacion>(
        '/usuarios',
        'POST',
        datos,
      );

      try { await this.cargar(); }
      catch { this.usuarios.update(lista => [result.account, ...lista.filter(u => u.id !== result.account.id)]); }
      return result;
    }

    const resultado = this.auth.crearCuentaTrabajador(
      datos.name,
      datos.role,
      datos,
    );

    this.store.audit(
      `Creó la cuenta de ${resultado.account.name}`,
      'Seguridad',
    );

    await this.cargar();

    return resultado;
  }

  async cambiarEstado(usuario: Account, activo: boolean): Promise<void> {
    if (!environment.demoMode) {
      await this.api.request(`/usuarios/${usuario.id}`, 'PATCH', {
        active: activo,
      });

      await this.cargar();
      return;
    }

    this.auth.cambiarEstadoCuenta(usuario.email, activo);

    this.store.audit(
      `${activo ? 'Activó' : 'Desactivó'} la cuenta de ${usuario.name}`,
      'Seguridad',
    );

    await this.cargar();
  }
}
