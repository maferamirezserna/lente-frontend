import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import type { ActividadVista, MiActividad, MiMomento, MiParteResumen, MiPerfil } from '../api/types'
import { Cargando, ErrorCaja, Pagina, pct, tipoTexto, useDatos } from '../components/ui'

// Inicio del estudiante con su propia cuenta: sus actividades, en el orden que fijó el
// profesor. Cada texto se hace una sola vez y el siguiente se habilita al terminar el anterior.

function Estrella() {
  return <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.4L12 17.3l-5.8 3 1.1-6.4-4.7-4.6 6.5-.9z" fill="#FFC800" /></svg>
}
function Llama() {
  return <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 4 6 6 6 11.5A6 6 0 0 1 6 13.5c0-2.5 1.2-4.2 2.4-5.4 0 2.3 1.2 3.6 2.4 3.6C10.8 8 10 5 12 2z" fill="#FF9600" /></svg>
}
function Candado() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#6B7280" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
}

const ESTADO: Record<MiActividad['estado'], { texto: string; fondo: string; tinta: string }> = {
  pendiente: { texto: 'Por hacer', fondo: 'var(--hielo)', tinta: 'var(--cobalto-borde)' },
  en_curso: { texto: 'Empezada', fondo: '#FFF4E5', tinta: '#8A4B00' },
  terminada: { texto: 'Terminada', fondo: 'var(--ok-fondo)', tinta: 'var(--ok-texto)' },
}

function Tarjeta({ a, n, onAbrir, abriendo }: { a: MiActividad; n: number; onAbrir: (a: MiActividad) => void; abriendo: boolean }) {
  const e = ESTADO[a.estado]
  const boton = a.estado === 'terminada' ? 'VER MI RESULTADO' : a.estado === 'en_curso' ? 'CONTINUAR' : 'EMPEZAR'
  return (
    <article className="card aparecer" style={{ animationDelay: `${n * 60}ms`, borderRadius: 22, padding: 20, display: 'flex', flexDirection: 'column', gap: 12, opacity: a.bloqueada ? 0.75 : 1 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <span style={{ fontWeight: 900, fontSize: 14, color: 'var(--gris)' }}>Actividad {n + 1}</span>
        <span style={{ padding: '4px 12px', borderRadius: 999, background: e.fondo, color: e.tinta, fontWeight: 900, fontSize: 13 }}>{e.texto}</span>
      </div>
      <h2 style={{ margin: 0, fontWeight: 900, fontSize: 21, lineHeight: 1.25 }}>{a.titulo}</h2>
      <span style={{ fontWeight: 700, fontSize: 14, color: 'var(--gris)' }}>{tipoTexto(a.tipo)}{a.fuente ? ` · ${a.fuente}` : ''}</span>
      {a.resultado && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontWeight: 800, fontSize: 14 }}>
          <span className="chip" title={a.resultado.macro == null ? 'La IA aún no revisa tu idea: el resultado llega después' : undefined}>
            Idea principal {a.resultado.macro == null ? 'pendiente' : `${Math.round(pct(a.resultado.macro) ?? 0)} %`}
          </span>
          <span className="chip">Organización {Math.round(pct(a.resultado.super) ?? 0)} %</span>
          <span className="chip">Lenguaje {Math.round(pct(a.resultado.micro) ?? 0)} %</span>
          <span className="chip" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Estrella />+{a.resultado.puntos}</span>
        </div>
      )}
      <div style={{ marginTop: 'auto' }}>
        {a.bloqueada ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', borderRadius: 14, background: '#F3F4F6', color: '#4B5563', fontWeight: 800, fontSize: 15 }}>
            <Candado />Se habilita cuando termines la anterior.
          </div>
        ) : (
          <button type="button" className={`btn ${a.estado === 'terminada' ? 'btn-sec' : ''}`} disabled={abriendo} onClick={() => onAbrir(a)}
            style={{ width: '100%', minHeight: 54, fontSize: 16 }}>{abriendo ? 'ABRIENDO…' : boton}</button>
        )}
      </div>
    </article>
  )
}

