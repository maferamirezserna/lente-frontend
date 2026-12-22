import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { createPortal } from 'react-dom'
import { api, guardarArchivo } from '../api/client'
import { crearXlsx } from '../api/xlsx'
import type { CuentaEstudiante, ResultadoCarga } from '../api/types'
import { ErrorCaja } from './ui'

// Fase 3: carga masiva de estudiantes desde la plantilla y entrega de credenciales.
// Las claves llegan UNA sola vez: el servidor solo guarda su cifrado. Por eso la ventana
// ofrece imprimirlas en tarjetas o descargarlas antes de cerrarla.

export const DIRECCION = 'lente.interlabit.net'

// Excel ejecuta como fórmula una celda que empieza por = + - @ (o tabulador): se antepone «'».
function celdaCsv(v: string) {
  const seguro = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v
  return /[;"\r\n]/.test(seguro) ? `"${seguro.replace(/"/g, '""')}"` : seguro
}

export function csvCredenciales(cuentas: CuentaEstudiante[]) {
  const filas = [['nombre', 'usuario', 'clave', 'direccion'], ...cuentas.map((c) => [c.nombre, c.usuario, c.clave_temporal, DIRECCION])]
  // BOM + punto y coma: Excel en español lo abre con tildes y en columnas
  return '﻿' + filas.map((f) => f.map(celdaCsv).join(';')).join('\r\n') + '\r\n'
}

// Mismas columnas que el CSV, con los títulos de la ventana. Va como Excel real (.xlsx):
// el CSV hay que importarlo con el separador correcto, el .xlsx se abre con doble clic.
export function filasCredenciales(cuentas: CuentaEstudiante[]) {
  return [['Estudiante', 'Usuario', 'Clave', 'Dirección'], ...cuentas.map((c) => [c.nombre, c.usuario, c.clave_temporal, DIRECCION])]
}

export function xlsxCredenciales(cuentas: CuentaEstudiante[]) {
  return crearXlsx(filasCredenciales(cuentas), 'Credenciales', [38, 22, 22, 26])
}

function Tarjetas({ cuentas }: { cuentas: CuentaEstudiante[] }) {
  // Solo se ve al imprimir (styles.css: .zona-impresion). Va fuera de #root para imprimir solo esto.
  return createPortal(
    <div className="zona-impresion" aria-hidden="true">
      <div className="tarjetas-cuenta">
        {cuentas.map((c) => (
          <div key={c.estudiante_id} className="tarjeta-cuenta">
            <div className="tarjeta-marca">LENTE</div>
            <div className="tarjeta-nombre">{c.nombre}</div>
            <div className="tarjeta-dato"><span>Usuario</span><strong>{c.usuario}</strong></div>
            <div className="tarjeta-dato"><span>Clave</span><strong>{c.clave_temporal}</strong></div>
            <div className="tarjeta-pie">Entra en <strong>{DIRECCION}</strong> · Guarda esta tarjeta</div>
          </div>
        ))}
      </div>
    </div>,
    document.body,
  )
}

export function VentanaCredenciales({ cuentas, titulo, onCerrar }: { cuentas: CuentaEstudiante[] | null; titulo: string; onCerrar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [guardadas, setGuardadas] = useState(false)
  const [seguro, setSeguro] = useState(false)
  const abierto = !!cuentas?.length

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (abierto && !d.open) { setGuardadas(false); setSeguro(false); d.showModal() }
    if (!abierto && d.open) d.close()
  }, [abierto])

  function cerrar() {
    if (!guardadas && !seguro) { setSeguro(true); return }
    onCerrar()
  }

  function imprimir() { setGuardadas(true); window.print() }
  function descargarCsv() {
    setGuardadas(true)
    guardarArchivo(new Blob([csvCredenciales(cuentas || [])], { type: 'text/csv;charset=utf-8' }), 'LENTE_credenciales_estudiantes.csv')
  }

  function descargarXlsx() {
    setGuardadas(true)
    guardarArchivo(xlsxCredenciales(cuentas || []), 'LENTE_credenciales_estudiantes.xlsx')
  }

  return (
    <dialog ref={ref} className="dialogo dialogo-ancho" aria-labelledby="credenciales-titulo" onCancel={(e) => { e.preventDefault(); cerrar() }}>
      {abierto && cuentas && (
        <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2 id="credenciales-titulo" style={{ margin: 0, fontWeight: 900, fontSize: 20, lineHeight: 1.25 }}>{titulo}</h2>
          <div className="aviso" style={{ background: 'var(--aviso-fondo)', color: 'var(--aviso-texto)' }}>
            <strong>Estas claves no se volverán a mostrar.</strong> Imprímelas o descárgalas antes de cerrar. Si un estudiante pierde la suya, usa «Restablecer clave».
          </div>
          <div style={{ maxHeight: '45vh', overflow: 'auto', border: '2px solid var(--borde)', borderRadius: 14 }}>
            <table className="tabla-adaptable" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
              <thead>
                <tr style={{ background: '#F9FAFB', textAlign: 'left' }}>
                  <th style={{ padding: '8px 10px' }}>Estudiante</th><th style={{ padding: '8px 10px' }}>Usuario</th><th style={{ padding: '8px 10px' }}>Clave</th>
                </tr>
              </thead>
              <tbody>
                {cuentas.map((c) => (
                  <tr key={c.estudiante_id} style={{ borderTop: '1px solid var(--borde)' }}>
                    <td data-etiqueta="Estudiante" style={{ padding: '8px 10px', fontWeight: 800 }}>{c.nombre}</td>
                    <td data-etiqueta="Usuario" style={{ padding: '8px 10px', fontFamily: 'ui-monospace, Consolas, monospace' }}>{c.usuario}</td>
                    <td data-etiqueta="Clave" style={{ padding: '8px 10px', fontFamily: 'ui-monospace, Consolas, monospace', fontWeight: 800 }}>{c.clave_temporal}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p style={{ margin: 0, fontWeight: 700, fontSize: 13.5, color: 'var(--gris)' }}>Los estudiantes entran en <strong>{DIRECCION}</strong> con su usuario y clave.</p>
          {seguro && !guardadas && <div role="alert" className="aviso aviso-error">Aún no imprimiste ni descargaste las claves. Si cierras, tendrás que restablecerlas. Pulsa «Cerrar» otra vez para cerrar de todos modos.</div>}
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-sec" onClick={cerrar}>Cerrar</button>
            <button type="button" className="btn btn-sec" onClick={descargarXlsx}>DESCARGAR EXCEL</button>
            <button type="button" className="btn btn-sec" onClick={descargarCsv}>DESCARGAR CSV</button>
            <button type="button" className="btn" autoFocus onClick={imprimir}>IMPRIMIR TARJETAS</button>
          </div>
          <Tarjetas cuentas={cuentas} />
        </div>
      )}
    </dialog>
  )
}

// Panel de carga: 1) descargar la plantilla, 2) elegir el archivo, 3) revisar la vista previa y confirmar.
export function CargaMasiva({ cursoId, alCrear, alCerrar }: { cursoId: string; alCrear: (cuentas: CuentaEstudiante[]) => void; alCerrar: () => void }) {
  const [archivo, setArchivo] = useState<File | null>(null)
  const [previa, setPrevia] = useState<ResultadoCarga | null>(null)
  const [ocupado, setOcupado] = useState<'' | 'xlsx' | 'csv' | 'leyendo' | 'creando'>('')
  const [error, setError] = useState<unknown>(null)
  const entrada = useRef<HTMLInputElement>(null)

  async function plantilla(formato: 'xlsx' | 'csv') {
    setOcupado(formato)
    setError(null)
    try { await api.descargar(`/cursos/${cursoId}/estudiantes/plantilla?formato=${formato}`, `LENTE_plantilla_estudiantes.${formato}`) }
    catch (e) { setError(e) } finally { setOcupado('') }
  }

  async function elegir(ev: ChangeEvent<HTMLInputElement>) {
    const f = ev.target.files?.[0]
    ev.target.value = ''            // permite volver a elegir el mismo archivo después de corregirlo
    if (!f) return
    setArchivo(f)
    setPrevia(null)
    setError(null)
    setOcupado('leyendo')
    try { setPrevia(await api.subir<ResultadoCarga>(`/cursos/${cursoId}/estudiantes/carga`, f)) }
    catch (e) { setError(e); setArchivo(null) } finally { setOcupado('') }
  }

  async function confirmar() {
    if (!archivo) return
    setOcupado('creando')
    setError(null)
    try {
      const r = await api.subir<ResultadoCarga>(`/cursos/${cursoId}/estudiantes/carga?confirmar=true`, archivo)
      alCrear(r.credenciales)
    } catch (e) { setError(e) } finally { setOcupado('') }
  }

  const paso = (n: number, texto: string) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <span aria-hidden="true" style={{ width: 28, height: 28, borderRadius: '50%', background: 'var(--hielo)', color: 'var(--cobalto-borde)', fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{n}</span>
      <strong style={{ fontWeight: 900, fontSize: 16 }}>{texto}</strong>
    </div>
  )

  return (
    <section aria-label="Cargar estudiantes desde un archivo" className="card aparecer" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 16, borderColor: 'var(--celeste-suave)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <span className="kicker">Cargar estudiantes desde un archivo</span>
        <button type="button" onClick={alCerrar} aria-label="Cerrar la carga" style={{ width: 36, height: 36, borderRadius: 10, border: 0, background: '#F3F4F6', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#4B5563" strokeWidth="3" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </div>

      {paso(1, 'Descarga la plantilla y llénala')}
      <p style={{ margin: 0, fontWeight: 600, fontSize: 14, lineHeight: 1.5, color: '#374151' }}>
        Tiene dos columnas: <strong>nombre_completo</strong> y <strong>grado</strong> (de 3 a 11, o vacío). Un estudiante por fila y
        <strong> borra las filas de ejemplo</strong>. Máximo 500 estudiantes.
      </p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button type="button" className="btn btn-sec btn-peq" disabled={!!ocupado} onClick={() => plantilla('xlsx')}>{ocupado === 'xlsx' ? 'Descargando…' : 'PLANTILLA EXCEL (.xlsx)'}</button>
        <button type="button" className="btn btn-sec btn-peq" disabled={!!ocupado} onClick={() => plantilla('csv')}>{ocupado === 'csv' ? 'Descargando…' : 'PLANTILLA CSV'}</button>
      </div>

      {paso(2, 'Sube el archivo lleno')}
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <input ref={entrada} id="archivo-estudiantes" type="file" accept=".xlsx,.csv" onChange={elegir} style={{ display: 'none' }} />
        <button type="button" className="btn btn-peq" disabled={!!ocupado} onClick={() => entrada.current?.click()}>{ocupado === 'leyendo' ? 'Revisando…' : archivo ? 'ELEGIR OTRO ARCHIVO' : 'ELEGIR ARCHIVO'}</button>
        {archivo && <span style={{ fontWeight: 700, fontSize: 13.5, color: 'var(--gris)', overflowWrap: 'anywhere' }}>{archivo.name}</span>}
      </div>
      <p style={{ margin: 0, fontWeight: 600, fontSize: 13, color: 'var(--gris)' }}>Primero verás una vista previa. Nada se guarda hasta que confirmes.</p>

      <ErrorCaja error={error} />

      {previa && (
        <>
          {paso(3, 'Revisa y confirma')}
          {previa.avisos.map((a) => <div key={a} className="aviso aviso-info">{a}</div>)}
          {previa.validas.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ fontWeight: 900, fontSize: 14, color: 'var(--ok-texto)' }}>Se cargarán {previa.validas.length} {previa.validas.length === 1 ? 'estudiante' : 'estudiantes'}</span>
              <div style={{ maxHeight: 240, overflow: 'auto', border: '2px solid var(--borde)', borderRadius: 14 }}>
                <table className="tabla-adaptable" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                  <thead><tr style={{ background: '#F9FAFB', textAlign: 'left' }}><th style={{ padding: '8px 10px', width: 60 }}>Fila</th><th style={{ padding: '8px 10px' }}>Nombre</th><th style={{ padding: '8px 10px', width: 90 }}>Grado</th></tr></thead>
                  <tbody>
                    {previa.validas.map((v) => (
                      <tr key={v.fila} style={{ borderTop: '1px solid var(--borde)' }}>
                        <td data-etiqueta="Fila" style={{ padding: '6px 10px', color: 'var(--gris)' }}>{v.fila}</td>
                        <td data-etiqueta="Nombre" style={{ padding: '6px 10px', fontWeight: 800 }}>{v.nombre}</td>
                        <td data-etiqueta="Grado" style={{ padding: '6px 10px' }}>{v.grado != null ? `${v.grado}.°` : 'Sin grado'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          {previa.omitidas.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ fontWeight: 900, fontSize: 14, color: 'var(--mejorar-texto)' }}>No se cargarán {previa.omitidas.length} {previa.omitidas.length === 1 ? 'fila' : 'filas'}</span>
              <div style={{ maxHeight: 200, overflow: 'auto', border: '2px solid var(--borde)', borderRadius: 14 }}>
                <table className="tabla-adaptable" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                  <thead><tr style={{ background: '#F9FAFB', textAlign: 'left' }}><th style={{ padding: '8px 10px', width: 60 }}>Fila</th><th style={{ padding: '8px 10px' }}>Nombre</th><th style={{ padding: '8px 10px' }}>Motivo</th></tr></thead>
                  <tbody>
                    {previa.omitidas.map((o) => (
                      <tr key={o.fila} style={{ borderTop: '1px solid var(--borde)' }}>
                        <td data-etiqueta="Fila" style={{ padding: '6px 10px', color: 'var(--gris)' }}>{o.fila}</td>
                        <td data-etiqueta="Nombre" style={{ padding: '6px 10px', fontWeight: 800 }}>{o.nombre || '—'}</td>
                        <td data-etiqueta="Motivo" style={{ padding: '6px 10px' }}>{o.motivo}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-sec" disabled={ocupado === 'creando'} onClick={alCerrar}>Cancelar</button>
            {previa.validas.length > 0 && (
              <button type="button" className="btn" disabled={!!ocupado} onClick={confirmar}>
                {ocupado === 'creando' ? 'CREANDO CUENTAS…' : `CARGAR ${previa.validas.length} Y CREAR SUS CUENTAS`}
              </button>
            )}
          </div>
        </>
      )}
    </section>
  )
}
