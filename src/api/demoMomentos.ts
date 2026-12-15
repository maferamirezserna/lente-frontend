// MODO DEMO de los 3 momentos: imita las rutas del backend (migración 006) con datos en memoria.
// No reemplaza a la API: en la aplicación real la calificación y la regla para avanzar las hace
// la base de datos. Aquí se imitan solo para poder ver y probar las pantallas sin servidor.
// En el demo un minuto dura 6 segundos, para probar el temporizador sin esperar 10 minutos.
import type { ClaveEjercicio, ContenidoRespuesta, EjercicioDocente, MomentoDocente, NivelIA, ParteDocente, TipoEjercicio } from './types'
import { MOMENTOS_BASE } from './momentosBase'

type Ruta = [string, RegExp, (m: RegExpMatchArray, body: any) => unknown]
interface EstudianteDemo { id: number; nombre: string; curso_id: number }

const SEG_POR_MINUTO = 6
const CALIFICABLES: TipoEjercicio[] = ['seleccion_unica', 'seleccion_multiple', 'ordenar', 'relacionar', 'completar_tabla']
const iso = () => new Date().toISOString()
const error = (status: number, mensaje: string) => Object.assign(new Error(mensaje), { status })
let sig = 9000

interface Respuesta {
  id: number; ejercicio_id: number; estudiante_id: number; intento: number; codigo: string; contenido: ContenidoRespuesta
  es_correcta: boolean | null; puntaje: number | null; segundos: number | null; corregida_por_docente: boolean
  estado_ia: string | null; nivel_ia: NivelIA | null; fortalezas_ia: string | null; aspectos_ia: string | null; pregunta_guia_ia: string | null
  recibida_en: string; lista_en?: number
}

let momentos: MomentoDocente[] = []
const habilitados: Record<string, boolean> = {}          // `${curso}-${numero}`
const progreso: Record<string, { iniciada: number; completada: number | null }> = {}   // `${estudiante}-${parte}`
const respuestas: Respuesta[] = []
const imagenes: Record<string, string> = {}              // nombre → imagen (data URL), solo en el demo
export const imagenDemo = (nombre: string) => imagenes[nombre] ?? ''

function cargarBase(): number[] {
  const cargados: number[] = []
  for (const m of MOMENTOS_BASE) {
    if (momentos.some((x) => x.numero === m.numero)) continue
    const id = sig++
    momentos.push({
      id, numero: m.numero, titulo: m.titulo, descripcion: m.descripcion, claves_pendientes: 0,
      partes: m.partes.map((p, i) => {
        const pid = sig++
        return { id: pid, momento_id: id, orden: i + 1, titulo: p.titulo, contenido: p.contenido, minutos_minimos: p.minutos_minimos,
          ejercicios: p.ejercicios.map((j, k) => ({ id: sig++, parte_id: pid, orden: k + 1, tipo: j.tipo, enunciado: j.enunciado,
            datos: JSON.parse(JSON.stringify(j.datos)), clave: j.clave ? JSON.parse(JSON.stringify(j.clave)) : null, clave_pendiente: false,
            retroalimentacion: j.retroalimentacion, criterios_ia: j.criterios_ia, max_intentos: j.max_intentos, respuestas: 0 })) }
      }),
    })
    cargados.push(m.numero)
  }
  return cargados
}
// El demo empieza con el contenido cargado y los momentos 1 y 2 habilitados en el curso 1
cargarBase()
habilitados['1-1'] = true
habilitados['1-2'] = true

const sinTildes = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

function calificar(tipo: TipoEjercicio, clave: ClaveEjercicio | null, c: ContenidoRespuesta): { es_correcta: boolean | null; puntaje: number | null } {
  const nada = { es_correcta: null, puntaje: null }
  if (!clave || !CALIFICABLES.includes(tipo)) return nada
  if (tipo === 'seleccion_unica') { if (!clave.opcion) return nada; const ok = c.opcion === clave.opcion; return { es_correcta: ok, puntaje: ok ? 1 : 0 } }
  if (tipo === 'seleccion_multiple') {
    const a = new Set(c.opciones || []), b = new Set(clave.opciones || [])
    if (!b.size) return nada
    const comunes = [...a].filter((x) => b.has(x)).length, union = new Set([...a, ...b]).size
    return { es_correcta: comunes === b.size && union === b.size, puntaje: union ? Math.round((comunes / union) * 100) / 100 : 0 }
  }
  if (tipo === 'ordenar' || tipo === 'relacionar') {
    const k = (tipo === 'ordenar' ? clave.orden : clave.pares) || [], r = (tipo === 'ordenar' ? c.orden : c.pares) || []
    if (!k.length) return nada
    const aciertos = k.filter((x, i) => r[i] === x).length
    return { es_correcta: aciertos === k.length, puntaje: Math.round((aciertos / k.length) * 100) / 100 }
  }
  let total = 0, ok = 0
  ;(clave.celdas || []).forEach((f, i) => (f || []).forEach((palabras, j) => {
    if (!palabras || !palabras.length) return
    total += 1
    const r = sinTildes(c.celdas?.[i]?.[j] || '')
    if (r.trim() && palabras.some((p) => sinTildes(p).trim() && r.includes(sinTildes(p).trim()))) ok += 1
  }))
  if (!total) return nada
  return { es_correcta: ok === total, puntaje: Math.round((ok / total) * 100) / 100 }
}