const ESTADO_PARTE: Record<MiParteResumen['estado'], { texto: string; fondo: string; tinta: string }> = {
  bloqueada: { texto: 'Bloqueada', fondo: '#F3F4F6', tinta: 'var(--gris-claro)' },
  disponible: { texto: 'Por hacer', fondo: 'var(--hielo)', tinta: 'var(--cobalto-borde)' },
  en_curso: { texto: 'Empezada', fondo: '#FFF4E5', tinta: '#8A4B00' },
  completada: { texto: 'Terminada', fondo: 'var(--ok-fondo)', tinta: 'var(--ok-texto)' },
}

// Momentos 1 (teoría) y 2 (práctica): sus partes se hacen en orden, con tiempo mínimo.
function TarjetaMomento({ m, onAbrir }: { m: MiMomento; onAbrir: (parteId: number) => void }) {
  const siguiente = m.partes.find((x) => x.estado === 'en_curso' || x.estado === 'disponible')
  return (
    <article className="card aparecer" style={{ borderRadius: 22, padding: 20, display: 'flex', flexDirection: 'column', gap: 12, borderColor: m.completado ? 'var(--ok)' : undefined }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <span className="kicker">Momento {m.numero}</span>
        {m.completado && <span className="chip" style={{ background: 'var(--ok-fondo)', color: 'var(--ok-texto)' }}>Terminado</span>}
      </div>
      <h2 style={{ margin: 0, fontWeight: 900, fontSize: 21, lineHeight: 1.25 }}>{m.titulo}</h2>
      {m.descripcion && <span style={{ fontWeight: 700, fontSize: 14, color: 'var(--gris)' }}>{m.descripcion}</span>}
      <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {m.partes.map((x) => {
          const e = ESTADO_PARTE[x.estado]
          return (
            <li key={x.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 12, background: '#F8FAFC' }}>
              <span style={{ width: 26, height: 26, borderRadius: 8, background: x.estado === 'completada' ? 'var(--ok)' : 'var(--cobalto)', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: 13, flexShrink: 0 }}>{x.estado === 'completada' ? '✓' : x.orden}</span>
              <span style={{ flexGrow: 1, fontWeight: 800, fontSize: 14 }}>{x.titulo}{x.minutos_minimos ? <span style={{ fontWeight: 700, color: 'var(--gris-claro)' }}> · {x.minutos_minimos} min</span> : null}</span>
              <span style={{ padding: '3px 10px', borderRadius: 999, background: e.fondo, color: e.tinta, fontWeight: 900, fontSize: 12 }}>{e.texto}</span>
            </li>
          )
        })}
      </ol>
      {siguiente
        ? <button type="button" className="btn" onClick={() => onAbrir(siguiente.id)} style={{ width: '100%', minHeight: 54, fontSize: 16 }}>{siguiente.estado === 'en_curso' ? 'CONTINUAR' : siguiente.orden === 1 ? 'EMPEZAR' : 'SEGUIR CON LA PARTE ' + siguiente.orden}</button>
        : m.partes.length > 0 && <button type="button" className="btn btn-sec" onClick={() => onAbrir(m.partes[m.partes.length - 1].id)} style={{ width: '100%', minHeight: 54, fontSize: 16 }}>VER MIS RESPUESTAS</button>}
    </article>
  )
}

