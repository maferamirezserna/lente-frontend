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

// Los 3 momentos (backend: app/schemas/momentos.py; migración 006)
export type TipoEjercicio = 'lectura' | 'seleccion_unica' | 'seleccion_multiple' | 'ordenar' | 'relacionar'
  | 'completar_tabla' | 'abierta_corta' | 'abierta_ia'
export type NivelIA = 'logrado' | 'en_proceso' | 'por_mejorar'
// datos (lo que ve el estudiante), clave (vacía = PENDIENTE) y contenido (lo que responde), según el tipo
export interface DatosEjercicio {
  texto?: string
  opciones?: string[]
  items?: string[]
  izquierda?: string[]; derecha?: string[]; titulo_izquierda?: string; titulo_derecha?: string
  columnas?: string[]; filas?: (string | null)[][]
}
export type ContenidoRespuesta = { opcion?: number; opciones?: number[]; orden?: number[]; pares?: number[]; celdas?: string[][]; texto?: string }
export interface ClaveEjercicio { opcion?: number; opciones?: number[]; orden?: number[]; pares?: number[]; celdas?: (string[] | null)[][] }

export interface EjercicioDocente {
  id: number; parte_id: number; orden: number; tipo: TipoEjercicio; enunciado: string; datos: DatosEjercicio
  clave: ClaveEjercicio | null; clave_pendiente: boolean; retroalimentacion: string | null; criterios_ia: string | null
  max_intentos: number; respuestas: number
}
export interface ParteDocente { id: number; momento_id: number; orden: number; titulo: string; contenido: string; minutos_minimos: number | null; ejercicios: EjercicioDocente[] }
export interface MomentoDocente { id: number; numero: number; titulo: string; descripcion: string | null; partes: ParteDocente[]; claves_pendientes: number }
export interface MomentoDelCurso { numero: number; titulo: string; habilitado: boolean; tiene_contenido: boolean; partes: number }
export interface AvanceParte {
  parte_id: number; momento: number; orden: number; titulo: string; estado: 'sin_empezar' | 'en_curso' | 'completada'
  iniciada_en: string | null; completada_en: string | null; minutos: number | null
  ejercicios: number; respondidos: number; correctas: number; calificables: number
}
export interface SeguimientoEstudiante { estudiante_id: number; nombre: string; partes: AvanceParte[] }
export interface Reiniciado { partes_reiniciadas: number }
export interface RespuestaDocente {
  id: number; ejercicio_id: number; momento: number; parte: number; parte_titulo: string; tipo: TipoEjercicio; enunciado: string
  intento: number; contenido: ContenidoRespuesta; es_correcta: boolean | null; puntaje: number | null; segundos: number | null
  corregida_por_docente: boolean; estado_ia: string | null; nivel_ia: NivelIA | null; fortalezas_ia: string | null
  aspectos_ia: string | null; pregunta_guia_ia: string | null; recibida_en: string
}

export interface MiParteResumen { id: number; orden: number; titulo: string; minutos_minimos: number | null; estado: 'bloqueada' | 'disponible' | 'en_curso' | 'completada' }
export interface MiMomento { numero: number; titulo: string; descripcion: string | null; partes: MiParteResumen[]; completado: boolean }
export interface MiRespuesta {
  id: number; intento: number; contenido: ContenidoRespuesta; es_correcta: boolean | null; retroalimentacion: string | null
  estado_ia: string | null; nivel_ia: NivelIA | null; fortalezas_ia: string | null; aspectos_ia: string | null; pregunta_guia_ia: string | null
}
export interface EjercicioEstudiante { id: number; orden: number; tipo: TipoEjercicio; enunciado: string; datos: DatosEjercicio; max_intentos: number; intentos: number; ultima: MiRespuesta | null }
export interface MiParte {
  id: number; momento: number; orden: number; titulo: string; contenido: string; minutos_minimos: number | null
  iniciada_en: string; completada_en: string | null; ahora: string; segundos_restantes: number; faltan: number
  puede_continuar: boolean; siguiente_parte_id: number | null; ejercicios: EjercicioEstudiante[]
}
