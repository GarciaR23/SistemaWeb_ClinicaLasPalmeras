import { Component } from '@angular/core';
import { Icon } from '../../../../shared/components/icono/icono';

@Component({
  selector: 'app-ayuda-salud-ocupacional',
  standalone: true,
  styleUrl: '../../../recursos-humanos/pages/ayuda/ayuda.scss',
  imports: [Icon],
  template: `<div class="help-page">
    <header class="help-hero">
      <span class="help-hero-icon"><app-icon name="help" [size]="30" /></span>
      <div>
        <span class="eyebrow">CENTRO DE AYUDA · SALUD OCUPACIONAL</span>
        <h1>¿Cómo podemos ayudarte?</h1>
        <p>Encuentra respuestas rápidas para usar el portal de Salud Ocupacional.</p>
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
export class AyudaSaludOcupacional {
  questions = [
    [
      '¿Cómo programo una evaluación médica?',
      'Abre Solicitudes recibidas, ubica al postulante en la tabla de Nuevas solicitudes, pulsa Programar y elige la sede, fecha, hora disponible y recomendaciones.',
    ],
    [
      '¿Dónde consulto las citas programadas por sede?',
      'En Agenda de exámenes puedes seleccionar cualquier día en el calendario para ver las citas programadas, y hacer clic en las cards de sedes para ver su ubicación y fotografía.',
    ],
    [
      '¿Cómo registro la atención médica y los 4 informes PDF?',
      'En Agenda de exámenes, haz clic sobre la cita del postulante y selecciona Empezar atención. Adjunta el PDF y comentario de cada una de las 4 evaluaciones y envía la conclusión a RR. HH.',
    ],
    [
      '¿Qué sucede si un postulante no asiste a su cita?',
      'Al abrir el detalle de la cita en Agenda de exámenes, selecciona Inasistencia (botón rojo) e ingresa el motivo. La postulación finalizará y se notificará a RR. HH. y al postulante.',
    ],
    [
      '¿Para qué sirve la sección Resultados de aptitud?',
      'Permite consultar el historial de conclusiones ya enviadas a RR. HH. (con el resumen de los 4 apartados) y registrar rápidamente conclusiones que hayan quedado pendientes.',
    ],
    [
      '¿Qué información clínica ve Recursos Humanos?',
      'RR. HH. visualiza únicamente la conclusión autorizada (Apto, Apto con restricciones o No apto) y los apartados para su revisión administrativa, manteniendo la confidencialidad clínica.',
    ],
  ];
}
