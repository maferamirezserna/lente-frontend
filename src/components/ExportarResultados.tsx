import { useEffect, useRef, useState, type ReactNode } from 'react'
import { api } from '../api/client'
import { ErrorCaja } from './ui'

// Ventana para descargar resultados (Fase 5). Sirve para dos casos:
// - Panel del curso:        GET /cursos/{id}/resultados/exportar
// - Progreso del estudiante: GET /estudiantes/{id}/resultados/exportar (informe de uno solo)
// Ambos con ?formato&identificar&desde&hasta&incluir_incompletas

const TEXTOS = {
  curso: {
    titulo: 'Exportar resultados',
    resumen: 'una fila por actividad, con idea principal, organización y palabras con carga.',
    excel: 'Con el logo de LENTE, resumen del curso, resultados por estudiante y diccionario de columnas.',
    identificar: 'Identificar a los estudiantes por',
    codigo: 'Para el estudio: el archivo no lleva ningún nombre. El código no cambia entre exportaciones.',
    vacias: 'Vacías = todas las actividades del curso.',
    archivo: 'LENTE_resultados',
  },
  estudiante: {
    titulo: 'Descargar informe del estudiante',
    resumen: 'sus resultados, su evolución y cada actividad que hizo.',
    excel: 'Con el logo de LENTE, su resumen, logros y pendientes, una gráfica de su evolución y diccionario.',
    identificar: 'Identificar al estudiante por',
    codigo: 'Su código del curso (el mismo de la exportación del curso): el archivo no lleva su nombre.',
    vacias: 'Vacías = todas sus actividades.',
    archivo: 'LENTE_informe',
  },
}

type Formato = 'xlsx' | 'csv'
type Identificar = 'nombre' | 'codigo'

function Opcion({ nombre, valor, actual, titulo, detalle, onElegir }: {
  nombre: string; valor: string; actual: string; titulo: ReactNode; detalle: string; onElegir: () => void
}) {
  const elegida = valor === actual
  return (
    <label style={{
      flex: '1 1 200px', minWidth: 0, display: 'flex', gap: 10, alignItems: 'flex-start', padding: '12px 14px', borderRadius: 16, cursor: 'pointer',
      border: `2px solid ${elegida ? 'var(--cobalto)' : 'var(--borde)'}`, background: elegida ? 'var(--hielo)' : '#fff',
    }}>
      <input type="radio" name={nombre} value={valor} checked={elegida} onChange={onElegir} style={{ width: 20, height: 20, marginTop: 2, accentColor: 'var(--cobalto)', flexShrink: 0 }} />
      <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <strong style={{ fontWeight: 900, fontSize: 15, color: 'var(--tinta)' }}>{titulo}</strong>
        <span style={{ fontWeight: 600, fontSize: 13, lineHeight: 1.4, color: 'var(--gris)' }}>{detalle}</span>
      </span>
    </label>
  )
}

const grupo = { border: 0, margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 } as const
const leyenda = { padding: 0, marginBottom: 8, fontWeight: 900, fontSize: 15, color: 'var(--tinta)' } as const

