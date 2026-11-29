import { Component } from '@angular/core';
import { Icon } from '../../../../shared/components/icono/icono';

@Component({
  selector: 'app-ayuda-postulante',
  styleUrl: '../../../recursos-humanos/pages/ayuda/ayuda.scss',
  imports: [Icon],
  template: `<div class="help-page">
    <header class="help-hero">
      <span class="help-hero-icon"><app-icon name="help" [size]="30" /></span>
      <div>
        <span class="eyebrow">CENTRO DE AYUDA · POSTULANTE</span>
        <h1>¿Cómo podemos ayudarte?</h1>
        <p>Encuentra respuestas rápidas para completar tu perfil y seguir tus postulaciones.</p>
      </div>
    </header>

    <section class="help-section" aria-labelledby="faq-title">
      <div class="section-heading">
        <div>
          <h2 id="faq-title">Preguntas frecuentes</h2>
          <p>Guía rápida sobre tu proceso de postulación en Clínica Las Palmeras.</p>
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
export class AyudaPostulante {
  questions = [
    [
      '¿Cómo completo mi información personal y CV?',
      'Ingresa a Información personal en el menú lateral, completa tus datos obligatorios y adjunta tu CV en formato PDF.',
    ],
    [
      '¿Cómo postulo a una vacante?',
      'Abre Vacantes, revisa los requisitos de la posición que te interesa y presiona Postular. Confirmarás el envío de tus datos guardados y CV antes de registrar tu postulación.',
    ],
    [
      '¿Cómo subo documentos adicionales en Preselección?',
      'Si tu postulación pasa a Preselección y RR. HH. solicita documentos para la vacante, verás la lista en Información personal para adjuntarlos en formato PDF.',
    ],
    [
      '¿Dónde veo mis entrevistas y evaluaciones médicas?',
      'En Mis entrevistas puedes consultar fechas, horarios, modalidad y enlaces o ubicaciones. En Mis evaluaciones verás la programación e indicaciones de Salud Ocupacional.',
    ],
    [
      '¿Cómo solicito actualizar mis datos personales?',
      'Desde la tarjeta de Información personal selecciona Solicitar edición de datos, elige los campos a modificar y envía tu solicitud para revisión.',
    ],
  ];
}
