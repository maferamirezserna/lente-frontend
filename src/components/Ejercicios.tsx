import { useEffect, useRef, useState, type PointerEvent as EventoPuntero, type ReactNode } from 'react'
import { api, ahora, nuevoCodigo } from '../api/client'
import type { ContenidoRespuesta, EjercicioEstudiante, MiRespuesta, NivelIA } from '../api/types'
import { ErrorCaja } from './ui'
import { TextoRico } from './TextoRico'

// Un componente por tipo de ejercicio de los momentos (backend: app/schemas/momentos.py).
// La calificación la hace la base de datos; aquí solo se muestra lo que devuelve la API.

const LETRAS = 'ABCDEFGHIJ'
const NIVEL: Record<NivelIA, { texto: string; fondo: string; tinta: string }> = {
  logrado: { texto: 'Logrado', fondo: 'var(--ok-fondo)', tinta: 'var(--ok-texto)' },
  en_proceso: { texto: 'En proceso', fondo: '#FFF4E5', tinta: '#8A4B00' },
  por_mejorar: { texto: 'Por mejorar', fondo: 'var(--mejorar-fondo)', tinta: 'var(--mejorar-texto)' },
}

const opcionEstilo = (on: boolean, bloqueado: boolean) => ({
  display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', minHeight: 54, borderRadius: 16,
  cursor: bloqueado ? 'default' : 'pointer', font: 'inherit', fontWeight: 800, fontSize: 16, textAlign: 'left' as const,
  background: on ? 'var(--hielo)' : '#FFFFFF', color: on ? 'var(--cobalto-borde)' : 'var(--tinta)',
  border: `2px solid ${on ? 'var(--cobalto)' : 'var(--borde)'}`, borderBottomWidth: 5, width: '100%',
})

function Insignia({ n, on }: { n: string; on: boolean }) {
  return <span style={{ width: 30, height: 30, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: 15, flexShrink: 0, background: on ? 'var(--cobalto)' : '#F3F4F6', color: on ? '#FFFFFF' : 'var(--gris)' }}>{n}</span>
}

// ---------------------------------------------------------------- formularios por tipo

function SeleccionUnica({ opciones, valor, onCambio, bloqueado }: { opciones: string[]; valor: ContenidoRespuesta; onCambio: (c: ContenidoRespuesta) => void; bloqueado: boolean }) {
  return (
    <div role="radiogroup" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {opciones.map((o, i) => {
        const on = valor.opcion === i + 1
        return (
          <button key={i} type="button" role="radio" aria-checked={on} disabled={bloqueado} onClick={() => onCambio({ opcion: i + 1 })} style={opcionEstilo(on, bloqueado)}>
            <Insignia n={LETRAS[i]} on={on} /><span style={{ flexGrow: 1 }}>{o}</span>
          </button>
        )
      })}
    </div>
  )
}

