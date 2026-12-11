import { useState } from 'react'
import { api } from '../api/client'
import type { RespuestaDocente } from '../api/types'
import { Cargando, ErrorCaja, useDatos } from './ui'

// Respuestas de un estudiante en los momentos 1 y 2 (pantalla de Progreso del docente): cada
// intento con su calificación y, en las abiertas, la retroalimentación de la IA. El docente puede
// corregir a mano (por ejemplo, una tabla que las palabras clave no reconocieron).

const TIPOS: Record<string, string> = {
  seleccion_unica: 'Selección única', seleccion_multiple: 'Selección múltiple', ordenar: 'Ordenar',
  relacionar: 'Relacionar', completar_tabla: 'Tabla', abierta_corta: 'Abierta corta', abierta_ia: 'Abierta con IA',
}
const NIVEL: Record<string, string> = { logrado: 'Logrado', en_proceso: 'En proceso', por_mejorar: 'Por mejorar' }

function contenido(r: RespuestaDocente): string {
  const c = r.contenido
  if (c.texto) return c.texto
  if (c.opcion) return `Opción ${'ABCDEFGHIJ'[c.opcion - 1]}`
  if (c.opciones) return `Opciones ${c.opciones.map((n) => 'ABCDEFGHIJ'[n - 1]).join(', ')}`
  if (c.orden) return `Orden: ${c.orden.join(' → ')}`
  if (c.pares) return c.pares.map((p, i) => `${i + 1}-${'ABCDEFGHIJ'[p - 1] ?? '?'}`).join(', ')
  if (c.celdas) return c.celdas.map((f) => f.filter(Boolean).join(' | ')).filter(Boolean).join(' · ')
  return '—'
}

export function RespuestasMomentos({ estudianteId }: { estudianteId: number | string }) {
  const lista = useDatos(() => api.get<RespuestaDocente[]>(`/estudiantes/${estudianteId}/momentos/respuestas`), [estudianteId])
  const [error, setError] = useState<unknown>(null)
  async function corregir(r: RespuestaDocente, ok: boolean) {
    setError(null)
    try { await api.patch(`/momentos/respuestas/${r.id}`, { es_correcta: ok }); lista.recargar() } catch (e) { setError(e) }
  }
  if (lista.cargando) return <Cargando texto="Cargando respuestas de los momentos" />
  if (!lista.datos?.length) return null
  return (
    <section className="card" style={{ borderRadius: 22, padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h2 style={{ margin: 0, fontWeight: 900, fontSize: 21 }}>Momentos 1 y 2: respuestas</h2>
      <ErrorCaja error={error || lista.error} />
      {lista.datos.map((r) => (
        <div key={r.id} style={{ padding: '12px 14px', borderRadius: 16, background: '#F8FAFC', border: '2px solid #EEF0F3', display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', fontSize: 12.5, fontWeight: 800, color: 'var(--gris)' }}>
            <span className="chip" style={{ background: 'var(--cobalto)', color: '#FFFFFF' }}>M{r.momento} · P{r.parte}</span>
            <span>{TIPOS[r.tipo] || r.tipo}</span><span>· intento {r.intento}</span>{r.segundos != null && <span>· {r.segundos} s</span>}
            <span style={{ marginLeft: 'auto' }}>
              {r.tipo === 'abierta_ia' ? (r.nivel_ia ? NIVEL[r.nivel_ia] : r.estado_ia === 'fallida' ? 'Sin revisar' : 'IA revisando')
                : r.es_correcta === null ? (r.tipo === 'abierta_corta' ? 'Sin calificar' : 'Clave pendiente') : r.es_correcta ? '✓ Correcta' : '✕ Incorrecta'}
              {r.corregida_por_docente && ' (corregida por ti)'}
            </span>
          </div>
          <strong style={{ fontSize: 14 }}>{r.enunciado.replace(/\*\*/g, '').split('\n').filter(Boolean).slice(-1)[0]}</strong>
          <span className="lectura" style={{ fontSize: 14 }}>{contenido(r)}</span>
          {r.tipo === 'abierta_ia' && r.nivel_ia && (
            <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--cobalto-borde)', display: 'flex', flexDirection: 'column', gap: 2 }}>
              {r.fortalezas_ia && <span><b>Fortalezas:</b> {r.fortalezas_ia}</span>}
              {r.aspectos_ia && <span><b>A mejorar:</b> {r.aspectos_ia}</span>}
              {r.pregunta_guia_ia && <span><b>Pregunta guía:</b> {r.pregunta_guia_ia}</span>}
            </div>
          )}
          {r.tipo !== 'abierta_corta' && (
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-sec btn-peq" onClick={() => corregir(r, true)}>Marcar correcta</button>
              <button type="button" className="btn btn-sec btn-peq" onClick={() => corregir(r, false)}>Marcar incorrecta</button>
            </div>
          )}
        </div>
      ))}
    </section>
  )
}
