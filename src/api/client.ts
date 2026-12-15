// Único módulo que habla con la API: agrega el token, maneja el 401 y traduce errores.
import { demoRequest } from './demo'
import { imagenDemo } from './demoMomentos'

const BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')
export const DEMO = import.meta.env.VITE_DEMO === '1'
const CLAVE_TOKEN = 'lente_token'
const CLAVE_SUPERVISION = 'lente_supervision'

export class ApiError extends Error {
  status: number
  campo?: string
  constructor(status: number, mensaje: string, campo?: string) {
    super(mensaje)
    this.status = status
    this.campo = campo
  }
}

// sessionStorage: los computadores del colegio son compartidos (guía del backend).
export const token = {
  leer: () => { try { return sessionStorage.getItem(CLAVE_TOKEN) } catch { return null } },
  guardar: (t: string) => { try { sessionStorage.setItem(CLAVE_TOKEN, t) } catch { /* sin almacenamiento */ } },
  borrar: () => { try { sessionStorage.removeItem(CLAVE_TOKEN) } catch { /* sin almacenamiento */ } },
}

// Administrador en modo supervisión: trabaja en los módulos de un profesor (cabecera X-Como-Profesor).
// El backend ignora la cabecera si quien la envía es un profesor.
export interface Supervisado { id: number; nombre: string }
export const supervision = {
  leer: (): Supervisado | null => { try { const v = sessionStorage.getItem(CLAVE_SUPERVISION); return v ? JSON.parse(v) : null } catch { return null } },
  guardar: (p: Supervisado) => { try { sessionStorage.setItem(CLAVE_SUPERVISION, JSON.stringify(p)) } catch { /* sin almacenamiento */ } },
  borrar: () => { try { sessionStorage.removeItem(CLAVE_SUPERVISION) } catch { /* sin almacenamiento */ } },
}

function mensajeDeError(status: number, data: unknown): { mensaje: string; campo?: string } {
  const detail = (data as { detail?: unknown } | null)?.detail
  if (typeof detail === 'string') return { mensaje: detail }
  if (Array.isArray(detail) && detail.length) {
    const d = detail[0] as { msg?: string; loc?: (string | number)[] }
    const campo = d.loc ? String(d.loc[d.loc.length - 1]) : undefined
    return { mensaje: d.msg || 'Revisa los datos.', campo }
  }
  if (status === 404) return { mensaje: 'No encontrado.' }
  if (status >= 500) return { mensaje: 'El servidor tuvo un problema. Intenta de nuevo en un momento.' }
  return { mensaje: 'Algo salió mal. Intenta de nuevo.' }
}

function cabeceras(json: boolean): Record<string, string> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (json) headers['Content-Type'] = 'application/json'
  const t = token.leer()
  if (t) headers.Authorization = `Bearer ${t}`
  const s = supervision.leer()
  if (s) headers['X-Como-Profesor'] = String(s.id)
  return headers
}

async function llamar(method: string, path: string, headers: Record<string, string>, body?: BodyInit): Promise<Response> {
  let res: Response
  try {
    res = await fetch(BASE + path, { method, headers, body })
  } catch {
    throw new ApiError(0, 'No hay conexión con el servidor. Revisa la VPN o la red de la universidad.')
  }
  if (!res.ok) {
    let data: unknown = null
    try { data = await res.json() } catch { /* respuesta sin cuerpo */ }
    const { mensaje, campo } = mensajeDeError(res.status, data)
    if (res.status === 401 && path !== '/auth/login') {
      token.borrar()
      window.dispatchEvent(new Event('lente:sesion-vencida'))
    }
    throw new ApiError(res.status, mensaje, campo)
  }
  return res
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  if (DEMO) return demoRequest<T>(method, path, body)
  const res = await llamar(method, path, cabeceras(body !== undefined), body === undefined ? undefined : JSON.stringify(body))
  if (res.status === 204) return undefined as T
  try { return (await res.json()) as T } catch { return undefined as T }
}

// Sube un archivo (multipart). El navegador pone el Content-Type con su separador.
async function subir<T>(path: string, archivo: File): Promise<T> {
  if (DEMO) return demoRequest<T>('POST', path, { archivo })
  const datos = new FormData()
  datos.append('archivo', archivo)
  const res = await llamar('POST', path, cabeceras(false), datos)
  return (await res.json()) as T
}

// Descarga un archivo de la API (con el token) y lo guarda en el equipo con el nombre que manda el servidor.
async function descargar(path: string, porDefecto: string): Promise<void> {
  let blob: Blob
  let nombre = porDefecto
  if (DEMO) {
    ({ blob, nombre } = await demoRequest<{ blob: Blob; nombre: string }>('GET', path))
  } else {
    const res = await llamar('GET', path, cabeceras(false))
    const m = /filename="?([^";]+)"?/.exec(res.headers.get('Content-Disposition') || '')
    if (m) nombre = m[1]
    blob = await res.blob()
  }
  guardarArchivo(blob, nombre)
}

export function guardarArchivo(blob: Blob, nombre: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export const api = {
  get: <T>(p: string) => request<T>('GET', p),
  post: <T>(p: string, b?: unknown) => request<T>('POST', p, b ?? {}),
  patch: <T>(p: string, b: unknown) => request<T>('PATCH', p, b),
  put: <T>(p: string, b: unknown) => request<T>('PUT', p, b),
  del: <T>(p: string) => request<T>('DELETE', p),
  subir,
  descargar,
}

// Código único por respuesta: si la red falla se reintenta con el MISMO código (sin duplicados).
// Imágenes que sube el docente: la teoría guarda «/imagenes/subidas/<nombre>.jpg» (no depende
// de dónde esté la API) y aquí se convierte en la dirección real. Las de /imagenes/momentos
// son archivos del propio frontend y no cambian.
export function rutaImagen(ruta: string): string {
  const subida = ruta.match(/^\/imagenes\/subidas\/([0-9a-f]{32}\.jpg)$/)
  if (!subida) return ruta
  return DEMO ? imagenDemo(subida[1]) : `${BASE}/imagenes/${subida[1]}`
}

export function nuevoCodigo(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
  })
}

export const ahora = () => new Date().toISOString()