function SeleccionMultiple({ opciones, valor, onCambio, bloqueado }: { opciones: string[]; valor: ContenidoRespuesta; onCambio: (c: ContenidoRespuesta) => void; bloqueado: boolean }) {
  const elegidas = valor.opciones || []
  const cambiar = (n: number) => onCambio({ opciones: elegidas.includes(n) ? elegidas.filter((x) => x !== n) : [...elegidas, n].sort((a, b) => a - b) })
  return (
    <div role="group" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <span style={{ fontWeight: 800, fontSize: 14, color: 'var(--gris)' }}>Puedes marcar varias.</span>
      {opciones.map((o, i) => {
        const on = elegidas.includes(i + 1)
        return (
          <button key={i} type="button" role="checkbox" aria-checked={on} disabled={bloqueado} onClick={() => cambiar(i + 1)} style={opcionEstilo(on, bloqueado)}>
            <span aria-hidden="true" style={{ width: 26, height: 26, borderRadius: 8, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', border: `2px solid ${on ? 'var(--cobalto)' : '#C9CED6'}`, background: on ? 'var(--cobalto)' : '#FFFFFF', color: '#FFFFFF', fontWeight: 900 }}>{on ? '✓' : ''}</span>
            <span style={{ flexGrow: 1 }}>{o}</span>
          </button>
        )
      })}
    </div>
  )
}

// Ordenar: se arrastra con el dedo o el mouse (eventos de puntero, que también sirven en tablet;
// el arrastre nativo del navegador está bloqueado en modo aula) o con los botones ↑ ↓.
function Ordenar({ items, valor, onCambio, bloqueado }: { items: string[]; valor: ContenidoRespuesta; onCambio: (c: ContenidoRespuesta) => void; bloqueado: boolean }) {
  const orden = valor.orden && valor.orden.length === items.length ? valor.orden : items.map((_, i) => i + 1)
  const filas = useRef<(HTMLDivElement | null)[]>([])
  const [arrastrando, setArrastrando] = useState<number | null>(null)
  const mover = (desde: number, hasta: number) => {
    if (hasta < 0 || hasta >= orden.length || desde === hasta) return
    const nuevo = [...orden]
    const [x] = nuevo.splice(desde, 1)
    nuevo.splice(hasta, 0, x)
    onCambio({ orden: nuevo })
  }
  const alMover = (e: EventoPuntero) => {
    if (arrastrando === null) return
    const y = e.clientY
    const destino = filas.current.findIndex((f) => { const r = f?.getBoundingClientRect(); return !!r && y >= r.top && y <= r.bottom })
    if (destino >= 0 && destino !== arrastrando) { mover(arrastrando, destino); setArrastrando(destino) }
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }} onPointerMove={alMover} onPointerUp={() => setArrastrando(null)} onPointerCancel={() => setArrastrando(null)}>
      <span style={{ fontWeight: 800, fontSize: 14, color: 'var(--gris)' }}>Arrastra cada idea con ⠿ o usa las flechas. Arriba va la más importante.</span>
      {orden.map((n, pos) => (
        <div key={n} ref={(el) => { filas.current[pos] = el }} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 16, background: arrastrando === pos ? 'var(--hielo)' : '#FFFFFF', border: `2px solid ${arrastrando === pos ? 'var(--cobalto)' : 'var(--borde)'}`, borderBottomWidth: 5 }}>
          <span aria-hidden="true" onPointerDown={(e) => { if (bloqueado) return; (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); setArrastrando(pos) }}
            style={{ cursor: bloqueado ? 'default' : 'grab', touchAction: 'none', fontSize: 22, color: 'var(--gris-claro)', padding: '4px 2px', userSelect: 'none' }}>⠿</span>
          <span style={{ width: 30, height: 30, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, background: 'var(--cobalto)', color: '#FFFFFF', flexShrink: 0 }}>{pos + 1}</span>
          <span style={{ flexGrow: 1, fontWeight: 700, fontSize: 15, lineHeight: 1.45 }}>{items[n - 1]}</span>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <button type="button" aria-label="Subir" disabled={bloqueado || pos === 0} onClick={() => mover(pos, pos - 1)} className="btn btn-sec btn-peq" style={{ minHeight: 34, padding: '2px 10px' }}>↑</button>
            <button type="button" aria-label="Bajar" disabled={bloqueado || pos === orden.length - 1} onClick={() => mover(pos, pos + 1)} className="btn btn-sec btn-peq" style={{ minHeight: 34, padding: '2px 10px' }}>↓</button>
          </span>
        </div>
      ))}
    </div>
  )
}

