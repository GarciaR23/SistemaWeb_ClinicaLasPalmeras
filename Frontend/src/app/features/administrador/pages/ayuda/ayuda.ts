import { Component } from '@angular/core';
import { Icon } from '../../../../shared/components/icono/icono';

@Component({
  selector: 'app-ayuda-administrador',
  standalone: true,
  styleUrl: './ayuda.scss',
  imports: [Icon],
  template: `<div class="help-page">
    <header class="help-hero">
      <span class="help-hero-icon"><app-icon name="help" [size]="30" /></span>
      <div>
        <span class="eyebrow">CENTRO DE AYUDA · ADMINISTRADOR</span>
        <h1>¿Cómo podemos ayudarte?</h1>
        <p>Encuentra respuestas rápidas para gestionar cuentas, accesos y auditoría.</p>
      </div>
    </header>

    <section class="help-section" aria-labelledby="faq-title">
      <div class="section-heading">
        <div>
          <h2 id="faq-title">Preguntas frecuentes</h2>
          <p>Respuestas sobre las tareas más comunes del área.</p>
        </div>
        <span class="question-count">{{ questions.length }} temas</span>
      </div>
      @for (item of questions; track item[0]) {
        <details class="faq-item">
          <summary>{{ item[0] }}</summary>
          <p>{{ item[1] }}</p>
        </details>
      }
    </section>
  </div>`,
})
export class AyudaAdministrador {
  questions: [string, string][] = [
    [
      '¿Cómo creo una cuenta de trabajador?',
      'Abre Gestión de usuarios, pulsa Crear usuario, selecciona la foto de perfil, completa el nombre y elige el rol autorizado.',
    ],
    [
      '¿Cómo activo o desactivo el acceso de un usuario?',
      'En Gestión de usuarios, ubica la tarjeta del usuario y pulsa Activar cuenta o Desactivar cuenta. No es posible desactivar tu propia cuenta en sesión.',
    ],
    [
      '¿Qué información muestra el módulo de Auditoría?',
      'Registra acciones administrativas, cambios de cuentas, publicaciones de vacantes y evaluaciones por módulo y fecha, sin exponer diagnósticos médicos.',
    ],
    [
      '¿Cómo cambio el tema oscuro o el alto contraste?',
      'Abre el menú de perfil en la esquina superior derecha, ingresa a Configuración y ajusta el Tema, Tamaño del texto o Alto contraste.',
    ],
    [
      '¿Qué significa demostración local?',
      'Permite revisar el frontend con datos de prueba en este navegador. La autenticación y los permisos reales se validarán al conectar el backend.',
    ],
  ];
}