function partes(): ParteDocente[] { return momentos.flatMap((m) => m.partes) }
function ejercicios(): EjercicioDocente[] { return partes().flatMap((p) => p.ejercicios) }
function momentoDe(parteId: number) { return momentos.find((m) => m.partes.some((p) => p.id === parteId))! }
function listar(): MomentoDocente[] {
  for (const m of momentos) {
    m.partes.sort((a, b) => a.orden - b.orden)
    for (const p of m.partes) {
      p.ejercicios.sort((a, b) => a.orden - b.orden)
      for (const j of p.ejercicios) { j.clave_pendiente = CALIFICABLES.includes(j.tipo) && j.clave === null; j.respuestas = respuestas.filter((r) => r.ejercicio_id === j.id).length }
    }
    m.claves_pendientes = m.partes.reduce((s, p) => s + p.ejercicios.filter((j) => j.clave_pendiente).length, 0)
  }
  return [...momentos].sort((a, b) => a.numero - b.numero)
}
const habilitado = (curso: number, numero: number) => habilitados[`${curso}-${numero}`] ?? numero === 3
function restante(estudiante: number, p: ParteDocente) {
  const g = progreso[`${estudiante}-${p.id}`]
  if (!g) return 0
  return Math.max(0, Math.ceil((g.iniciada + (p.minutos_minimos || 0) * SEG_POR_MINUTO * 1000 - Date.now()) / 1000))
}
function avanzarIA(r: Respuesta) {
  if (r.estado_ia === 'pendiente' && r.lista_en && Date.now() > r.lista_en) {
    Object.assign(r, { estado_ia: 'lista', nivel_ia: 'en_proceso', fortalezas_ia: 'Explicas con tus palabras por qué conviene leer con cuidado.',
      aspectos_ia: 'Falta un ejemplo concreto que muestre la intención de quien escribe.', pregunta_guia_ia: '¿Qué ganaría quien escribió esa noticia si tú le creyeras sin dudar?',
      es_correcta: false, puntaje: 0.5 })
  }
}
function miRespuesta(r: Respuesta) {
  avanzarIA(r)
  const j = ejercicios().find((x) => x.id === r.ejercicio_id)!
  return { id: r.id, intento: r.intento, contenido: r.contenido, es_correcta: r.es_correcta, retroalimentacion: j.retroalimentacion,
    estado_ia: r.estado_ia, nivel_ia: r.nivel_ia, fortalezas_ia: r.fortalezas_ia, aspectos_ia: r.aspectos_ia, pregunta_guia_ia: r.pregunta_guia_ia }
}
function miParte(estudiante: number, parteId: number) {
  const m = momentoDe(parteId), p = m.partes.find((x) => x.id === parteId)!
  const g = progreso[`${estudiante}-${p.id}`]
  const ej = p.ejercicios.map((j) => {
    const propias = respuestas.filter((r) => r.ejercicio_id === j.id && r.estudiante_id === estudiante)
    return { id: j.id, orden: j.orden, tipo: j.tipo, enunciado: j.enunciado, datos: j.datos, max_intentos: j.max_intentos, intentos: propias.length,
      ultima: propias.length ? miRespuesta(propias[propias.length - 1]) : null }
  })
  const faltan = ej.filter((x) => x.tipo !== 'lectura' && !x.ultima).length
  const seg = restante(estudiante, p)
  const siguiente = m.partes.find((x) => x.orden === p.orden + 1)
  return { id: p.id, momento: m.numero, orden: p.orden, titulo: p.titulo, contenido: p.contenido, minutos_minimos: p.minutos_minimos,
    iniciada_en: new Date(g.iniciada).toISOString(), completada_en: g.completada ? new Date(g.completada).toISOString() : null, ahora: iso(),
    segundos_restantes: seg, faltan, puede_continuar: faltan === 0 && seg === 0, siguiente_parte_id: siguiente?.id ?? null, ejercicios: ej }
}