export default function ExportarResultados({ tipo, id, nombre, abierto, onCerrar }: {
  tipo: 'curso' | 'estudiante'; id: string; nombre: string; abierto: boolean; onCerrar: () => void
}) {
  const t = TEXTOS[tipo]
  const ref = useRef<HTMLDialogElement>(null)
  const [formato, setFormato] = useState<Formato>('xlsx')
  const [identificar, setIdentificar] = useState<Identificar>('nombre')
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [incompletas, setIncompletas] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [listo, setListo] = useState(false)

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (abierto && !d.open) { setError(null); setListo(false); d.showModal() }
    if (!abierto && d.open) d.close()
  }, [abierto])

  const fechasAlReves = !!desde && !!hasta && desde > hasta

  async function descargar() {
    if (fechasAlReves) return
    setOcupado(true)
    setError(null)
    setListo(false)
    const q = new URLSearchParams({ formato, identificar, incluir_incompletas: String(incompletas) })
    if (desde) q.set('desde', desde)
    if (hasta) q.set('hasta', hasta)
    try {
      await api.descargar(`/${tipo === 'curso' ? 'cursos' : 'estudiantes'}/${id}/resultados/exportar?${q}`, `${t.archivo}.${formato}`)
      setListo(true)
    } catch (e) { setError(e) } finally { setOcupado(false) }
  }

  return (
    <dialog ref={ref} className="dialogo dialogo-ancho" aria-labelledby="exportar-titulo" onCancel={(e) => { e.preventDefault(); if (!ocupado) onCerrar() }}>
      <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span aria-hidden="true" style={{ width: 44, height: 44, flexShrink: 0, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--hielo)' }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#2F5BEA" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>
          </span>
          <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            <h2 id="exportar-titulo" style={{ margin: 0, fontWeight: 900, fontSize: 20, lineHeight: 1.25, color: 'var(--tinta)' }}>{t.titulo}</h2>
            <span style={{ fontWeight: 700, fontSize: 13.5, color: 'var(--gris)' }}>{nombre}: {t.resumen}</span>
          </div>
        </div>

        <fieldset style={grupo}>
          <legend style={leyenda}>Formato</legend>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Opcion nombre="formato" valor="xlsx" actual={formato} onElegir={() => setFormato('xlsx')}
              titulo={<>Excel (.xlsx) <span className="chip" style={{ background: 'var(--ok-fondo)', color: 'var(--ok-texto)', padding: '2px 8px', fontSize: 11.5 }}>Recomendado</span></>}
              detalle={t.excel} />
            <Opcion nombre="formato" valor="csv" actual={formato} onElegir={() => setFormato('csv')}
              titulo="CSV" detalle="Solo la tabla de actividades, para otros programas de análisis." />
          </div>
          {formato === 'csv' && <p role="status" className="aviso" style={{ margin: 0, background: 'var(--aviso-fondo)', color: 'var(--aviso-texto)', fontWeight: 700, fontSize: 13.5 }}>El logo y el resumen solo van en Excel.</p>}
        </fieldset>

        <fieldset style={grupo}>
          <legend style={leyenda}>{t.identificar}</legend>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Opcion nombre="identificar" valor="nombre" actual={identificar} onElegir={() => setIdentificar('nombre')}
              titulo="Nombre" detalle="Para el seguimiento del profesor." />
            <Opcion nombre="identificar" valor="codigo" actual={identificar} onElegir={() => setIdentificar('codigo')}
              titulo="Código (E01, E02…)" detalle={t.codigo} />
          </div>
        </fieldset>

        <fieldset style={grupo}>
          <legend style={leyenda}>Fechas de inicio <span style={{ fontWeight: 700, color: 'var(--gris)' }}>(opcional)</span></legend>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <label style={{ flex: '1 1 180px', display: 'flex', flexDirection: 'column', gap: 4, fontWeight: 800, fontSize: 13.5 }}>Desde
              <input type="date" className="campo" value={desde} max={hasta || undefined} onChange={(e) => setDesde(e.target.value)} />
            </label>
            <label style={{ flex: '1 1 180px', display: 'flex', flexDirection: 'column', gap: 4, fontWeight: 800, fontSize: 13.5 }}>Hasta (incluido)
              <input type="date" className="campo" value={hasta} min={desde || undefined} onChange={(e) => setHasta(e.target.value)} />
            </label>
          </div>
          {fechasAlReves && <p role="alert" className="aviso aviso-error" style={{ margin: 0 }}>La fecha «desde» no puede ser posterior a «hasta».</p>}
          {!desde && !hasta && <span style={{ fontWeight: 600, fontSize: 13, color: 'var(--gris)' }}>{t.vacias}</span>}
        </fieldset>

        <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', cursor: 'pointer' }}>
          <input type="checkbox" checked={incompletas} onChange={(e) => setIncompletas(e.target.checked)} style={{ width: 20, height: 20, marginTop: 2, accentColor: 'var(--cobalto)', flexShrink: 0 }} />
          <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <strong style={{ fontWeight: 900, fontSize: 15 }}>Incluir actividades en curso o abandonadas</strong>
            <span style={{ fontWeight: 600, fontSize: 13, color: 'var(--gris)' }}>Dicen en qué paso quedó el estudiante. No cuentan en los promedios.</span>
          </span>
        </label>

        <p style={{ margin: 0, fontWeight: 600, fontSize: 13, lineHeight: 1.45, color: 'var(--gris)' }}>
          El ánimo no se exporta: es solo apoyo pedagógico. Las ideas principales que la IA no alcanzó a revisar salen como «sin revisar» y no bajan el promedio.
        </p>

        <ErrorCaja error={error} />
        {listo && <p role="status" className="aviso" style={{ margin: 0, background: 'var(--ok-fondo)', color: 'var(--ok-texto)', fontWeight: 800 }}>Listo: el archivo quedó en tus descargas.</p>}

        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-sec" disabled={ocupado} onClick={onCerrar}>{listo ? 'Cerrar' : 'Cancelar'}</button>
          <button type="button" className="btn" autoFocus disabled={ocupado || fechasAlReves} onClick={descargar}>{ocupado ? 'Generando…' : formato === 'xlsx' ? 'DESCARGAR EXCEL' : 'DESCARGAR CSV'}</button>
        </div>
      </div>
    </dialog>
  )
}
