import { useRef, useState } from 'react'
import { api } from '../api/client'
import { Confirmar, ErrorCaja } from './ui'

// «Agregar imagen» en la teoría de una parte (opcional: una parte sin imagen funciona igual).
// El navegador achica la foto antes de enviarla (pesa menos y sube rápido); el servidor la
// vuelve a revisar y comprimir. Al final se pone en la teoría la línea ![descripción](ruta).

const LADO = 1600
// Nginx rechaza por defecto envíos de más de 1 MB: si la foto queda pesada, se baja la calidad
// y luego el tamaño hasta que quepa con margen.
const MAX_ENVIO = 900_000
const MAX_MB = 20
const NO_SE_LEE = 'No pudimos abrir esa imagen. Usa una foto JPG, PNG o WEBP. Si es una foto de iPhone (HEIC), conviértela antes a JPG.'

function achicar(archivo: File): Promise<string> {
  return new Promise((resolver, fallar) => {
    const url = URL.createObjectURL(archivo)
    const img = new Image()
    img.onload = () => {
      const dibujar = (lado: number, calidad: number) => {
        const escala = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight))
        const c = document.createElement('canvas')
        c.width = Math.round(img.naturalWidth * escala); c.height = Math.round(img.naturalHeight * escala)
        const g = c.getContext('2d')!
        g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, c.width, c.height)   // los PNG transparentes quedan con fondo blanco
        g.drawImage(img, 0, 0, c.width, c.height)
        return c.toDataURL('image/jpeg', calidad)
      }
      let datos = ''
      for (const [lado, calidad] of [[LADO, 0.85], [LADO, 0.72], [1200, 0.72], [1000, 0.65]]) {
        datos = dibujar(lado, calidad)
        if (datos.length <= MAX_ENVIO) break
      }
      URL.revokeObjectURL(url)
      resolver(datos)
    }
    img.onerror = () => { URL.revokeObjectURL(url); fallar(new Error(NO_SE_LEE)) }
    img.src = url
  })
}

export function SubirImagen({ deshabilitado, onLista }: { deshabilitado?: boolean; onLista: (linea: string) => void }) {
  const entrada = useRef<HTMLInputElement>(null)
  const [vista, setVista] = useState<string | null>(null)
  const [descripcion, setDescripcion] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [errorVentana, setErrorVentana] = useState<string | null>(null)

  async function elegir(archivo: File | undefined) {
    if (entrada.current) entrada.current.value = ''
    if (!archivo) return
    setError(null)
    if (archivo.size > MAX_MB * 1024 * 1024) { setError(new Error(`La imagen pesa más de ${MAX_MB} MB. Usa una más liviana.`)); return }
    try {
      setVista(await achicar(archivo))
      setDescripcion(''); setErrorVentana(null)
    } catch (e) { setError(e) }
  }

  async function poner() {
    const texto = descripcion.replace(/[[\]()\n\r]/g, ' ').replace(/\s+/g, ' ').trim()
    if (texto.length < 3) { setErrorVentana('Escribe una descripción corta: qué muestra la imagen.'); return }
    setOcupado(true); setErrorVentana(null)
    try {
      const r = await api.post<{ ruta: string }>('/momentos/imagenes', { datos_base64: vista })
      onLista(`![${texto}](${r.ruta})`)
      setVista(null)
    } catch (e) { setErrorVentana(e instanceof Error ? e.message : String(e)) } finally { setOcupado(false) }
  }

  return (
    <>
      <input ref={entrada} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => elegir(e.target.files?.[0])} />
      <button type="button" className="btn btn-sec btn-peq" disabled={deshabilitado || ocupado} onClick={() => entrada.current?.click()}>🖼️ Agregar imagen (opcional)</button>
      <ErrorCaja error={error} />
      <Confirmar abierto={!!vista} titulo="Agregar imagen a la teoría" si="PONER IMAGEN" ocupado={ocupado} onNo={() => setVista(null)} onSi={poner}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {vista && <img src={vista} alt="Vista previa de la imagen elegida" style={{ width: '100%', maxHeight: 260, objectFit: 'contain', borderRadius: 12, border: '2px solid #EEF0F3', background: '#F8FAFC' }} />}
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span style={{ fontWeight: 800 }}>¿Qué muestra la imagen?</span>
            <input className="campo" maxLength={300} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} placeholder="Ej.: portadas de El Tiempo y El Espectador sobre el mismo tema" />
          </label>
          <span style={{ fontSize: 14, color: 'var(--gris)' }}>La descripción la leen los estudiantes que usan lector de pantalla, y se muestra si la imagen no carga.</span>
          {errorVentana && <div role="alert" className="aviso aviso-error">{errorVentana}</div>}
        </div>
      </Confirmar>
    </>
  )
}