export function rutasMomentos(estudiantes: () => EstudianteDemo[], cursoDe: (estudiante: number) => number): Ruta[] {
  return [
    // ------------------------------------------------ docente: contenido
    ['GET', /^\/momentos$/, () => listar()],
    ['POST', /^\/momentos\/imagenes$/, (_m, b) => {
      const nombre = Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) => x.toString(16).padStart(2, '0')).join('') + '.jpg'
      imagenes[nombre] = b.datos_base64
      return { ruta: `/imagenes/subidas/${nombre}`, ancho: 0, alto: 0, bytes: b.datos_base64.length }
    }],
    ['POST', /^\/momentos\/cargar-base$/, () => { const c = cargarBase(); return { cargados: c, omitidos: [1, 2].filter((n) => !c.includes(n)) } }],
    ['POST', /^\/momentos$/, (_m, b) => { momentos.push({ id: sig++, numero: b.numero, titulo: b.titulo, descripcion: b.descripcion ?? null, partes: [], claves_pendientes: 0 }); return listar().find((x) => x.numero === b.numero) }],
    ['PATCH', /^\/momentos\/respuestas\/(\d+)$/, (m, b) => { const r = respuestas.find((x) => x.id === +m[1])!; Object.assign(r, { es_correcta: b.es_correcta, puntaje: b.puntaje ?? (b.es_correcta ? 1 : 0), corregida_por_docente: true }); return undefined }],
    ['PATCH', /^\/momentos\/(\d+)$/, (m, b) => { const x = momentos.find((y) => y.id === +m[1])!; Object.assign(x, b); return listar().find((y) => y.id === x.id) }],
    ['POST', /^\/momentos\/(\d+)\/partes$/, (m, b) => { const x = momentos.find((y) => y.id === +m[1])!; const p: ParteDocente = { id: sig++, momento_id: x.id, orden: x.partes.length + 1, titulo: b.titulo, contenido: b.contenido || '', minutos_minimos: b.minutos_minimos ?? 10, ejercicios: [] }; x.partes.push(p); return p }],
    ['PUT', /^\/momentos\/(\d+)\/orden$/, (m, b) => { const x = momentos.find((y) => y.id === +m[1])!; b.ids.forEach((id: number, i: number) => { x.partes.find((p) => p.id === id)!.orden = i + 1 }); return listar().find((y) => y.id === x.id) }],
    ['PATCH', /^\/partes\/(\d+)$/, (m, b) => { const p = partes().find((x) => x.id === +m[1])!; Object.assign(p, b); return p }],
    ['DELETE', /^\/partes\/(\d+)$/, (m) => {
      if (Object.keys(progreso).some((k) => k.endsWith(`-${m[1]}`))) throw error(409, 'Esta parte ya tiene estudiantes que la abrieron: edítala en vez de borrarla')
      const x = momentoDe(+m[1]); x.partes = x.partes.filter((p) => p.id !== +m[1]); x.partes.forEach((p, i) => { p.orden = i + 1 }); return undefined
    }],
    ['POST', /^\/partes\/(\d+)\/ejercicios$/, (m, b) => { const p = partes().find((x) => x.id === +m[1])!; const j: EjercicioDocente = { id: sig++, parte_id: p.id, orden: p.ejercicios.length + 1, tipo: b.tipo, enunciado: b.enunciado, datos: b.datos || {}, clave: b.clave ?? null, clave_pendiente: false, retroalimentacion: b.retroalimentacion ?? null, criterios_ia: b.criterios_ia ?? null, max_intentos: b.max_intentos ?? 2, respuestas: 0 }; p.ejercicios.push(j); return j }],
    ['PUT', /^\/partes\/(\d+)\/orden$/, (m, b) => { const p = partes().find((x) => x.id === +m[1])!; b.ids.forEach((id: number, i: number) => { p.ejercicios.find((j) => j.id === id)!.orden = i + 1 }); return p }],
    ['PATCH', /^\/ejercicios\/(\d+)$/, (m, b) => {
      const j = ejercicios().find((x) => x.id === +m[1])!
      Object.assign(j, b as Partial<EjercicioDocente>)
      if ('clave' in b) respuestas.filter((r) => r.ejercicio_id === j.id && !r.corregida_por_docente).forEach((r) => Object.assign(r, calificar(j.tipo, j.clave, r.contenido)))
      listar(); return j
    }],
    ['DELETE', /^\/ejercicios\/(\d+)$/, (m) => { const p = partes().find((x) => x.ejercicios.some((j) => j.id === +m[1]))!; p.ejercicios = p.ejercicios.filter((j) => j.id !== +m[1]); p.ejercicios.forEach((j, i) => { j.orden = i + 1 }); return undefined }],

    // ------------------------------------------------ docente: cursos y seguimiento
    ['GET', /^\/cursos\/(\d+)\/momentos\/seguimiento$/, (m) => estudiantes().filter((e) => e.curso_id === +m[1]).map((e) => ({
      estudiante_id: e.id, nombre: e.nombre,
      partes: listar().flatMap((x) => x.partes.map((p) => {
        const g = progreso[`${e.id}-${p.id}`]
        const propias = respuestas.filter((r) => r.estudiante_id === e.id && p.ejercicios.some((j) => j.id === r.ejercicio_id))
        return { parte_id: p.id, momento: x.numero, orden: p.orden, titulo: p.titulo,
          estado: g?.completada ? 'completada' : g ? 'en_curso' : 'sin_empezar',
          iniciada_en: g ? new Date(g.iniciada).toISOString() : null, completada_en: g?.completada ? new Date(g.completada).toISOString() : null,
          minutos: g?.completada ? Math.round(((g.completada - g.iniciada) / 60000) * 10) / 10 : null,
          ejercicios: p.ejercicios.filter((j) => j.tipo !== 'lectura').length, respondidos: new Set(propias.map((r) => r.ejercicio_id)).size,
          correctas: propias.filter((r) => r.intento === 1 && r.es_correcta).length, calificables: propias.filter((r) => r.intento === 1 && r.es_correcta !== null).length }
      })),
    }))],
    ['POST', /^\/estudiantes\/(\d+)\/momentos\/reiniciar$/, (m, b) => {
      const est = +m[1], x = momentoDe(b.parte_id), desde = x.partes.find((p) => p.id === b.parte_id)!.orden
      const ids = x.partes.filter((p) => p.orden >= desde).map((p) => p.id)
      let n = 0
      for (const id of ids) if (progreso[`${est}-${id}`]) { delete progreso[`${est}-${id}`]; n += 1 }
      const ejs = new Set(x.partes.filter((p) => ids.includes(p.id)).flatMap((p) => p.ejercicios.map((j) => j.id)))
      for (let i = respuestas.length - 1; i >= 0; i--) if (respuestas[i].estudiante_id === est && ejs.has(respuestas[i].ejercicio_id)) respuestas.splice(i, 1)
      return { partes_reiniciadas: n }
    }],
    ['GET', /^\/cursos\/(\d+)\/momentos$/, (m) => [1, 2, 3].map((n) => {
      const x = listar().find((y) => y.numero === n)
      return { numero: n, titulo: x?.titulo ?? (n === 1 ? 'Teoría' : n === 2 ? 'Practicar la teoría' : 'Análisis de la noticia real'),
        habilitado: habilitado(+m[1], n), tiene_contenido: n === 3 || !!x, partes: x?.partes.length ?? 0 }
    })],
    ['PUT', /^\/cursos\/(\d+)\/momentos\/(\d+)$/, (m, b) => {
      if (b.habilitado && +m[2] !== 3 && !momentos.some((x) => x.numero === +m[2])) throw error(409, 'Este momento todavía no tiene contenido: cárgalo o créalo antes de habilitarlo')
      habilitados[`${m[1]}-${m[2]}`] = !!b.habilitado
      return [1, 2, 3].map((n) => { const x = momentos.find((y) => y.numero === n); return { numero: n, titulo: x?.titulo ?? 'Análisis de la noticia real', habilitado: habilitado(+m[1], n), tiene_contenido: n === 3 || !!x, partes: x?.partes.length ?? 0 } })
    }],
    ['GET', /^\/estudiantes\/(\d+)\/momentos\/respuestas$/, (m) => respuestas.filter((r) => r.estudiante_id === +m[1]).map((r) => {
      avanzarIA(r)
      const j = ejercicios().find((x) => x.id === r.ejercicio_id)!, x = momentoDe(j.parte_id), p = x.partes.find((y) => y.id === j.parte_id)!
      return { ...r, momento: x.numero, parte: p.orden, parte_titulo: p.titulo, tipo: j.tipo, enunciado: j.enunciado }
    })],

    // ------------------------------------------------ estudiante
    ['GET', /^\/estudiantes\/yo\/momentos$/, () => {
      const est = 1, curso = cursoDe(est)
      const salida = listar().filter((x) => habilitado(curso, x.numero)).map((x) => {
        let anterior = true
        const ps = x.partes.map((p) => {
          const g = progreso[`${est}-${p.id}`]
          const estado = g?.completada ? 'completada' : g ? 'en_curso' : anterior ? 'disponible' : 'bloqueada'
          anterior = estado === 'completada'
          return { id: p.id, orden: p.orden, titulo: p.titulo, minutos_minimos: p.minutos_minimos, estado }
        })
        return { numero: x.numero, titulo: x.titulo, descripcion: x.descripcion, partes: ps, completado: ps.length > 0 && ps.every((p) => p.estado === 'completada') }
      })
      if (habilitado(curso, 3)) salida.push({ numero: 3, titulo: 'Análisis de la noticia real', descripcion: null, partes: [], completado: false })
      return salida
    }],
    ['GET', /^\/estudiantes\/yo\/partes\/(\d+)$/, (m) => {
      const est = 1, p = partes().find((x) => x.id === +m[1])
      if (!p) throw error(404, 'La parte no existe')
      const x = momentoDe(p.id)
      if (!habilitado(cursoDe(est), x.numero)) throw error(409, 'Este momento todavía no está habilitado. Espera a que tu profesor lo abra.')
      if (x.partes.some((q) => q.orden < p.orden && !progreso[`${est}-${q.id}`]?.completada)) throw error(409, 'Primero termina la parte anterior.')
      progreso[`${est}-${p.id}`] ??= { iniciada: Date.now(), completada: null }
      return miParte(est, p.id)
    }],
    ['POST', /^\/estudiantes\/yo\/ejercicios\/(\d+)\/respuestas$/, (m, b) => {
      const est = 1, j = ejercicios().find((x) => x.id === +m[1])!
      const previa = respuestas.find((r) => r.codigo === b.codigo_envio)
      if (previa) return miRespuesta(previa)
      const g = progreso[`${est}-${j.parte_id}`]
      if (!g) throw error(409, 'Primero abre esta parte.')
      if (g.completada) throw error(409, 'Esta parte ya está terminada: tus respuestas quedaron guardadas.')
      const hechos = respuestas.filter((r) => r.ejercicio_id === j.id && r.estudiante_id === est).length
      if (hechos >= j.max_intentos) throw error(409, `Ya usaste tus ${j.max_intentos} intentos en este ejercicio.`)
      const ia = j.tipo === 'abierta_ia'
      const r: Respuesta = { id: sig++, ejercicio_id: j.id, estudiante_id: est, intento: hechos + 1, codigo: b.codigo_envio, contenido: b.contenido,
        ...calificar(j.tipo, j.clave, b.contenido as ContenidoRespuesta), segundos: b.segundos ?? null, corregida_por_docente: false,
        estado_ia: ia ? 'pendiente' : null, nivel_ia: null, fortalezas_ia: null, aspectos_ia: null, pregunta_guia_ia: null, recibida_en: iso(),
        lista_en: ia ? Date.now() + 4000 : undefined }
      respuestas.push(r)
      return miRespuesta(r)
    }],
    ['GET', /^\/estudiantes\/yo\/respuestas\/(\d+)$/, (m) => miRespuesta(respuestas.find((r) => r.id === +m[1])!)],
    ['POST', /^\/estudiantes\/yo\/partes\/(\d+)\/completar$/, (m) => {
      const est = 1, p = partes().find((x) => x.id === +m[1])!, g = progreso[`${est}-${p.id}`]
      if (!g) throw error(409, 'Primero abre esta parte.')
      if (!g.completada) {
        const faltan = p.ejercicios.filter((j) => j.tipo !== 'lectura' && !respuestas.some((r) => r.ejercicio_id === j.id && r.estudiante_id === est)).length
        if (faltan) throw error(409, `Todavía te ${faltan === 1 ? 'falta 1 ejercicio' : `faltan ${faltan} ejercicios`} por responder.`)
        const seg = restante(est, p)
        if (seg > 0) throw error(409, `Aún no se cumple el tiempo de esta parte: faltan ${Math.ceil(seg / SEG_POR_MINUTO)} minutos (en el demo, ${seg} s).`)
        g.completada = Date.now()
      }
      return miParte(est, p.id)
    }],
  ]
}