function Relacionar({ datos, valor, onCambio, bloqueado }: { datos: EjercicioEstudiante['datos']; valor: ContenidoRespuesta; onCambio: (c: ContenidoRespuesta) => void; bloqueado: boolean }) {
  const izq = datos.izquierda || [], der = datos.derecha || []
  const pares = valor.pares && valor.pares.length === izq.length ? valor.pares : izq.map(() => 0)
  const cambiar = (i: number, v: number) => onCambio({ pares: pares.map((p, j) => (j === i ? v : p)) })
  return (
    <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'flex-start' }}>
      <div style={{ flex: '1 1 300px', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <span style={{ fontWeight: 900, fontSize: 13, letterSpacing: 1, color: 'var(--gris)' }}>{(datos.titulo_izquierda || 'Elemento').toUpperCase()}</span>
        {izq.map((x, i) => (
          <label key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 14, background: '#FFFFFF', border: '2px solid var(--borde)' }}>
            <span style={{ flexGrow: 1, fontWeight: 700, fontSize: 15 }}>{i + 1}. {x}</span>
            <select className="campo" aria-label={`Respuesta para ${i + 1}`} disabled={bloqueado} value={pares[i] || ''} onChange={(e) => cambiar(i, Number(e.target.value))} style={{ width: 80, minHeight: 42, padding: '6px 8px', fontSize: 16 }}>
              <option value="">—</option>
              {der.map((_, k) => <option key={k} value={k + 1}>{LETRAS[k]}</option>)}
            </select>
          </label>
        ))}
      </div>
      <div style={{ flex: '1 1 300px', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <span style={{ fontWeight: 900, fontSize: 13, letterSpacing: 1, color: 'var(--gris)' }}>{(datos.titulo_derecha || 'Opción').toUpperCase()}</span>
        {der.map((x, k) => (
          <div key={k} style={{ display: 'flex', gap: 10, padding: '10px 12px', borderRadius: 14, background: '#F8FAFC', border: '2px solid #EEF0F3', fontSize: 15, fontWeight: 700 }}>
            <Insignia n={LETRAS[k]} on={pares.includes(k + 1)} /><span>{x}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function CompletarTabla({ datos, valor, onCambio, bloqueado }: { datos: EjercicioEstudiante['datos']; valor: ContenidoRespuesta; onCambio: (c: ContenidoRespuesta) => void; bloqueado: boolean }) {
  const columnas = datos.columnas || [], filas = datos.filas || []
  const celdas = valor.celdas && valor.celdas.length === filas.length ? valor.celdas : filas.map((f) => f.map(() => ''))
  const cambiar = (i: number, j: number, v: string) => onCambio({ celdas: celdas.map((f, x) => (x === i ? f.map((c, y) => (y === j ? v : c)) : f)) })
  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 6, minWidth: 520 }}>
        <thead><tr>{columnas.map((c, j) => <th key={j} style={{ textAlign: 'left', padding: '8px 10px', borderRadius: 10, background: 'var(--cobalto)', color: '#FFFFFF', fontWeight: 900, fontSize: 14 }}>{c}</th>)}</tr></thead>
        <tbody>
          {filas.map((f, i) => (
            <tr key={i}>
              {f.map((fija, j) => (
                <td key={j} style={{ verticalAlign: 'top' }}>
                  {fija !== null ? <div style={{ padding: '10px', borderRadius: 10, background: 'var(--hielo)', fontWeight: 900, fontSize: 14, color: 'var(--cobalto-borde)' }}>{fija}</div>
                    : <textarea className="campo" rows={2} disabled={bloqueado} aria-label={`${f[0] ?? 'Fila ' + (i + 1)} · ${columnas[j] ?? ''}`} value={celdas[i]?.[j] ?? ''} onChange={(e) => cambiar(i, j, e.target.value)} style={{ fontSize: 15, minHeight: 56, padding: '8px 10px' }} />}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Abierta({ valor, onCambio, bloqueado, corta }: { valor: ContenidoRespuesta; onCambio: (c: ContenidoRespuesta) => void; bloqueado: boolean; corta: boolean }) {
  return <textarea className="campo" rows={corta ? 3 : 6} maxLength={4000} disabled={bloqueado} value={valor.texto || ''} onChange={(e) => onCambio({ texto: e.target.value })} placeholder="Escribe con tus propias palabras…" style={{ fontSize: 17 }} />
}

// ---------------------------------------------------------------- resultado de un intento

function Resultado({ ej, r }: { ej: EjercicioEstudiante; r: MiRespuesta }) {
  if (ej.tipo === 'abierta_ia') {
    if (r.estado_ia === 'pendiente' || r.estado_ia === 'procesando') {
      return <Caja fondo="var(--hielo)" tinta="var(--cobalto-borde)"><strong>Lente está leyendo tu respuesta<span className="puntos"><span>.</span><span>.</span><span>.</span></span></strong><span>Puedes seguir con los demás ejercicios mientras tanto.</span></Caja>
    }
    if (r.estado_ia === 'fallida' || !r.nivel_ia) {
      return <Caja fondo="var(--hielo)" tinta="var(--cobalto-borde)"><strong>Respuesta guardada.</strong><span>Tu profesor la revisará.</span></Caja>
    }
    const n = NIVEL[r.nivel_ia]
    return (
      <Caja fondo={n.fondo} tinta={n.tinta}>
        <strong style={{ fontSize: 18 }}>{n.texto}</strong>
        {r.fortalezas_ia && <span><b>Lo que hiciste bien:</b> {r.fortalezas_ia}</span>}
        {r.aspectos_ia && <span><b>Para mejorar:</b> {r.aspectos_ia}</span>}
        {r.pregunta_guia_ia && <span style={{ fontStyle: 'italic' }}><b>Piensa en esto:</b> {r.pregunta_guia_ia}</span>}
      </Caja>
    )
  }
  if (r.es_correcta === true) return <Caja fondo="var(--ok-fondo)" tinta="var(--ok-texto)"><strong style={{ fontSize: 18 }}>¡Muy bien!</strong>{r.retroalimentacion && <span>{r.retroalimentacion}</span>}</Caja>
  if (r.es_correcta === false) return <Caja fondo="var(--mejorar-fondo)" tinta="var(--mejorar-texto)"><strong style={{ fontSize: 18 }}>Todavía no</strong>{r.retroalimentacion ? <span>{r.retroalimentacion}</span> : <span>Vuelve a leer la teoría de esta parte.</span>}</Caja>
  return <Caja fondo="var(--hielo)" tinta="var(--cobalto-borde)"><strong>Respuesta guardada.</strong>{r.retroalimentacion ? <span>{r.retroalimentacion}</span> : ej.tipo !== 'abierta_corta' && <span>Tu profesor la revisará.</span>}</Caja>
}

function Caja({ fondo, tinta, children }: { fondo: string; tinta: string; children: ReactNode }) {
  return <div role="status" className="aparecer" style={{ padding: '12px 14px', borderRadius: 14, background: fondo, color: tinta, fontWeight: 700, fontSize: 15, lineHeight: 1.45, display: 'flex', flexDirection: 'column', gap: 4 }}>{children}</div>
}

// ¿Ya completó lo que pide el tipo? (habilita «Enviar»)
function completo(ej: EjercicioEstudiante, v: ContenidoRespuesta): boolean {
  switch (ej.tipo) {
    case 'seleccion_unica': return !!v.opcion
    case 'seleccion_multiple': return !!v.opciones?.length
    case 'ordenar': return true
    case 'relacionar': return !!v.pares && v.pares.length === (ej.datos.izquierda || []).length && v.pares.every((p) => p > 0)
    case 'completar_tabla': return (ej.datos.filas || []).every((f, i) => f.every((c, j) => c !== null || !!v.celdas?.[i]?.[j]?.trim()))
    case 'abierta_corta': case 'abierta_ia': return !!v.texto?.trim()
    default: return false
  }
}

function inicial(ej: EjercicioEstudiante): ContenidoRespuesta {
  if (ej.ultima) return ej.ultima.contenido
  if (ej.tipo === 'ordenar') return { orden: (ej.datos.items || []).map((_, i) => i + 1) }
  return {}
}

// ---------------------------------------------------------------- ejercicio completo

export function Ejercicio({ ej, n, bloqueado, onRespondido }: { ej: EjercicioEstudiante; n: number; bloqueado: boolean; onRespondido: (r: MiRespuesta) => void }) {
  const [valor, setValor] = useState<ContenidoRespuesta>(() => inicial(ej))
  const [editando, setEditando] = useState(!ej.ultima)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const codigo = useRef(nuevoCodigo())
  const desde = useRef(Date.now())
  const ultima = ej.ultima

  // Mientras la IA revisa una respuesta abierta, se consulta cada 3 s.
  const revisando = ej.tipo === 'abierta_ia' && !!ultima && (ultima.estado_ia === 'pendiente' || ultima.estado_ia === 'procesando')
  useEffect(() => {
    if (!revisando || !ultima) return
    const t = setInterval(() => { api.get<MiRespuesta>(`/estudiantes/yo/respuestas/${ultima.id}`).then(onRespondido).catch(() => { /* reintenta */ }) }, 3000)
    return () => clearInterval(t)
  }, [revisando, ultima, onRespondido])

  async function enviar() {
    setEnviando(true)
    setError(null)
    try {
      // Si la red falla, el reintento usa el MISMO código (no se duplica la respuesta)
      const r = await api.post<MiRespuesta>(`/estudiantes/yo/ejercicios/${ej.id}/respuestas`, {
        codigo_envio: codigo.current, contenido: valor, segundos: Math.round((Date.now() - desde.current) / 1000), enviada_en: ahora(),
      })
      codigo.current = nuevoCodigo()
      desde.current = Date.now()
      setEditando(false)
      onRespondido(r)
    } catch (e) { setError(e) } finally { setEnviando(false) }
  }

  const quedan = ej.max_intentos - ej.intentos
  const puedeOtra = !bloqueado && !!ultima && quedan > 0 && !editando && ultima.es_correcta !== true
    && !(ej.tipo === 'abierta_ia' && (revisando || ultima.nivel_ia === 'logrado'))
  const deshabilitado = bloqueado || !editando || enviando

  if (ej.tipo === 'lectura') {
    return (
      <article className="card" style={{ borderRadius: 20, padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <TextoRico texto={ej.enunciado} tam={16} />
        {ej.datos.texto && <TextoRico texto={ej.datos.texto} />}
      </article>
    )
  }

  return (
    <article className="card" style={{ borderRadius: 20, padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 12, borderColor: ultima && !editando ? 'var(--celeste-suave)' : undefined }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ width: 32, height: 32, borderRadius: 10, background: 'var(--cobalto)', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, flexShrink: 0 }}>{n}</span>
        <span className="kicker" style={{ flexGrow: 1 }}>Ejercicio {n}</span>
        {ultima && !editando && <span className="chip" style={{ background: 'var(--ok-fondo)', color: 'var(--ok-texto)' }}>Respondido</span>}
      </div>
      <TextoRico texto={ej.enunciado} tam={16} />
      {ej.tipo === 'seleccion_unica' && <SeleccionUnica opciones={ej.datos.opciones || []} valor={valor} onCambio={setValor} bloqueado={deshabilitado} />}
      {ej.tipo === 'seleccion_multiple' && <SeleccionMultiple opciones={ej.datos.opciones || []} valor={valor} onCambio={setValor} bloqueado={deshabilitado} />}
      {ej.tipo === 'ordenar' && <Ordenar items={ej.datos.items || []} valor={valor} onCambio={setValor} bloqueado={deshabilitado} />}
      {ej.tipo === 'relacionar' && <Relacionar datos={ej.datos} valor={valor} onCambio={setValor} bloqueado={deshabilitado} />}
      {ej.tipo === 'completar_tabla' && <CompletarTabla datos={ej.datos} valor={valor} onCambio={setValor} bloqueado={deshabilitado} />}
      {(ej.tipo === 'abierta_corta' || ej.tipo === 'abierta_ia') && <Abierta valor={valor} onCambio={setValor} bloqueado={deshabilitado} corta={ej.tipo === 'abierta_corta'} />}
      <ErrorCaja error={error} />
      {ultima && !editando && <Resultado ej={ej} r={ultima} />}
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        {editando && !bloqueado && <button type="button" className="btn" disabled={enviando || !completo(ej, valor)} onClick={enviar}>{enviando ? 'ENVIANDO…' : ultima ? 'ENVIAR DE NUEVO' : 'ENVIAR'}</button>}
        {puedeOtra && <button type="button" className="btn btn-sec" onClick={() => setEditando(true)}>{ej.tipo === 'abierta_ia' ? 'MEJORAR MI RESPUESTA' : 'INTENTAR OTRA VEZ'}</button>}
        {ultima && !bloqueado && <span style={{ fontWeight: 700, fontSize: 13, color: 'var(--gris)' }}>{quedan > 0 ? `Te ${quedan === 1 ? 'queda 1 intento' : `quedan ${quedan} intentos`}` : 'Ya usaste tus intentos'}</span>}
      </div>
    </article>
  )
}
