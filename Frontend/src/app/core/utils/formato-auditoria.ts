const entidades: Record<string, [string, string]> = {
    usuarios: ['usuario', 'Gestión de usuarios'],
    trabajadores: ['trabajador', 'Gestión de usuarios'],
    postulantes: ['postulante', 'Postulaciones'],

    vacantes: ['vacante', 'Vacantes'],
    requisitos_vacantes: ['requisito de vacante', 'Vacantes'],

    postulaciones: ['postulación', 'Postulaciones'],
    entrevistas: ['entrevista', 'Entrevistas'],
    evaluaciones: ['evaluación', 'Evaluaciones'],

    examenes_medicos: [
        'examen médico',
        'Salud Ocupacional'
    ],

    resultados_medicos: [
        'resultado médico',
        'Salud Ocupacional'
    ],

    documentos: ['documento', 'Documentación'],

    roles: ['rol', 'Seguridad'],
    permisos: ['permiso', 'Seguridad'],
    roles_permisos: ['permiso de rol', 'Seguridad'],

    notificaciones: ['notificación', 'Notificaciones'],

    areas: ['área', 'Configuración'],
    sedes: ['sede', 'Configuración']
};

// =====================================================
// NORMALIZAR TEXTO
// =====================================================

function normalizar(texto: string): string {
    return (texto ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
}

// =====================================================
// IDENTIFICAR EVENTOS TÉCNICOS
// =====================================================

export function esEventoTecnico(
    accion: string,
    origen?: string | null
): boolean {

    const texto = normalizar(accion);
    const tipo = normalizar(origen ?? '');

    if (tipo === 'tecnico') {
        return true;
    }

    if (
        texto.includes(
            'actualizacion automatica del ultimo acceso'
        ) ||

        texto.includes(
            'sincronizacion automatica de acceso'
        )
    ) {
        return true;
    }

    // Registros técnicos históricos sin clasificación.
    return /^(insert|update|delete)\s+/i.test(
        texto
    );
}

// =====================================================
// FORMATEAR ACCIÓN
// =====================================================

export function formatearAccionAuditoria(
    accion: string
): string {

    const texto = accion?.trim() ||
        'Actividad registrada';

    const clave = normalizar(texto);

    // Restablecimiento de contraseña.
    if (
        /^(restablecio|restablecimiento|establecio)\s+(de\s+)?contrasena/
            .test(clave)
    ) {
        return 'Restablecimiento de contraseña';
    }

    // Cambio de contraseña propia.
    if (
        clave.includes('cambio de contrasena propia') ||
        clave.includes('cambio su contrasena')
    ) {
        return 'Cambio de contraseña personal';
    }

    // Creación de trabajador.
    if (
        clave.includes('creacion de cuenta de trabajador') ||
        /^(creo|registro)\s+(una\s+)?(cuenta de\s+)?trabajador/
            .test(clave)
    ) {
        return 'Creación de cuenta de trabajador';
    }

    // Actualización de información y fotografía.
    if (
        clave.includes(
            'actualizacion de informacion y fotografia'
        )
    ) {
        return 'Actualización de información y fotografía';
    }

    // Actualización de información.
    if (
        /^actualizacion de informacion (de|del) trabajador/
            .test(clave)
    ) {
        return 'Actualización de información del trabajador';
    }

    // Actualización de fotografía.
    if (
        clave.includes('actualizacion de fotografia')
    ) {
        return 'Actualización de fotografía de perfil';
    }

    // Reactivación de cuenta.
    if (
        /^(reactivo|reactivacion)\b/.test(clave)
    ) {
        return 'Reactivación de cuenta';
    }

    // Desactivación de cuenta.
    if (
        /^(desactivo|desactivacion)\b/.test(clave)
    ) {
        return 'Desactivación de cuenta';
    }

    // Operaciones técnicas genéricas.
    const coincidencia =
        /^(INSERT|UPDATE|DELETE)\s+(?:public\.)?([\w]+)$/i
            .exec(texto);

    if (coincidencia) {

        const nombres: Record<string, string> = {
            INSERT: 'Registro de',
            UPDATE: 'Actualización de',
            DELETE: 'Eliminación de'
        };

        const operacion =
            coincidencia[1].toUpperCase();

        const tabla =
            coincidencia[2].toLowerCase();

        const entidad =
            entidades[tabla]?.[0] ??
            tabla.replace(/_/g, ' ');

        return `${nombres[operacion]} ${entidad}`;
    }

    return texto;
}

// =====================================================
// FORMATEAR MÓDULO
// =====================================================

export function formatearModuloAuditoria(
    modulo: string
): string {

    const texto = modulo?.trim() || 'General';

    const clave = texto
        .toLowerCase()
        .replace(/^public\./, '');

    return entidades[clave]?.[1] ?? texto;
}

// =====================================================
// FORMATEAR RESPONSABLE
// =====================================================

export function formatearResponsableAuditoria(
    responsable: string
): string {

    const texto = responsable?.trim() || '';

    if (!texto) {
        return 'No identificado';
    }

    if (normalizar(texto) === 'admin') {
        return 'Administrador';
    }

    if (
        normalizar(texto) ===
        'sin responsable identificado'
    ) {
        return 'No identificado';
    }

    return texto;
}