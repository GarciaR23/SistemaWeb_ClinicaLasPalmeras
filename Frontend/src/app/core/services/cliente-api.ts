// Adaptador temporal de contratos V2. No consume endpoints Java ni realiza HTTP manual.
// Los repositorios de dominio son el único acceso a Supabase.
import { inject, Injectable } from '@angular/core';
import { AutenticacionRepository } from '../../features/autenticacion/repositories/autenticacion.repository';
import { AdministracionRepository } from '../../features/administrador/repositories/administracion.repository';
import { ReclutamientoRepository } from '../../features/recursos-humanos/repositories/reclutamiento.repository';
import { PerfilPostulanteRepository } from '../../features/postulante/repositories/perfil-postulante.repository';
import { SaludOcupacionalRepository } from '../../features/salud-ocupacional/repositories/salud-ocupacional.repository';
import { CuentaRepository } from '../repositories/cuenta.repository';
@Injectable({providedIn:'root'}) export class ApiClient {
 private auth=inject(AutenticacionRepository); private admin=inject(AdministracionRepository); private rrhh=inject(ReclutamientoRepository); private perfil=inject(PerfilPostulanteRepository); private salud=inject(SaludOcupacionalRepository); private cuenta=inject(CuentaRepository);
 async request<T>(path:string,method='GET',body?:unknown):Promise<T>{
  const b=(body??{}) as Record<string,unknown>; let result:unknown; const id=Number(path.split('/')[2]);
  if(path==='/auth/login'&&method==='POST')result={account:await this.auth.ingresar(String(b['email']),String(b['password']))};
  else if(path==='/auth/register'&&method==='POST')result={account:await this.auth.registrar(String(b['name']),String(b['email']),String(b['password']))};
  else if(path==='/auth/me'||path==='/cuenta'&&method==='GET')result=await this.cuenta.cuenta();
  else if(path==='/cuenta'&&method==='PUT')result=await this.cuenta.guardar(b);
  else if(path==='/cuenta/preferencias')result=method==='GET'?await this.cuenta.preferencias():await this.cuenta.guardarPreferencias(b);
  else if(path==='/usuarios')result=method==='GET'?await this.admin.usuarios():await this.admin.crearUsuario(b);
  else if(/^\/usuarios\/\d+$/.test(path)&&method==='PATCH')result=await this.admin.estadoUsuario(id,Boolean(b['active']));
  else if(path==='/auditoria')result=await this.admin.auditoria();
  else if(path==='/administrador/resumen')result=await this.admin.resumen();
  else if(path==='/vacantes')result=method==='GET'?await this.rrhh.vacantes():await this.rrhh.crearVacante(b);
  else if(/^\/vacantes\/\d+$/.test(path)&&method==='PATCH')result=await this.rrhh.estadoVacante(id,String(b['status']));
  else if(path==='/state')result={candidates:await this.rrhh.candidatos(),vacancies:await this.rrhh.vacantes()};
  else if(path==='/postulantes'&&method==='POST')result=await this.rrhh.postular(b);
  else if(/^\/postulaciones\/\d+\/estado$/.test(path))result=await this.rrhh.estadoPostulacion(id,b);
  else if(/^\/postulaciones\/\d+\/documentos$/.test(path))result=await this.rrhh.documentos(id,b);
  else if(/^\/postulaciones\/\d+\/revision$/.test(path))result=method==='GET'?await this.rrhh.revision(id):await this.rrhh.guardarRevision(id,b);
  else if(path==='/entrevistas')result=method==='GET'?await this.rrhh.entrevistas():await this.rrhh.programarEntrevista(b);
  else if(path==='/evaluaciones-entrevista')result=await this.rrhh.evaluaciones();
  else if(/^\/postulaciones\/\d+\/evaluacion-entrevista$/.test(path))result=await this.rrhh.evaluar(id,b);
  else if(path==='/salud/citas')result=method==='GET'?await this.salud.citas():await this.salud.programar(b);
  else if(path==='/salud/aptitud')result=method==='GET'?await this.salud.aptitudes():await this.salud.registrarAptitud(b);
  else if(path==='/perfil')result=method==='GET'?await this.perfil.perfilConCv():await this.perfil.guardar(b);
  else if(path==='/notificaciones'&&method==='GET')result=await this.cuenta.notificaciones();
  else if(/^\/notificaciones(?:\/\d+)?$/.test(path)&&['PATCH','DELETE'].includes(method))result=method==='PATCH'?await this.cuenta.marcar(Number.isFinite(id)?id:undefined):await this.cuenta.eliminar(Number.isFinite(id)?id:undefined);
  else throw Error('Operación pendiente de migración a Supabase: '+method+' '+path);
  return result as T;
 }
 upload<T>(_path:string,_file:File):Promise<T>{return Promise.reject(Error('Carga genérica no habilitada; utiliza el repositorio de documentos privados.'));}
}
