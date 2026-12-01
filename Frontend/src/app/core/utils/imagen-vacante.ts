/** Imagen común para ambos roles cuando la vacante no tiene archivo propio. */
export function imagenPredeterminadaVacante(titulo: string, area: string): string {
  const texto = `${titulo} ${area}`.toLowerCase();
  if (texto.includes('enfermer')) return '/images/postulante/vacante-enfermeria.jpg';
  if (texto.includes('laboratorio')) return '/images/postulante/vacante-laboratorio.jpg';
  if (texto.includes('médic') || texto.includes('medic')) return '/images/postulante/vacante-medicina.jpg';
  return '/images/postulante/doctor-hero.jpg';
}
