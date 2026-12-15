import { useRef, useState, type ReactNode } from 'react'
import { api } from '../api/client'
import type { ClaveEjercicio, DatosEjercicio, EjercicioDocente, MomentoDocente, ParteDocente, TipoEjercicio } from '../api/types'
import { Cargando, ErrorCaja, Pagina, Volver, useDatos } from '../components/ui'
import { TextoRico } from '../components/TextoRico'
import { SubirImagen } from '../components/SubirImagen'

// Editor de los momentos 1 y 2 (contenido del docente, como su biblioteca): partes con su teoría
// y tiempo mínimo, y ejercicios con sus opciones, la clave de respuesta y la retroalimentación.
// Una clave vacía queda PENDIENTE: la respuesta se guarda y se califica cuando se complete.

const TIPOS: Record<TipoEjercicio, string> = {
  lectura: 'Lectura', seleccion_unica: 'Selección única', seleccion_multiple: 'Selección múltiple',
  ordenar: 'Ordenar', relacionar: 'Relacionar', completar_tabla: 'Tabla para completar',
  abierta_corta: 'Abierta corta', abierta_ia: 'Abierta con IA',
}
const CALIFICABLES: TipoEjercicio[] = ['seleccion_unica', 'seleccion_multiple', 'ordenar', 'relacionar', 'completar_tabla']
const LETRAS = 'ABCDEFGHIJ'
const lineas = (t: string) => t.split('\n').map((x) => x.trim()).filter(Boolean)

// ¿La clave ya dice cuál es la respuesta correcta? (ordenar y relacionar quedan vacíos mientras falte elegir)
const claveCompleta = (c: ClaveEjercicio | null) => !!c && (!!c.opcion || !!c.opciones?.length || !!c.orden?.length || !!c.pares?.length
  || !!c.celdas?.some((f) => f.some((k) => !!k?.length)))

function Campo({ etiqueta, children, ayuda }: { etiqueta: string; children: ReactNode; ayuda?: string }) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <span className="etiqueta">{etiqueta}</span>
      {children}
      {ayuda && <span style={{ fontWeight: 700, fontSize: 12.5, color: 'var(--gris-claro)' }}>{ayuda}</span>}
    </label>
  )
}

// ---------------------------------------------------------------- datos y clave por tipo

function EditorOpciones({ datos, clave, multiple, onCambio }: { datos: DatosEjercicio; clave: ClaveEjercicio | null; multiple: boolean; onCambio: (d: DatosEjercicio, c: ClaveEjercicio | null) => void }) {
  const opciones = datos.opciones || []
  const [texto, setTexto] = useState(opciones.join('\n'))
  const marcadas = multiple ? clave?.opciones || [] : clave?.opcion ? [clave.opcion] : []
  const marcar = (n: number) => {
    if (multiple) {
      const nuevas = marcadas.includes(n) ? marcadas.filter((x) => x !== n) : [...marcadas, n].sort((a, b) => a - b)
      onCambio(datos, nuevas.length ? { opciones: nuevas } : null)
    } else onCambio(datos, { opcion: n })
  }
  return (
    <>
      <Campo etiqueta="Opciones" ayuda="Una opción por línea. La letra (A, B, C…) se pone sola.">
        <textarea className="campo" rows={Math.max(3, opciones.length + 1)} value={texto} onChange={(e) => { setTexto(e.target.value); onCambio({ ...datos, opciones: lineas(e.target.value) }, null) }} />
      </Campo>
      <Campo etiqueta={multiple ? 'Respuestas correctas (puedes marcar varias)' : 'Respuesta correcta'}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {opciones.map((o, i) => (
            <label key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontWeight: 700, fontSize: 14 }}>
              <input type={multiple ? 'checkbox' : 'radio'} name="correcta" checked={marcadas.includes(i + 1)} onChange={() => marcar(i + 1)} style={{ marginTop: 3 }} />
              <span><b>{LETRAS[i]}.</b> {o}</span>
            </label>
          ))}
        </div>
      </Campo>
    </>
  )
}

