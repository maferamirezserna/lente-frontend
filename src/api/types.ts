// Tipos tomados de los esquemas del backend (mvega09/lente, app/schemas).
// Si la API cambia, actualizar aquí revisando /openapi.json.

export type Rol = 'administrador' | 'profesor' | 'estudiante'

export interface UsuarioSesion { id: number; rol: Rol | string; nombre: string; debe_cambiar_clave: boolean; estudiante_id?: number | null }

// El estudiante con su propia cuenta (GET /estudiantes/yo y /estudiantes/yo/actividades)
export interface MiPerfil {
  id: number; nombre: string; curso: string; grado: number | null; grado_texto: string; nivel_escolar: string
  puntos: number; nivel: number; racha: number; mejor_racha: number
}
export interface MiActividad {
  texto_id: number; titulo: string; fuente: string | null; tipo: string; activado_en: string
  estado: 'pendiente' | 'en_curso' | 'terminada'; actividad_id: number | null; bloqueada: boolean
  resultado: { macro: number | null; super: number; micro: number; puntos: number } | null   // macro vacío = idea sin revisar
}
export interface TokenSalida { access_token: string; token_type: string; usuario: UsuarioSesion }

export interface Curso { id: number; nombre: string; institucion: string | null; anio: number; activo: boolean; estudiantes: number }

export interface Estudiante {
  id: number; nombre: string; curso_id: number; curso: string; grado: number | null; grado_texto: string
  nivel_escolar: string; estado: string; puntos: number; nivel: number; racha: number; mejor_racha: number
  porcentaje_macro: number | null; porcentaje_super: number | null; porcentaje_micro: number | null
  usuario?: string | null   // usuario de su cuenta; null si aún no tiene
}

// Cuenta recién creada o restablecida: la clave se muestra UNA sola vez (el servidor solo guarda su cifrado).
export interface CuentaEstudiante { estudiante_id: number; nombre: string; usuario: string; clave_temporal: string }
export type EstudianteCreado = Estudiante & { cuenta: CuentaEstudiante }

// Carga masiva desde la plantilla: vista previa (confirmar=false) o resultado (confirmar=true).
export interface ResultadoCarga {
  validas: { fila: number; nombre: string; grado: number | null }[]
  omitidas: { fila: number; nombre: string | null; motivo: string }[]
  avisos: string[]
  creados: number
  credenciales: CuentaEstudiante[]
}

export type EstadoTexto = 'borrador' | 'preparando' | 'en_revision' | 'aprobado' | 'archivado'
export interface TextoResumen {
  id: number; tipo: string; titulo: string; fuente: string | null; nota: string | null; estado: EstadoTexto | string
  preparado_por_ia: boolean; aprobado_en: string | null; creado_en: string
}
export interface Pregunta { id: number; orden: number; pregunta: string; opciones: string[]; correcta: number; dificultad: number }
export interface Palabra { id: number; palabra: string; tipo: string; inicio: number; fin: number; explicacion: string | null }
export interface TextoDetalle extends TextoResumen {
  cuerpo: string | null; enlace: string | null; idea_principal: string | null; elementos_clave: string[]
  consejo_macro: string | null; consejo_super: string | null; consejo_micro: string | null
  preguntas: Pregunta[]; palabras: Palabra[]
}
export interface TextoEnCurso { id: number; titulo: string; tipo: string; fuente: string | null; activo: boolean; activado_en: string }

