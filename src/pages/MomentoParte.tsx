import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api } from '../api/client'
import type { MiMomento, MiParte, MiRespuesta } from '../api/types'
import { useSesion } from '../auth'
import { Ejercicio } from '../components/Ejercicios'
import { MarcaDeAgua, nombreCorto, useOcultarAlSalir, useProteccionAula } from '../components/ModoAula'
import { TextoRico } from '../components/TextoRico'
import { Cargando, ErrorCaja } from '../components/ui'

// Una parte de un momento (1 = teoría, 2 = práctica). El estudiante lee la teoría, responde los
// ejercicios y solo puede continuar cuando respondió todo Y se cumplió el tiempo mínimo. Esa regla
// la valida el servidor (completar_parte); aquí solo se muestra. El modo aula protegido (sin
// copiar ni pegar, marca de agua, la noticia se oculta al salir) es el mismo de la actividad.

function reloj(segundos: number) {
  const m = Math.floor(segundos / 60), s = segundos % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

export default function MomentoParte() {
  const { id } = useParams()
  const nav = useNavigate()
  const { usuario } = useSesion()
  const [parte, setParte] = useState<MiParte | null>(null)
  const [momento, setMomento] = useState<MiMomento | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [restante, setRestante] = useState(0)
  const [continuando, setContinuando] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const avisar = useCallback((m: string) => setAviso(m), [])
  useProteccionAula(avisar)
  const { fuera, volver } = useOcultarAlSalir()

  useEffect(() => {
    if (!aviso) return
    const x = setTimeout(() => setAviso(null), 3200)
    return () => clearTimeout(x)
  }, [aviso])

  const cargar = useCallback(async () => {
    setError(null)
    try {
      const p = await api.get<MiParte>(`/estudiantes/yo/partes/${id}`)
      setParte(p)
      setRestante(p.segundos_restantes)
      const ms = await api.get<MiMomento[]>('/estudiantes/yo/momentos')
      setMomento(ms.find((m) => m.numero === p.momento) || null)
    } catch (e) { setError(e) }
  }, [id])
  useEffect(() => { cargar() }, [cargar])

  // Temporizador: parte del tiempo que dijo el servidor y baja cada segundo.
  useEffect(() => {
    if (!parte || parte.completada_en || restante <= 0) return
    const t = setInterval(() => setRestante((r) => Math.max(0, r - 1)), 1000)
    return () => clearInterval(t)
  }, [parte, restante])

  const alResponder = useCallback((ejId: number, r: MiRespuesta) => {
    setParte((p) => {
      if (!p) return p
      const ejercicios = p.ejercicios.map((e) => (e.id === ejId ? { ...e, ultima: r, intentos: Math.max(e.intentos, r.intento) } : e))
      const faltan = ejercicios.filter((e) => e.tipo !== 'lectura' && !e.ultima).length
      return { ...p, ejercicios, faltan }
    })
  }, [])

  async function continuar() {
    if (!parte) return
    setContinuando(true)
    setError(null)
    try {
      const p = await api.post<MiParte>(`/estudiantes/yo/partes/${parte.id}/completar`, {})
      if (p.siguiente_parte_id) nav(`/momentos/partes/${p.siguiente_parte_id}`)
      else nav('/mis-actividades', { state: { aviso: `¡Terminaste el Momento ${p.momento}!` } })
    } catch (e) {
      // 409: el servidor explica qué falta (tiempo o ejercicios). Se recarga para sincronizar.
      if ((e as { status?: number }).status === 409) { setAviso((e as Error).message); cargar() } else setError(e)
    } finally { setContinuando(false) }
  }

  if (!parte) return <div style={{ padding: 32 }}>{error ? <><ErrorCaja error={error} /><button className="btn btn-sec" style={{ marginTop: 16 }} onClick={() => nav('/mis-actividades')}>VOLVER</button></> : <Cargando texto="Abriendo la parte" />}</div>

  const terminada = !!parte.completada_en
  const listo = parte.faltan === 0 && restante === 0
  const total = momento?.partes.length || parte.orden
  const quien = usuario?.nombre ? nombreCorto(usuario.nombre) : 'Estudiante'

  return (
    <div className={`modo-aula${fuera ? ' fuera-de-lente' : ''}`} style={{ minHeight: '100vh', background: 'var(--fondo)', display: 'flex', flexDirection: 'column' }}>
      <MarcaDeAgua texto={`LENTE · ${quien} · M${parte.momento}-P${parte.orden}`} />
      {fuera && (
        <div role="alert" className="cortina-aula" onClick={volver}>
          <strong style={{ fontSize: 22 }}>El contenido está oculto</strong>
          <span style={{ fontSize: 16, fontWeight: 700, maxWidth: 360 }}>Saliste de LENTE. Toca aquí para volver.</span>
        </div>
      )}
      {aviso && (
        <div role="status" className="aparecer" style={{ position: 'fixed', left: '50%', top: 84, transform: 'translateX(-50%)', zIndex: 50, width: 'min(480px, calc(100% - 32px))', boxSizing: 'border-box', padding: '14px 18px', borderRadius: 16, background: '#10193D', color: '#FFFFFF', fontWeight: 800, fontSize: 16, textAlign: 'center' }}>{aviso}</div>
      )}

      <header className="act-cabecera" style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '14px clamp(16px, 4vw, 36px)', borderBottom: '2px solid var(--borde)', background: '#FFFFFF' }}>
        <button type="button" onClick={() => nav('/mis-actividades')} className="btn btn-sec btn-peq" style={{ minHeight: 44, gap: 6 }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>Mis actividades
        </button>
        <div className="act-progreso" role="progressbar" aria-label="Partes del momento" aria-valuenow={parte.orden} aria-valuemin={1} aria-valuemax={total} style={{ flexGrow: 1, display: 'flex', gap: 8 }}>
          {Array.from({ length: total }, (_, i) => {
            const hecha = (momento?.partes[i]?.estado === 'completada') || i + 1 < parte.orden
            const actual = i + 1 === parte.orden
            return (
              <div key={i} style={{ flex: '1 1 0', display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ height: 14, borderRadius: 999, background: 'var(--borde)', overflow: 'hidden' }}>
                  <div style={{ height: 14, borderRadius: 999, width: hecha ? '100%' : actual ? '45%' : '0%', background: 'var(--cobalto)' }} />
                </div>
                <span style={{ fontWeight: 800, fontSize: 12, color: actual || hecha ? 'var(--cobalto-borde)' : '#9AA3AF' }}>Parte {i + 1}</span>
              </div>
            )
          })}
        </div>
        {!terminada && parte.minutos_minimos ? (
          <span className="act-ficha" title="Tiempo mínimo de esta parte" style={{ padding: '8px 14px', borderRadius: 999, fontWeight: 900, fontSize: 15, background: restante > 0 ? '#FFF4E5' : 'var(--ok-fondo)', color: restante > 0 ? '#8A4B00' : 'var(--ok-texto)', whiteSpace: 'nowrap' }}>
            ⏱ {restante > 0 ? reloj(restante) : 'Tiempo cumplido'}
          </span>
        ) : null}
      </header>

      <main style={{ flexGrow: 1, width: '100%', maxWidth: 900, margin: '0 auto', boxSizing: 'border-box', padding: '24px clamp(16px, 4vw, 36px) 150px', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span className="kicker">Momento {parte.momento} · Parte {parte.orden} de {total}</span>
          <h1 style={{ margin: 0, fontWeight: 900, fontSize: 30, lineHeight: 1.2 }}>{parte.titulo}</h1>
        </div>
        <ErrorCaja error={error} />
        {parte.contenido && <article className="card" style={{ borderRadius: 22, padding: '20px 22px' }}><TextoRico texto={parte.contenido} /></article>}
        {(() => {
          let n = 0
          return parte.ejercicios.map((ej) => {
            if (ej.tipo !== 'lectura') n += 1
            return <Ejercicio key={ej.id} ej={ej} n={n} bloqueado={terminada} onRespondido={(r) => alResponder(ej.id, r)} />
          })
        })()}
      </main>

      <div style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 10, padding: '14px clamp(16px, 4vw, 36px) 18px', borderTop: '2px solid var(--borde)', background: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 14, flexWrap: 'wrap' }}>
        {!terminada && (
          <span style={{ fontWeight: 800, fontSize: 14, color: 'var(--gris)', flex: '1 1 220px' }}>
            {parte.faltan > 0 ? `Te ${parte.faltan === 1 ? 'falta 1 ejercicio' : `faltan ${parte.faltan} ejercicios`} por responder.`
              : restante > 0 ? 'Ya respondiste todo. Aprovecha el tiempo que queda para repasar la teoría.' : '¡Listo! Ya puedes continuar.'}
          </span>
        )}
        {terminada
          ? <button type="button" className="btn" onClick={() => (parte.siguiente_parte_id ? nav(`/momentos/partes/${parte.siguiente_parte_id}`) : nav('/mis-actividades'))} style={{ minHeight: 54 }}>{parte.siguiente_parte_id ? 'IR A LA SIGUIENTE PARTE' : 'VOLVER A MIS ACTIVIDADES'}</button>
          : <button type="button" className="btn" disabled={!listo || continuando} onClick={continuar} style={{ minHeight: 54 }}>{continuando ? 'GUARDANDO…' : parte.siguiente_parte_id ? 'CONTINUAR' : 'TERMINAR EL MOMENTO'}</button>}
      </div>
    </div>
  )
}