function EditorOrdenar({ datos, clave, onCambio }: { datos: DatosEjercicio; clave: ClaveEjercicio | null; onCambio: (d: DatosEjercicio, c: ClaveEjercicio | null) => void }) {
  const items = datos.items || []
  const [texto, setTexto] = useState(items.join('\n'))
  // posicion[i] = lugar correcto (1 = la más importante) del ítem i. Estado propio para no perder
  // lo elegido mientras la clave está incompleta.
  const [posicion, setPosicion] = useState<number[]>(() => items.map((_, i) => (clave?.orden?.length ? clave.orden.indexOf(i + 1) + 1 : 0)))
  const cambiarPos = (i: number, p: number) => {
    const pos = items.map((_, j) => (j === i ? p : posicion[j] === p ? 0 : posicion[j] || 0))
    setPosicion(pos)
    onCambio(datos, pos.every((x) => x > 0) ? { orden: pos.map((_, k) => pos.indexOf(k + 1) + 1) } : { orden: [] })
  }
  return (
    <>
      <Campo etiqueta="Ideas (en el orden en que las ve el estudiante)" ayuda="Una idea por línea.">
        <textarea className="campo" rows={Math.max(4, items.length + 1)} value={texto} onChange={(e) => { setTexto(e.target.value); onCambio({ ...datos, items: lineas(e.target.value) }, null) }} />
      </Campo>
      <Campo etiqueta="Clave: el lugar correcto de cada idea (1 = la más importante o la más general)">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {items.map((x, i) => (
            <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <select className="campo" aria-label={`Lugar de la idea ${i + 1}`} value={posicion[i] || ''} onChange={(e) => cambiarPos(i, Number(e.target.value))} style={{ width: 72, minHeight: 40, padding: '4px 8px' }}>
                <option value="">—</option>
                {items.map((_, k) => <option key={k} value={k + 1}>{k + 1}</option>)}
              </select>
              <span style={{ fontWeight: 700, fontSize: 13.5 }}>{x}</span>
            </div>
          ))}
        </div>
      </Campo>
    </>
  )
}

function EditorRelacionar({ datos, clave, onCambio }: { datos: DatosEjercicio; clave: ClaveEjercicio | null; onCambio: (d: DatosEjercicio, c: ClaveEjercicio | null) => void }) {
  const izq = datos.izquierda || [], der = datos.derecha || []
  const [ti, setTi] = useState(izq.join('\n'))
  const [td, setTd] = useState(der.join('\n'))
  const [pares, setPares] = useState<number[]>(() => (clave?.pares && clave.pares.length === izq.length ? clave.pares : izq.map(() => 0)))
  return (
    <>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 260px' }}><Campo etiqueta="Columna izquierda (una por línea)"><textarea className="campo" rows={5} value={ti} onChange={(e) => { setTi(e.target.value); onCambio({ ...datos, izquierda: lineas(e.target.value) }, null) }} /></Campo></div>
        <div style={{ flex: '1 1 260px' }}><Campo etiqueta="Columna derecha (una por línea)"><textarea className="campo" rows={5} value={td} onChange={(e) => { setTd(e.target.value); onCambio({ ...datos, derecha: lineas(e.target.value) }, null) }} /></Campo></div>
      </div>
      <Campo etiqueta="Clave: qué letra de la derecha va con cada elemento">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {izq.map((x, i) => (
            <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <select className="campo" aria-label={`Pareja de ${i + 1}`} value={pares[i] || ''} onChange={(e) => { const p = izq.map((_, j) => (j === i ? Number(e.target.value) : pares[j] || 0)); setPares(p); onCambio(datos, p.every((v) => v > 0) ? { pares: p } : { pares: [] }) }} style={{ width: 72, minHeight: 40, padding: '4px 8px' }}>
                <option value="">—</option>
                {der.map((_, k) => <option key={k} value={k + 1}>{LETRAS[k]}</option>)}
              </select>
              <span style={{ fontWeight: 700, fontSize: 13.5 }}>{i + 1}. {x}</span>
            </div>
          ))}
        </div>
      </Campo>
    </>
  )
}