export default function MisActividades() {
  const nav = useNavigate()
  const perfil = useDatos(() => api.get<MiPerfil>('/estudiantes/yo'))
  const lista = useDatos(() => api.get<MiActividad[]>('/estudiantes/yo/actividades'))
  const momentos = useDatos(() => api.get<MiMomento[]>('/estudiantes/yo/momentos'))
  const aviso = (useLocation().state as { aviso?: string } | null)?.aviso
  const [abriendo, setAbriendo] = useState<number | null>(null)
  const [error, setError] = useState<unknown>(null)

  async function abrir(a: MiActividad) {
    setError(null)
    if (a.estado === 'terminada' && a.actividad_id) { nav(`/actividad/${a.actividad_id}`); return }
    setAbriendo(a.texto_id)
    // La pantalla completa se pide en el mismo clic (el navegador solo la permite así)
    document.documentElement.requestFullscreen?.().catch(() => { /* el navegador puede negarla */ })
    try {
      const v = await api.post<ActividadVista>('/actividades', { texto_id: a.texto_id })
      nav(`/actividad/${v.id}`)
    } catch (e) {
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {})
      setError(e)
      lista.recargar()
    } finally { setAbriendo(null) }
  }

  const p = perfil.datos
  const actividades = lista.datos || []
  const teoriaYPractica = (momentos.datos || []).filter((m) => m.numero !== 3)
  // Sin la lista de momentos (por ejemplo, un backend sin la migración 006) se muestra lo de siempre
  const conMomento3 = !momentos.datos || momentos.datos.some((m) => m.numero === 3)
  const hechas = actividades.filter((a) => a.estado === 'terminada').length
  const primerNombre = p?.nombre.split(/\s+/)[0]

  return (
    <Pagina>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span className="kicker">{p?.curso ?? ' '}</span>
          <h1 style={{ margin: 0, fontWeight: 900, fontSize: 34 }}>{primerNombre ? `¡Hola, ${primerNombre}!` : 'Mis actividades'}</h1>
          {!!actividades.length && <span style={{ fontWeight: 700, fontSize: 16, color: 'var(--gris)' }}>Llevas {hechas} de {actividades.length} {actividades.length === 1 ? 'actividad' : 'actividades'}.</span>}
        </div>
        {p && (
          <div style={{ display: 'flex', gap: 10 }}>
            <span className="card" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 16px', borderRadius: 16, fontWeight: 900, fontSize: 18, color: '#9A6700' }} title="Puntos"><Estrella />{p.puntos}</span>
            <span className="card" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 16px', borderRadius: 16, fontWeight: 900, fontSize: 18, color: '#C25A00' }} title="Días seguidos"><Llama />{p.racha}</span>
          </div>
        )}
      </div>

      {aviso && <div role="status" className="aviso aparecer" style={{ fontSize: 16, background: 'var(--ok-fondo)', color: 'var(--ok-texto)' }}>{aviso}</div>}
      <ErrorCaja error={error || perfil.error || lista.error} />
      {(lista.cargando || momentos.cargando) && <Cargando texto="Cargando tus actividades" />}

      {teoriaYPractica.length > 0 && (
        <section aria-label="Momentos" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 340px), 1fr))', gap: 18 }}>
          {teoriaYPractica.map((m) => <TarjetaMomento key={m.numero} m={m} onAbrir={(id) => nav(`/momentos/partes/${id}`)} />)}
        </section>
      )}

      {conMomento3 ? (
        <>
          {teoriaYPractica.length > 0 && <h2 style={{ margin: '8px 0 0', fontWeight: 900, fontSize: 22 }}>Momento 3 · Análisis de la noticia real</h2>}
          {lista.datos && actividades.length === 0 && (
            <div className="aviso aviso-info" style={{ fontSize: 16 }}>Tu profesor aún no ha activado actividades para tu curso. Cuando lo haga, aparecerán aquí.</div>
          )}
          <section aria-label="Mis actividades" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))', gap: 18 }}>
            {actividades.map((a, n) => <Tarjeta key={a.texto_id} a={a} n={n} onAbrir={abrir} abriendo={abriendo === a.texto_id} />)}
          </section>
        </>
      ) : momentos.datos && teoriaYPractica.length === 0 && (
        <div className="aviso aviso-info" style={{ fontSize: 16 }}>Tu profesor todavía no ha abierto los momentos de tu curso. Cuando lo haga, aparecerán aquí.</div>
      )}
    </Pagina>
  )
}