export type Paso = 'macro' | 'super' | 'micro' | 'resultado'
export interface PreguntaActividad { id: number; orden: number; pregunta: string; opciones: string[]; dificultad: number }
export interface ActividadVista {
  id: number; estudiante_id: number; estudiante: string; texto_id: number; titulo: string; cuerpo: string | null
  fuente: string | null; numero: number; estado: string; paso: Paso | string; grado: number | null; nivel_escolar: string
  instruccion: string; preguntas: PreguntaActividad[]; palabras_esperadas: number | null; iniciada_en: string
  ayuda?: Ayuda | null
}
// Fase 6: «¿Qué es esto?» del paso (teoría de Van Dijk adaptada al grado).
export interface Ayuda { titulo: string; que_es: string; preguntas: string[]; fuente: string }
export interface EstadoMacro {
  estado_ia: string; analizando: boolean; mensaje: string | null; veredicto: string | null; faltantes: string | null
  explicacion: string | null; cita: string | null; idea_principal: string | null
  puede_seguir?: boolean   // la revisión tarda más de 30 s: puede pasar al paso 2 sin ella
  sin_revisar?: boolean    // la IA no pudo revisarla: sin veredicto (se reintenta más tarde)
}
export interface ResultadoPregunta { pregunta_id: number; es_correcta: boolean; correcta: number; opcion_correcta: string }
export interface EstadoSuper { paso: string; resultados: ResultadoPregunta[]; faltan: number; consejo: string | null }
export type TipoPalabra = 'adjetivo' | 'verbo' | 'expresion'
export interface PalabraResultado { palabra: string; tipo?: string | null; explicacion?: string | null; tu_tipo?: string | null; tipo_correcto?: boolean | null }
export interface ResultadoActividad {
  actividad_id: number; titulo: string; puntos_ganados: number
  macro: { resultado: number | null; logrado: boolean; sin_revisar?: boolean; tu_respuesta: string; veredicto: string | null; faltantes: string | null; explicacion: string | null; cita: string | null; idea_principal: string | null }
  super: { resultado: number; logrado: boolean; preguntas: { orden: number; pregunta: string; tu_opcion: string; opcion_correcta: string; es_correcta: boolean }[]; explicacion: string | null }
  micro: { resultado: number; logrado: boolean; aciertos: PalabraResultado[]; omisiones: PalabraResultado[]; neutras_marcadas: PalabraResultado[]; explicacion: string | null; tipos_evaluados: number; tipos_correctos: number }
  recomendaciones: string[]; logros_nuevos: { nombre: string; descripcion: string }[]; instruccion: string
}

export interface Panel {
  curso_id: number; curso: string; estudiantes_activos: number; participaron: number; acierto_promedio: number | null
  puntos_del_curso: number; racha_mas_larga: number; clima: Record<string, number>; aviso_clima: string
  alertas_abiertas: number; avance_macro: number | null; avance_super: number | null; avance_micro: number | null
  destacados: { id: number; nombre: string; puntos: number; nivel: number; racha: number }[]
}
// Seguimiento de un estudiante (app/schemas/seguimiento.py)
export interface ActividadResumen { id: number; titulo: string; numero: number; estado: string; resultado_macro: number | null; resultado_super: number | null; resultado_micro: number | null; puntos_ganados: number; iniciada_en: string; terminada_en: string | null }
export interface LogroCatalogo { nombre: string; descripcion: string; regla: string; meta: number; ganado: boolean; ganado_en: string | null }
export interface Progreso {
  id: number; nombre: string; curso: string; grado_texto: string; nivel_escolar: string; puntos: number; nivel: number; nivel_nombre: string | null
  racha: number; mejor_racha: number; actividades_hechas: number; actividades_pendientes: number; preguntas_respondidas: number; correctas: number; incorrectas: number
  porcentaje_acierto: number | null; porcentaje_macro: number | null; porcentaje_super: number | null; porcentaje_micro: number | null
  animo: string | null; aviso_animo: string; pendientes: { texto_id: number; titulo: string }[]; logros_catalogo: LogroCatalogo[]
  logros: { nombre: string; descripcion: string; ganado_en: string }[]; evolucion: ActividadResumen[]
}
export interface Historial { actividad_id: number; titulo: string; fecha: string; nivel: string; pregunta: string; respuesta: string | null; respuesta_esperada: string | null; resultado: string | null; es_correcta: boolean | null }

// Administración (app/schemas/admin.py)
export interface ResumenAdmin { total_profesores: number; profesores_activos: number; total_estudiantes: number; estudiantes_activos: number }
export interface Profesor { id: number; nombre: string; usuario: string; activo: boolean; ultimo_ingreso: string | null; cursos: number; estudiantes: number }
export interface ProfesorCreado extends Profesor { clave_temporal: string | null }
export interface ClaveGenerada { clave_temporal: string | null }
export interface EstudianteAdmin extends Estudiante { profesor_id: number; profesor: string }

export interface Alerta {
  id: number; estudiante_id: number; estudiante: string; curso: string; motivo: string; atendida: boolean
  nota_profesor: string | null; creada_en: string; atendida_en: string | null; aviso: string
}
