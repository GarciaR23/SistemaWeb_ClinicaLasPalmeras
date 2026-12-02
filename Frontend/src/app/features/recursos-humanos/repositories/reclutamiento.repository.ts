import { inject, Injectable } from '@angular/core';
import { ClienteSupabase } from '../../../core/supabase/cliente-supabase';

@Injectable({ providedIn: 'root' })
export class ReclutamientoRepository {
    private sb = inject(ClienteSupabase);
    vacantes<T>() { return this.sb.vista<T>('vw_vacantes'); }
    async crearVacante(datos: unknown): Promise<number> {
        const payload = { ...(datos as Record<string, unknown>) };
        const imagen = payload['imageUrl'];
        delete payload['imageUrl'];
        if (typeof imagen === 'string' && imagen.trim()) {
            payload['imageUrl'] = await this.subirImagenVacante(imagen);
        }
        return this.sb.rpc<number>('fn_crear_vacante', { p_datos: payload });
    }
    private async subirImagenVacante(imagen: string): Promise<string> {
        const formato = imagen.match(/^data:image\/(jpeg|png|webp);base64,/);
        if (!formato) throw Error('Selecciona una imagen JPG, PNG o WebP válida.');
        const archivo = await (await fetch(imagen)).blob();
        if (archivo.size > 5 * 1024 * 1024) throw Error('La imagen no debe superar los 5 MB.');
        const extension = formato[1] === 'jpeg' ? 'jpg' : formato[1];
        const ruta = `vacantes/${crypto.randomUUID()}.${extension}`;
        const bucket = this.sb.db.storage.from('imagenes-vacantes');
        const { error } = await bucket.upload(ruta, archivo, { contentType: archivo.type, upsert: false });
        if (error) throw Error(`No se pudo subir la imagen: ${error.message}`);
        return bucket.getPublicUrl(ruta).data.publicUrl;
    }
    estadoVacante(id: number, status: string) { return this.sb.rpc('fn_estado_vacante', { p_id: id, p_estado: status }); }
    async candidatos<T>() {
        const { data } = await this.sb.db.auth.getSession();

        if (!data.session) return [] as T;

        const candidatos = await this.sb.rpc<
            Record<string, unknown>[]
        >('fn_postulaciones_visibles');

        const resultado = await Promise.all(
            candidatos.map(async (candidato) => {
                const cv = candidato['cv'] as {
                    name: string;
                    path?: string;
                    url?: string;
                    sizeBytes?: number;
                } | undefined;

                if (!cv?.path) {
                    return candidato;
                }

                const { data, error } = await this.sb.db.storage
                    .from('documentos-privados')
                    .createSignedUrl(cv.path, 600);

                if (error) {
                    console.error('Error al obtener el CV:', error);
                    return candidato;
                }

                return {
                    ...candidato,
                    cv: {
                        ...cv,
                        url: data.signedUrl,
                    },
                };
            })
        );

        return resultado as T;
    }
    postular<T>(datos: unknown) { return this.sb.rpc<T>('fn_postular', { p_datos: datos }); }
    estadoPostulacion(id: number, datos: unknown) { return this.sb.rpc('fn_estado_postulacion', { p_id: id, p_datos: datos }); }
    documentos(id: number, datos: unknown) { return this.sb.rpc('fn_documentos_postulacion', { p_id: id, p_datos: datos }); }
    revision<T>(id: number) { return this.sb.rpc<T>('fn_revision_final', { p_id: id }); }
    guardarRevision(id: number, datos: unknown) { return this.sb.rpc('fn_guardar_revision', { p_id: id, p_datos: datos }); }
    entrevistas<T>() { return this.sb.vista<T>('vw_entrevistas'); }
    programarEntrevista(datos: unknown) { return this.sb.rpc('fn_programar_entrevista', { p_datos: datos }); }
    evaluaciones<T>() { return this.sb.vista<T>('vw_evaluaciones'); }
    evaluar(id: number, datos: unknown) { return this.sb.rpc('fn_evaluar_entrevista', { p_id: id, p_datos: datos }); }
    dashboard<T>() { return this.sb.rpc<T>('fn_dashboard_rrhh'); }
}
