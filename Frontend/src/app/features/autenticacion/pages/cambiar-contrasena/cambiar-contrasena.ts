import {Component, inject} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {Router} from '@angular/router';
import {Session} from '../../../../core/services/sesion';
import {ServicioAutenticacion} from '../../services/servicio-autenticacion';
@Component({selector:'app-cambiar-contrasena',standalone:true,imports:[FormsModule],templateUrl:'./cambiar-contrasena.html',styleUrl:'./cambiar-contrasena.scss'})
export class CambiarContrasena {
 readonly session=inject(Session); private auth=inject(ServicioAutenticacion);private router=inject(Router);
 actual='';nueva='';confirmar='';error='';busy=false;exito=false;
 async guardar(){if(this.busy)return;this.error='';if(!this.actual||this.nueva.length<12||this.nueva!==this.confirmar||this.nueva===this.actual){this.error='Introduce la contraseña actual y una nueva distinta de al menos 12 caracteres; confirma la nueva contraseña.';return;}this.busy=true;try{await this.auth.cambiarContrasena(this.actual,this.nueva);this.exito=true;}catch(e){this.error=e instanceof Error?e.message:'No se pudo cambiar la contraseña';}finally{this.actual='';this.nueva='';this.confirmar='';this.busy=false;}}
 salir(){if(this.session.user())this.session.logout();void this.router.navigateByUrl('/iniciar-sesion');}
 volver(){void this.router.navigateByUrl(this.session.home());}
}
