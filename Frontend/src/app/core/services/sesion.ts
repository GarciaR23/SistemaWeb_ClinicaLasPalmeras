import { AutenticacionRepository } from '../../features/autenticacion/repositories/autenticacion.repository';
import { ApiClient } from './cliente-api';
import { computed, inject, Injectable, signal } from '@angular/core';
import { LocalStore } from './almacenamiento-local';
import { Account, SessionUser, ROLE_HOME } from './modelos-sesion';
export { type Account, type SessionUser, type UserRole, ROLE_LABELS } from './modelos-sesion';
@Injectable({ providedIn: 'root' })
export class Session {
    private store = inject(LocalStore);
    private api = inject(ApiClient);
    private auth = inject(AutenticacionRepository);
    readonly user = signal<SessionUser | null>(null);
    readonly accounts = signal<Account[]>(this.store.read<Account[]>('perfiles', []));
    readonly role = computed(() => this.user()?.role);
    readonly demo = false;
    constructor() {
        try {
            const raw = sessionStorage.getItem('palmeras.login-rrhh.sesion');
            if (raw) {
                const value = JSON.parse(raw) as SessionUser;
                if (value.email && value.name && Object.hasOwn(ROLE_HOME, value.role)) this.user.set(value);
            }
        } catch {
            sessionStorage.removeItem('palmeras.login-rrhh.sesion');
        }
    }
    establish(user: SessionUser) {
        sessionStorage.setItem('palmeras.login-rrhh.sesion', JSON.stringify(user));
        this.user.set(user);
    }
    home() {
        return this.user()?.requiereCambioContrasena ? '/cambiar-contrasena' : this.user() ? ROLE_HOME[this.user()!.role] : '/iniciar-sesion';
    }
    async restore() { this.user.set(null); try {const account=await this.auth.restaurar(); if(account)this.establish(account); else sessionStorage.removeItem('palmeras.login-rrhh.sesion');} catch {this.logout();} }
    async loadAccounts() { }
    async updateAccount(data: Partial<Account>) {
        const user = this.user();
        if (!user) return;
        await this.api.request('/cuenta','PUT',data);
        const updated=await this.api.request<Account>('/cuenta');
        this.establish(updated);
    }
    logout() {
        sessionStorage.removeItem('palmeras.login-rrhh.sesion');
        sessionStorage.removeItem('palmeras_token');
        void this.auth.salir().catch(console.error);
        this.user.set(null);
    }
}
