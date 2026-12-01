import { inject, Injectable } from '@angular/core';

import {
  ApiClient
} from '../../../core/services/cliente-api';

import {
  LocalAudit,
  LocalStore
} from '../../../core/services/almacenamiento-local';

import {
  environment
} from '../../../../environments/environment';

import {
  crearAuditoriaDemostracion
} from '../models/auditoria-demostracion';

import {
  esEventoTecnico,
  formatearAccionAuditoria,
  formatearModuloAuditoria,
  formatearResponsableAuditoria
} from '../../../core/utils/formato-auditoria';

import {
  RegistroAuditoria
} from '../models/registro-auditoria';

@Injectable({
  providedIn: 'root'
})
export class ServicioAuditoria {

  private readonly api = inject(ApiClient);
  private readonly store = inject(LocalStore);

  // ===================================================
  // LISTAR AUDITORÍA FUNCIONAL
  // ===================================================

  async listar(): Promise<RegistroAuditoria[]> {

    let registros: RegistroAuditoria[];

    if (!environment.demoMode) {

      registros = await this.api.request<
        RegistroAuditoria[]
      >('/auditoria');

    } else {

      const locales = this.store
        .read<LocalAudit[]>('audit', [])
        .map<RegistroAuditoria>((entrada) => ({

          id: entrada.id,

          responsable:
            entrada.name || entrada.email,

          accion: entrada.action,

          modulo:
            entrada.module || 'General',

          marca:
            entrada.timestamp ?? null,

          fechaTexto: entrada.createdAt

        }));

      registros = [
        ...locales,
        ...crearAuditoriaDemostracion()
      ];
    }

    return this.formatear(registros);
  }

  // ===================================================
  // FILTRAR Y NORMALIZAR EVENTOS
  // ===================================================

  private formatear(
    registros: RegistroAuditoria[]
  ): RegistroAuditoria[] {

    return registros

      // Excluir registros técnicos del listado principal.
      .filter(registro => {

        const accionOriginal =
          registro.accionOriginal ??
          registro.accion;

        return !esEventoTecnico(
          accionOriginal,
          registro.origen
        );
      })

      // Normalizar la presentación.
      .map(registro => ({

        ...registro,

        accionOriginal:
          registro.accionOriginal ??
          registro.accion,

        accion:
          formatearAccionAuditoria(
            registro.accion
          ),

        modulo:
          formatearModuloAuditoria(
            registro.modulo
          ),

        responsable:
          formatearResponsableAuditoria(
            registro.responsable
          ),

        afectado:
          registro.afectado?.trim() || null

      }))

      // Ordenar del más reciente al más antiguo.
      .sort((a, b) =>

        (b.marca ?? 0) -
        (a.marca ?? 0) ||

        b.id - a.id

      );
  }
}