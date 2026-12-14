import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api/client'
import type { AvanceParte, Curso, MomentoDelCurso, MomentoDocente, Reiniciado, SeguimientoEstudiante } from '../api/types'
import { Cargando, Confirmar, ErrorCaja, Pagina, PestanasCurso, Volver, useDatos } from '../components/ui'

// Momentos del curso (docente): habilitar o bloquear cada momento y ver en qué parte va cada
// estudiante. Los números (tiempos, aciertos) vienen de la API; aquí solo se muestran.

const ESTADO = {
  sin_empezar: { texto: 'Sin empezar', fondo: '#F3F4F6', tinta: 'var(--gris)' },
  en_curso: { texto: 'En curso', fondo: '#FFF4E5', tinta: '#8A4B00' },
  completada: { texto: 'Completada', fondo: 'var(--ok-fondo)', tinta: 'var(--ok-texto)' },
}

// «Abierta hace 4 días»: en una parte sin terminar no se muestran minutos, porque el reloj
// seguiría corriendo aunque el estudiante se haya ido.
function hace(iso: string) {
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
  if (min < 60) return min <= 1 ? 'hace 1 min' : `hace ${min} min`
  const h = Math.round(min / 60)
  if (h < 24) return h === 1 ? 'hace 1 hora' : `hace ${h} horas`
  const d = Math.round(h / 24)
  return d === 1 ? 'hace 1 día' : `hace ${d} días`
}

type ParaReiniciar = { estudiante: { id: number; nombre: string }; parte: AvanceParte; primera: AvanceParte }

function Interruptor({ on, onCambio, deshabilitado, etiqueta }: { on: boolean; onCambio: () => void; deshabilitado?: boolean; etiqueta: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={etiqueta} disabled={deshabilitado} onClick={onCambio}
      style={{ width: 64, height: 36, borderRadius: 999, border: 0, padding: 4, cursor: deshabilitado ? 'not-allowed' : 'pointer', background: on ? 'var(--ok)' : '#D1D5DB', display: 'flex', justifyContent: on ? 'flex-end' : 'flex-start', transition: 'background .15s', opacity: deshabilitado ? 0.5 : 1 }}>
      <span style={{ width: 28, height: 28, borderRadius: '50%', background: '#FFFFFF', boxShadow: '0 1px 3px rgba(0,0,0,.25)' }} />
    </button>
  )
}