function EditorTabla({ datos, clave, onCambio }: { datos: DatosEjercicio; clave: ClaveEjercicio | null; onCambio: (d: DatosEjercicio, c: ClaveEjercicio | null) => void }) {
  const columnas = datos.columnas || [], filas = datos.filas || []
  const celdas = clave?.celdas && clave.celdas.length === filas.length ? clave.celdas : filas.map((f) => f.map(() => null))
  const ponerCelda = (i: number, j: number, fija: string | null) => {
    const nf = filas.map((f, x) => (x === i ? f.map((c, y) => (y === j ? fija : c)) : f))
    const nc = celdas.map((f, x) => (x === i ? f.map((c, y) => (y === j ? (fija === null ? c ?? [] : null) : c)) : f))
    onCambio({ ...datos, filas: nf }, { celdas: nc })
  }
  const ponerClave = (i: number, j: number, t: string) => onCambio(datos, { celdas: celdas.map((f, x) => (x === i ? f.map((c, y) => (y === j ? t.split(',').map((k) => k.trim()).filter(Boolean) : c)) : f)) })
  return (
    <>
      <Campo etiqueta="Columnas" ayuda="Separadas por comas.">
        <input className="campo" value={columnas.join(', ')} onChange={(e) => { const cs = e.target.value.split(',').map((c) => c.trim()); onCambio({ ...datos, columnas: cs, filas: filas.map((f) => cs.map((_, j) => f[j] ?? null)) }, null) }} />
      </Campo>
      <span className="etiqueta">Celdas: escribe el texto fijo o marca «para completar» y pon las palabras clave que cuentan como correctas (separadas por comas; sin importar tildes ni mayúsculas).</span>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ borderCollapse: 'separate', borderSpacing: 6, minWidth: 560 }}>
          <thead><tr>{columnas.map((c, j) => <th key={j} style={{ textAlign: 'left', fontSize: 13 }}>{c}</th>)}<th /></tr></thead>
          <tbody>
            {filas.map((f, i) => (
              <tr key={i}>
                {f.map((fija, j) => (
                  <td key={j} style={{ verticalAlign: 'top', minWidth: 160 }}>
                    <label style={{ display: 'flex', gap: 6, fontSize: 12, fontWeight: 800, color: 'var(--gris)', marginBottom: 4 }}>
                      <input type="checkbox" checked={fija === null} onChange={(e) => ponerCelda(i, j, e.target.checked ? null : '')} />para completar
                    </label>
                    {fija === null
                      ? <input className="campo" aria-label="Palabras clave" placeholder="palabras clave" value={(celdas[i]?.[j] || []).join(', ')} onChange={(e) => ponerClave(i, j, e.target.value)} style={{ minHeight: 40, padding: '6px 10px', fontSize: 14, background: '#F7F9FF' }} />
                      : <input className="campo" aria-label="Texto fijo" value={fija} onChange={(e) => ponerCelda(i, j, e.target.value)} style={{ minHeight: 40, padding: '6px 10px', fontSize: 14, fontWeight: 900 }} />}
                  </td>
                ))}
                <td><button type="button" className="btn btn-sec btn-peq" aria-label="Quitar fila" onClick={() => onCambio({ ...datos, filas: filas.filter((_, x) => x !== i) }, { celdas: celdas.filter((_, x) => x !== i) })}>✕</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button type="button" className="btn btn-sec btn-peq" style={{ alignSelf: 'flex-start' }} onClick={() => onCambio({ ...datos, filas: [...filas, columnas.map((_, j) => (j === 0 ? '' : null))] }, { celdas: [...celdas, columnas.map((_, j) => (j === 0 ? null : []))] })}>+ Agregar fila</button>
    </>
  )
}

// ---------------------------------------------------------------- un ejercicio

function EditorEjercicio({ ej, n, total, onGuardado, onMover, onBorrar }: { ej: EjercicioDocente; n: number; total: number; onGuardado: () => void; onMover: (d: -1 | 1) => void; onBorrar: () => void }) {
  const [abierto, setAbierto] = useState(false)
  const [f, setF] = useState(() => ({ enunciado: ej.enunciado, datos: ej.datos, clave: ej.clave, retroalimentacion: ej.retroalimentacion || '', criterios_ia: ej.criterios_ia || '', max_intentos: ej.max_intentos }))
  const [pendiente, setPendiente] = useState(ej.clave === null)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [ok, setOk] = useState(false)
  const calificable = CALIFICABLES.includes(ej.tipo)
  // Al marcar la respuesta correcta, «Clave PENDIENTE» se quita sola; si la clave queda incompleta, vuelve
  const cambiar = (datos: DatosEjercicio, clave: ClaveEjercicio | null) => { setF((x) => ({ ...x, datos, clave })); setPendiente(!claveCompleta(clave)); setOk(false) }

  async function guardar() {
    if (calificable && !pendiente && !claveCompleta(f.clave)) {
      setError(new Error('Falta marcar la respuesta correcta. Márcala, o deja el ejercicio como «Clave PENDIENTE».'))
      return
    }
    setOcupado(true); setError(null); setOk(false)
    try {
      await api.patch(`/ejercicios/${ej.id}`, {
        enunciado: f.enunciado, datos: f.datos, clave: calificable && !pendiente ? f.clave : null,
        retroalimentacion: f.retroalimentacion.trim() || null, criterios_ia: f.criterios_ia.trim() || null, max_intentos: f.max_intentos,
      })
      setOk(true)
      onGuardado()
    } catch (e) { setError(e) } finally { setOcupado(false) }
  }

  return (
    <div style={{ borderRadius: 16, border: '2px solid var(--borde)', background: '#FFFFFF' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', flexWrap: 'wrap' }}>
        <span style={{ width: 28, height: 28, borderRadius: 8, background: 'var(--cobalto)', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: 13 }}>{n}</span>
        <button type="button" onClick={() => setAbierto((x) => !x)} style={{ flex: '1 1 240px', textAlign: 'left', border: 0, background: 'transparent', font: 'inherit', cursor: 'pointer', padding: 0 }}>
          <b>{TIPOS[ej.tipo]}</b> · <span style={{ color: 'var(--gris)' }}>{ej.enunciado.replace(/\*\*/g, '').slice(0, 90)}{ej.enunciado.length > 90 ? '…' : ''}</span>
        </button>
        {ej.clave_pendiente && <span className="chip" style={{ background: '#FFF4E5', color: '#8A4B00' }}>Clave PENDIENTE</span>}
        {ej.respuestas > 0 && <span className="chip" style={{ background: 'var(--hielo)', color: 'var(--cobalto-borde)' }}>{ej.respuestas} resp.</span>}
        <button type="button" className="btn btn-sec btn-peq" aria-label="Subir" disabled={n === 1} onClick={() => onMover(-1)}>↑</button>
        <button type="button" className="btn btn-sec btn-peq" aria-label="Bajar" disabled={n === total} onClick={() => onMover(1)}>↓</button>
        <button type="button" className="btn btn-sec btn-peq" onClick={() => setAbierto((x) => !x)}>{abierto ? 'Cerrar' : '✎ Editar'}</button>
      </div>
      {abierto && (
        <div style={{ padding: '4px 14px 16px', display: 'flex', flexDirection: 'column', gap: 12, borderTop: '2px solid var(--borde)' }}>
          <Campo etiqueta="Enunciado" ayuda="**negrilla** · párrafos separados por una línea en blanco.">
            <textarea className="campo" rows={4} value={f.enunciado} onChange={(e) => setF((x) => ({ ...x, enunciado: e.target.value }))} />
          </Campo>
          {ej.tipo === 'lectura' && <Campo etiqueta="Texto para leer"><textarea className="campo" rows={8} value={f.datos.texto || ''} onChange={(e) => cambiar({ ...f.datos, texto: e.target.value }, null)} /></Campo>}
          {(ej.tipo === 'seleccion_unica' || ej.tipo === 'seleccion_multiple') && <EditorOpciones datos={f.datos} clave={f.clave} multiple={ej.tipo === 'seleccion_multiple'} onCambio={cambiar} />}
          {ej.tipo === 'ordenar' && <EditorOrdenar datos={f.datos} clave={f.clave} onCambio={cambiar} />}
          {ej.tipo === 'relacionar' && <EditorRelacionar datos={f.datos} clave={f.clave} onCambio={cambiar} />}
          {ej.tipo === 'completar_tabla' && <EditorTabla datos={f.datos} clave={f.clave} onCambio={cambiar} />}
          {ej.tipo === 'abierta_ia' && <Campo etiqueta="Criterios para la IA" ayuda="Qué debe tener una buena respuesta. La IA no le da la respuesta al estudiante: lo guía con una pregunta."><textarea className="campo" rows={3} value={f.criterios_ia} onChange={(e) => setF((x) => ({ ...x, criterios_ia: e.target.value }))} /></Campo>}
          {calificable && (
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontWeight: 800 }}>
              <input type="checkbox" checked={pendiente} onChange={(e) => setPendiente(e.target.checked)} />
              Clave PENDIENTE (las respuestas se guardan y se califican cuando la completes)
            </label>
          )}
          {ej.tipo !== 'lectura' && (
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ flex: '3 1 300px' }}><Campo etiqueta="Retroalimentación (se muestra después de responder)"><textarea className="campo" rows={2} value={f.retroalimentacion} onChange={(e) => setF((x) => ({ ...x, retroalimentacion: e.target.value }))} /></Campo></div>
              <div style={{ flex: '1 1 120px' }}><Campo etiqueta="Intentos"><input className="campo" type="number" min={1} max={10} value={f.max_intentos} onChange={(e) => setF((x) => ({ ...x, max_intentos: Math.max(1, Math.min(10, Number(e.target.value) || 1)) }))} /></Campo></div>
            </div>
          )}
          <ErrorCaja error={error} />
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <button type="button" className="btn" disabled={ocupado} onClick={guardar}>{ocupado ? 'GUARDANDO…' : 'GUARDAR EJERCICIO'}</button>
            {ok && <span style={{ fontWeight: 800, color: 'var(--ok-texto)' }}>Guardado{ej.respuestas > 0 && calificable ? ': las respuestas ya guardadas se recalificaron' : ''}.</span>}
            <span style={{ flexGrow: 1 }} />
            <button type="button" className="btn btn-sec btn-peq" disabled={ej.respuestas > 0} title={ej.respuestas > 0 ? 'Tiene respuestas: no se puede borrar' : undefined} onClick={onBorrar}>Borrar</button>
          </div>
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- una parte

function EditorParte({ parte, total, onCambio, onMover }: { parte: ParteDocente; total: number; onCambio: () => void; onMover: (d: -1 | 1) => void }) {
  const [titulo, setTitulo] = useState(parte.titulo)
  const [contenido, setContenido] = useState(parte.contenido)
  const [minutos, setMinutos] = useState(parte.minutos_minimos == null ? '' : String(parte.minutos_minimos))
  const [vista, setVista] = useState(false)
  const [nuevoTipo, setNuevoTipo] = useState<TipoEjercicio>('seleccion_unica')
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [ok, setOk] = useState(false)
  const [conImagen, setConImagen] = useState(false)
  const cursor = useRef<number | null>(null)          // dónde estaba escribiendo; null = nunca hizo clic

  async function hacer(fn: () => Promise<unknown>) {
    setOcupado(true); setError(null)
    try { await fn(); onCambio() } catch (e) { setError(e) } finally { setOcupado(false) }
  }
  // La imagen va en su propio párrafo, donde estaba el cursor (o al final si no ha hecho clic en la teoría).
  function ponerImagen(linea: string) {
    const pos = Math.min(cursor.current ?? contenido.length, contenido.length)
    const antes = contenido.slice(0, pos).replace(/\s+$/, ''), despues = contenido.slice(pos).replace(/^\s+/, '')
    setContenido([antes, linea, despues].filter(Boolean).join('\n\n'))
    setOk(false); setVista(true); setConImagen(true)
  }
  const guardar = () => hacer(async () => { await api.patch(`/partes/${parte.id}`, { titulo, contenido, minutos_minimos: minutos === '' ? null : Number(minutos) }); setOk(true); setConImagen(false) })
  const vacio = (t: TipoEjercicio): DatosEjercicio => (
    t === 'seleccion_unica' || t === 'seleccion_multiple' ? { opciones: ['Opción 1', 'Opción 2'] }
      : t === 'ordenar' ? { items: ['Idea 1', 'Idea 2'] }
        : t === 'relacionar' ? { izquierda: ['Elemento 1', 'Elemento 2'], derecha: ['Opción A', 'Opción B'] }
          : t === 'completar_tabla' ? { columnas: ['Aspecto', 'Texto A', 'Texto B'], filas: [['Aspecto 1', null, null]] }
            : t === 'lectura' ? { texto: '' } : {})
  const ids = parte.ejercicios.map((e) => e.id)
  const mover = (i: number, d: -1 | 1) => { const o = [...ids]; [o[i], o[i + d]] = [o[i + d], o[i]]; hacer(() => api.put(`/partes/${parte.id}/orden`, { ids: o })) }

  return (
    <section className="card" style={{ borderRadius: 22, padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <span className="kicker" style={{ flexGrow: 1 }}>Parte {parte.orden}</span>
        <button type="button" className="btn btn-sec btn-peq" aria-label="Subir parte" disabled={parte.orden === 1 || ocupado} onClick={() => onMover(-1)}>↑</button>
        <button type="button" className="btn btn-sec btn-peq" aria-label="Bajar parte" disabled={parte.orden === total || ocupado} onClick={() => onMover(1)}>↓</button>
      </div>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ flex: '3 1 300px' }}><Campo etiqueta="Título"><input className="campo" value={titulo} onChange={(e) => { setTitulo(e.target.value); setOk(false) }} /></Campo></div>
        <div style={{ flex: '1 1 160px' }}><Campo etiqueta="Tiempo mínimo (minutos)" ayuda="Vacío = sin tiempo mínimo."><input className="campo" type="number" min={0} max={180} value={minutos} onChange={(e) => { setMinutos(e.target.value); setOk(false) }} /></Campo></div>
      </div>
      <Campo etiqueta="Teoría" ayuda="## título · **negrilla** · - lista · párrafos separados por una línea en blanco. Las imágenes son opcionales: usa «Agregar imagen».">
        <textarea onSelect={(e) => { cursor.current = e.currentTarget.selectionStart }} className="campo" rows={vista ? 4 : 10} value={contenido} onChange={(e) => { setContenido(e.target.value); setOk(false) }} />
      </Campo>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <SubirImagen deshabilitado={ocupado} onLista={ponerImagen} />
        <button type="button" className="btn btn-sec btn-peq" onClick={() => setVista((v) => !v)}>{vista ? 'Ocultar vista previa' : 'Ver cómo la ve el estudiante'}</button>
      </div>
      {conImagen && <div role="status" className="aviso aviso-info">Imagen agregada. Oprime <b>GUARDAR PARTE</b> para que la vean los estudiantes.</div>}
      {vista && <div style={{ padding: 14, borderRadius: 14, background: '#F8FAFC', border: '2px solid #EEF0F3' }}><TextoRico texto={contenido} /></div>}
      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
        <button type="button" className="btn" disabled={ocupado} onClick={guardar}>GUARDAR PARTE</button>
        {ok && <span style={{ fontWeight: 800, color: 'var(--ok-texto)' }}>Guardada.</span>}
      </div>
      <ErrorCaja error={error} />
      <h3 style={{ margin: '6px 0 0', fontWeight: 900, fontSize: 17 }}>Ejercicios</h3>
      {parte.ejercicios.map((ej, i) => (
        <EditorEjercicio key={ej.id} ej={ej} n={i + 1} total={parte.ejercicios.length} onGuardado={onCambio}
          onMover={(d) => mover(i, d)} onBorrar={() => { if (window.confirm('¿Borrar este ejercicio?')) hacer(() => api.del(`/ejercicios/${ej.id}`)) }} />
      ))}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <select className="campo" aria-label="Tipo del nuevo ejercicio" value={nuevoTipo} onChange={(e) => setNuevoTipo(e.target.value as TipoEjercicio)} style={{ width: 240, minHeight: 44 }}>
          {(Object.keys(TIPOS) as TipoEjercicio[]).map((t) => <option key={t} value={t}>{TIPOS[t]}</option>)}
        </select>
        <button type="button" className="btn btn-sec" disabled={ocupado} onClick={() => hacer(() => api.post(`/partes/${parte.id}/ejercicios`, { tipo: nuevoTipo, enunciado: 'Escribe aquí la instrucción.', datos: vacio(nuevoTipo), clave: null }))}>+ AGREGAR EJERCICIO</button>
        <span style={{ flexGrow: 1 }} />
        <button type="button" className="btn btn-sec btn-peq" disabled={ocupado} onClick={() => { if (window.confirm('¿Borrar esta parte y sus ejercicios?')) hacer(() => api.del(`/partes/${parte.id}`)) }}>Borrar parte</button>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- página

export default function EditorMomentos() {
  const lista = useDatos(() => api.get<MomentoDocente[]>('/momentos'))
  const [elegido, setElegido] = useState(1)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const momentos = lista.datos || []
  const m = momentos.find((x) => x.numero === elegido)

  async function hacer(fn: () => Promise<unknown>) {
    setOcupado(true); setError(null)
    try { await fn(); lista.recargar() } catch (e) { setError(e) } finally { setOcupado(false) }
  }
  const moverParte = (i: number, d: -1 | 1) => {
    if (!m) return
    const o = m.partes.map((p) => p.id); [o[i], o[i + d]] = [o[i + d], o[i]]
    hacer(() => api.put(`/momentos/${m.id}/orden`, { ids: o }))
  }

  return (
    <Pagina>
      <Volver />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <span className="kicker">Contenido de los momentos</span>
        <h1 style={{ margin: 0, fontWeight: 900, fontSize: 32 }}>Editor de momentos</h1>
        <span style={{ fontWeight: 700, fontSize: 15, color: 'var(--gris)' }}>Es tu contenido para todos tus cursos; en cada curso lo habilitas desde la pestaña «Momentos».</span>
      </div>
      <ErrorCaja error={error || lista.error} />
      {lista.cargando && <Cargando texto="Cargando los momentos" />}
      {lista.datos && momentos.length < 2 && (
        <div className="card" style={{ borderRadius: 20, padding: 18, display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <span style={{ flex: '1 1 300px', fontWeight: 700 }}>Carga el contenido base de los momentos 1 y 2 (documentos de teoría y práctica) o crea uno vacío.</span>
          <button type="button" className="btn" disabled={ocupado} onClick={() => hacer(() => api.post('/momentos/cargar-base', {}))}>CARGAR CONTENIDO BASE</button>
          {[1, 2].filter((n) => !momentos.some((x) => x.numero === n)).map((n) => (
            <button key={n} type="button" className="btn btn-sec" disabled={ocupado} onClick={() => hacer(() => api.post('/momentos', { numero: n, titulo: n === 1 ? 'Teoría' : 'Practicar la teoría' }))}>CREAR MOMENTO {n} VACÍO</button>
          ))}
        </div>
      )}
      {momentos.length > 0 && (
        <div role="tablist" style={{ display: 'flex', gap: 8 }}>
          {momentos.map((x) => (
            <button key={x.numero} type="button" role="tab" aria-selected={elegido === x.numero} onClick={() => setElegido(x.numero)} className={elegido === x.numero ? 'btn btn-peq' : 'btn btn-sec btn-peq'}>
              Momento {x.numero}{x.claves_pendientes ? ` · ${x.claves_pendientes} pendientes` : ''}
            </button>
          ))}
        </div>
      )}
      {m && (
        <>
          <MomentoCabecera key={m.id} m={m} onGuardado={() => lista.recargar()} />
          {m.partes.map((p, i) => <EditorParte key={p.id} parte={p} total={m.partes.length} onCambio={() => lista.recargar()} onMover={(d) => moverParte(i, d)} />)}
          <button type="button" className="btn btn-sec" disabled={ocupado} style={{ alignSelf: 'flex-start' }} onClick={() => hacer(() => api.post(`/momentos/${m.id}/partes`, { titulo: `Parte ${m.partes.length + 1}`, contenido: '', minutos_minimos: 10 }))}>+ AGREGAR PARTE</button>
        </>
      )}
    </Pagina>
  )
}

function MomentoCabecera({ m, onGuardado }: { m: MomentoDocente; onGuardado: () => void }) {
  const [titulo, setTitulo] = useState(m.titulo)
  const [descripcion, setDescripcion] = useState(m.descripcion || '')
  const [error, setError] = useState<unknown>(null)
  const [ok, setOk] = useState(false)
  async function guardar() {
    setError(null)
    try { await api.patch(`/momentos/${m.id}`, { titulo, descripcion: descripcion.trim() || null }); setOk(true); onGuardado() } catch (e) { setError(e) }
  }
  return (
    <section className="card" style={{ borderRadius: 22, padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Campo etiqueta={`Título del Momento ${m.numero}`}><input className="campo" value={titulo} onChange={(e) => { setTitulo(e.target.value); setOk(false) }} /></Campo>
      <Campo etiqueta="Descripción (la ve el estudiante)"><textarea className="campo" rows={2} value={descripcion} onChange={(e) => { setDescripcion(e.target.value); setOk(false) }} /></Campo>
      <ErrorCaja error={error} />
      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
        <button type="button" className="btn btn-sec" onClick={guardar}>GUARDAR</button>
        {ok && <span style={{ fontWeight: 800, color: 'var(--ok-texto)' }}>Guardado.</span>}
        {m.claves_pendientes > 0 && <span className="chip" style={{ background: '#FFF4E5', color: '#8A4B00' }}>{m.claves_pendientes} {m.claves_pendientes === 1 ? 'clave pendiente' : 'claves pendientes'}</span>}
      </div>
    </section>
  )
}