export default function MomentosCurso() {
  const { id = '' } = useParams()
  const curso = useDatos(() => api.get<Curso>(`/cursos/${id}`), [id])
  const momentos = useDatos(() => api.get<MomentoDelCurso[]>(`/cursos/${id}/momentos`), [id])
  const contenido = useDatos(() => api.get<MomentoDocente[]>('/momentos'))
  const seguimiento = useDatos(() => api.get<SeguimientoEstudiante[]>(`/cursos/${id}/momentos/seguimiento`), [id])
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [reinicio, setReinicio] = useState<ParaReiniciar | null>(null)
  const [todoElMomento, setTodoElMomento] = useState(false)
  const [motivo, setMotivo] = useState('')

  function pedirReinicio(e: SeguimientoEstudiante, x: AvanceParte) {
    const primera = e.partes.filter((p) => p.momento === x.momento).sort((a, b) => a.orden - b.orden)[0]
    setTodoElMomento(false); setMotivo('')
    setReinicio({ estudiante: { id: e.estudiante_id, nombre: e.nombre }, parte: x, primera })
  }

  async function reiniciar() {
    if (!reinicio) return
    const desde = todoElMomento ? reinicio.primera : reinicio.parte
    setOcupado(true); setError(null)
    try {
      await api.post<Reiniciado>(`/estudiantes/${reinicio.estudiante.id}/momentos/reiniciar`, { parte_id: desde.parte_id, motivo: motivo.trim() || null })
      setAviso(`Listo: ${reinicio.estudiante.nombre} vuelve a empezar el Momento ${desde.momento} desde la Parte ${desde.orden}.`)
      setReinicio(null)
      seguimiento.recargar()
    } catch (e) { setError(e); setReinicio(null) } finally { setOcupado(false) }
  }

  async function cambiar(m: MomentoDelCurso) {
    setOcupado(true); setError(null)
    try {
      momentos.setDatos(await api.put<MomentoDelCurso[]>(`/cursos/${id}/momentos/${m.numero}`, { habilitado: !m.habilitado }))
      setAviso(`Momento ${m.numero} ${m.habilitado ? 'bloqueado' : 'habilitado'} para el curso.`)
    } catch (e) { setError(e) } finally { setOcupado(false) }
  }

  async function cargarBase() {
    setOcupado(true); setError(null)
    try {
      const r = await api.post<{ cargados: number[]; omitidos: number[] }>('/momentos/cargar-base', {})
      setAviso(r.cargados.length ? `Se cargó el contenido de ${r.cargados.map((n) => `el Momento ${n}`).join(' y ')}. Revisa las claves pendientes en el editor.` : 'Ya tenías contenido en los momentos 1 y 2: no se cambió nada.')
      momentos.recargar(); contenido.recargar(); seguimiento.recargar()
    } catch (e) { setError(e) } finally { setOcupado(false) }
  }

  const pendientes = (contenido.datos || []).reduce((s, m) => s + m.claves_pendientes, 0)
  const sinContenido = (momentos.datos || []).some((m) => m.numero !== 3 && !m.tiene_contenido)
  const columnas = seguimiento.datos?.[0]?.partes || []

  return (
    <Pagina>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <Volver a={`/cursos/${id}`} texto={curso.datos?.nombre || 'Curso'} />
      </div>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <h1 style={{ margin: 0, fontWeight: 900, fontSize: 32 }}>Momentos de {curso.datos?.nombre || 'curso'}</h1>
          <span style={{ fontWeight: 700, fontSize: 15, color: 'var(--gris)' }}>Habilita cada momento cuando el curso esté listo. Las partes se desbloquean en orden y con su tiempo mínimo.</span>
        </div>
        <Link to="/momentos" className="btn btn-sec">EDITAR CONTENIDO</Link>
      </div>
      <PestanasCurso id={id} actual="momentos" />
      {aviso && <div role="status" className="aviso aviso-info aparecer">{aviso}</div>}
      <ErrorCaja error={error || momentos.error} />
      {pendientes > 0 && (
        <div className="aviso aparecer" style={{ background: '#FFF4E5', color: '#8A4B00' }}>
          Hay <b>{pendientes} {pendientes === 1 ? 'clave pendiente' : 'claves pendientes'}</b>: esos ejercicios se guardan pero no se califican hasta que completes la respuesta correcta. <Link to="/momentos">Completarlas en el editor</Link>.
        </div>
      )}

      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))', gap: 16 }}>
        {(momentos.datos || []).map((m) => (
          <article key={m.numero} className="card" style={{ borderRadius: 22, padding: 18, display: 'flex', flexDirection: 'column', gap: 10, borderColor: m.habilitado ? 'var(--ok)' : undefined }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <span className="kicker">Momento {m.numero}</span>
              <Interruptor on={m.habilitado} onCambio={() => cambiar(m)} deshabilitado={ocupado || (!m.tiene_contenido && !m.habilitado)} etiqueta={`Habilitar el momento ${m.numero}`} />
            </div>
            <strong style={{ fontWeight: 900, fontSize: 18 }}>{m.titulo}</strong>
            <span style={{ fontWeight: 700, fontSize: 14, color: 'var(--gris)' }}>
              {m.numero === 3 ? 'El análisis de noticias de siempre (biblioteca y textos activos).'
                : m.tiene_contenido ? `${m.partes} ${m.partes === 1 ? 'parte' : 'partes'}` : 'Todavía sin contenido.'}
            </span>
            <span style={{ fontWeight: 900, fontSize: 13, color: m.habilitado ? 'var(--ok-texto)' : 'var(--gris-claro)' }}>{m.habilitado ? 'Habilitado: los estudiantes lo ven' : 'Bloqueado: los estudiantes no lo ven'}</span>
          </article>
        ))}
      </section>
      {sinContenido && (
        <div className="card" style={{ borderRadius: 20, padding: 18, display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <span style={{ flex: '1 1 300px', fontWeight: 700 }}>Carga el contenido base de los momentos 1 y 2 (los documentos de teoría y práctica). Después lo puedes editar.</span>
          <button type="button" className="btn" disabled={ocupado} onClick={cargarBase}>{ocupado ? 'CARGANDO…' : 'CARGAR CONTENIDO BASE'}</button>
        </div>
      )}

      <section className="card" style={{ borderRadius: 22, padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h2 style={{ margin: 0, fontWeight: 900, fontSize: 21 }}>Seguimiento por estudiante</h2>
        <span style={{ fontWeight: 700, fontSize: 14, color: 'var(--gris)' }}>Estado de cada parte, minutos y aciertos del primer intento. Toca un nombre para ver sus respuestas y la retroalimentación de la IA. Si a un estudiante se le fue la luz o el internet, usa «Reiniciar» para que vuelva a empezar esa parte.</span>
        {seguimiento.cargando && <Cargando texto="Cargando el seguimiento" />}
        {seguimiento.datos && !seguimiento.datos.length && <p className="sub">Aún no hay partes en los momentos o estudiantes en el curso.</p>}
        {!!seguimiento.datos?.length && (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 480 + columnas.length * 120 }}>
              <thead>
                <tr>
                  <th style={{ textAlign: 'left', padding: 8, fontSize: 12, color: 'var(--gris-claro)' }}>ESTUDIANTE</th>
                  {columnas.map((c) => <th key={c.parte_id} title={c.titulo} style={{ textAlign: 'left', padding: 8, fontSize: 12, color: 'var(--gris-claro)', whiteSpace: 'nowrap' }}>M{c.momento} · P{c.orden}</th>)}
                </tr>
              </thead>
              <tbody>
                {seguimiento.datos.map((e) => (
                  <tr key={e.estudiante_id} style={{ borderTop: '2px solid var(--borde)' }}>
                    <td style={{ padding: 8 }}><Link to={`/estudiantes/${e.estudiante_id}`} style={{ fontWeight: 900, textDecoration: 'none', color: 'var(--tinta)' }}>{e.nombre}</Link></td>
                    {e.partes.map((x) => {
                      const st = ESTADO[x.estado]
                      return (
                        <td key={x.parte_id} style={{ padding: 8, verticalAlign: 'top' }}>
                          <span style={{ display: 'inline-block', padding: '3px 8px', borderRadius: 999, background: st.fondo, color: st.tinta, fontWeight: 900, fontSize: 12 }}>{st.texto}</span>
                          {x.estado !== 'sin_empezar' && (
                            <div style={{ fontWeight: 700, fontSize: 12, color: 'var(--gris)', marginTop: 4 }}>
                              {x.estado === 'completada' && x.minutos != null && <>{x.minutos} min · </>}
                              {x.estado === 'en_curso' && x.iniciada_en && <>Abierta {hace(x.iniciada_en)} · </>}
                              {x.respondidos}/{x.ejercicios} resp.
                              {x.calificables > 0 && <> · {x.correctas}/{x.calificables} bien</>}
                            </div>
                          )}
                          {x.estado !== 'sin_empezar' && (
                            <button type="button" disabled={ocupado} onClick={() => pedirReinicio(e, x)}
                              aria-label={`Reiniciar a ${e.nombre} desde el Momento ${x.momento}, Parte ${x.orden}`}
                              style={{ marginTop: 6, padding: '2px 0', border: 0, background: 'none', color: 'var(--cobalto)', fontWeight: 800, fontSize: 13, cursor: 'pointer', textDecoration: 'underline' }}>
                              ↺ Reiniciar
                            </button>
                          )}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <Confirmar abierto={!!reinicio} si="REINICIAR" ocupado={ocupado} onNo={() => setReinicio(null)} onSi={reiniciar}
        titulo={reinicio ? `¿Reiniciar a ${reinicio.estudiante.nombre}?` : ''}>
        {reinicio && (() => {
          const desde = todoElMomento ? reinicio.primera : reinicio.parte
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <span>Volverá a empezar el <b>Momento {desde.momento}</b> desde la <b>Parte {desde.orden}</b>{desde.orden > 1 || reinicio.parte.orden > 1 ? ', y también las partes que siguen' : ''}. Los intentos y el tiempo mínimo quedan en cero.</span>
              {reinicio.parte.orden > 1 && (
                <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <legend style={{ fontWeight: 800, marginBottom: 4 }}>¿Desde dónde?</legend>
                  <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="radio" name="desde" checked={!todoElMomento} onChange={() => setTodoElMomento(false)} /> Desde la Parte {reinicio.parte.orden}</label>
                  <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="radio" name="desde" checked={todoElMomento} onChange={() => setTodoElMomento(true)} /> Todo el Momento {reinicio.parte.momento} (desde la Parte 1)</label>
                </fieldset>
              )}
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span style={{ fontWeight: 800 }}>Motivo (opcional)</span>
                <input className="campo" maxLength={300} value={motivo} onChange={(ev) => setMotivo(ev.target.value)} placeholder="Ej.: se fue la luz, sin internet" />
              </label>
              <span style={{ fontSize: 14, color: 'var(--gris)' }}>Sus respuestas anteriores no se pierden: quedan guardadas en un registro.</span>
            </div>
          )
        })()}
      </Confirmar>
    </Pagina>
  )
}
