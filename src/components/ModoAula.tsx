import { useEffect, useMemo, useState } from 'react'

// Modo aula protegido, compartido por la actividad de noticias y por los momentos 1 y 2.
// (Se movió aquí desde pages/Actividad.tsx sin cambiar cómo funciona.)

export function salirPantallaCompleta() {
  try { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}) } catch { /* nada */ }
}

// «Sofía Martínez» → «Sofía M.»
export function nombreCorto(n: string) {
  const [a, b] = n.split(/\s+/)
  return b ? `${a} ${b[0]}.` : a
}

// Modo aula protegido: dentro de la actividad no se puede copiar, cortar, pegar, arrastrar,
// abrir el menú del clic derecho ni imprimir. Así el estudiante escribe con sus palabras y la
// noticia no se saca de LENTE con un copiar y pegar.
// Las capturas de pantalla NO se pueden impedir desde una página web, ni en Android ni en iOS
// ni en el computador (las toma el sistema operativo). Por eso se disuade:
// - una marca de agua con el nombre corto del estudiante, la actividad y la hora, para que
//   cualquier captura muestre de quién es (MarcaDeAgua);
// - la noticia se oculta cuando el estudiante sale de LENTE: cambia de aplicación o de pestaña,
//   abre otra ventana o la herramienta de recortes (useOcultarAlSalir);
// - al pulsar Impr Pant se avisa y se intenta vaciar el portapapeles.
const TECLAS_BLOQUEADAS = new Set(['c', 'x', 'v', 'a', 'p', 's', 'u'])

export function useProteccionAula(avisar: (m: string) => void) {
  useEffect(() => {
    const bloquear = (m: string) => (e: Event) => { e.preventDefault(); avisar(m) }
    const copiar = bloquear('En modo aula no se puede copiar el texto.')
    const pegar = bloquear('En modo aula no se puede pegar: escribe con tus propias palabras.')
    const menu = (e: Event) => e.preventDefault()
    const teclas = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && TECLAS_BLOQUEADAS.has(e.key.toLowerCase())) {
        e.preventDefault()
        avisar(e.key.toLowerCase() === 'v' ? 'En modo aula no se puede pegar: escribe con tus propias palabras.'
          : 'En modo aula no se pueden usar esos atajos.')
      }
    }
    const captura = (e: KeyboardEvent) => {
      if (e.key === 'PrintScreen') {
        navigator.clipboard?.writeText('').catch(() => { /* sin permiso: se ignora */ })
        avisar('Las capturas de pantalla no están permitidas en modo aula.')
      }
    }
    document.addEventListener('copy', copiar, true)
    document.addEventListener('cut', copiar, true)
    document.addEventListener('paste', pegar, true)
    document.addEventListener('drop', pegar, true)
    document.addEventListener('dragstart', menu, true)
    document.addEventListener('contextmenu', menu, true)
    document.addEventListener('keydown', teclas, true)
    document.addEventListener('keyup', captura, true)
    return () => {
      document.removeEventListener('copy', copiar, true)
      document.removeEventListener('cut', copiar, true)
      document.removeEventListener('paste', pegar, true)
      document.removeEventListener('drop', pegar, true)
      document.removeEventListener('dragstart', menu, true)
      document.removeEventListener('contextmenu', menu, true)
      document.removeEventListener('keydown', teclas, true)
      document.removeEventListener('keyup', captura, true)
    }
  }, [avisar])
}

// true mientras el estudiante está fuera de LENTE (otra aplicación, otra pestaña u otra ventana).
export function useOcultarAlSalir() {
  const [fuera, setFuera] = useState(() => document.visibilityState === 'hidden')
  useEffect(() => {
    const salir = () => setFuera(true)
    const volver = () => { if (document.visibilityState === 'visible') setFuera(false) }
    const visibilidad = () => (document.visibilityState === 'hidden' ? salir() : volver())
    window.addEventListener('blur', salir)
    window.addEventListener('focus', volver)
    window.addEventListener('pagehide', salir)
    document.addEventListener('visibilitychange', visibilidad)
    return () => {
      window.removeEventListener('blur', salir)
      window.removeEventListener('focus', volver)
      window.removeEventListener('pagehide', salir)
      document.removeEventListener('visibilitychange', visibilidad)
    }
  }, [])
  // Tocar la cortina también la quita (por si el navegador no avisa que se volvió).
  return { fuera, volver: () => setFuera(false) }
}

const xml = (s: string) => s.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`)

// Marca de agua sobre toda la actividad: no se puede seleccionar ni tapa los clics.
export function MarcaDeAgua({ texto }: { texto: string }) {
  const fondo = useMemo(() => {
    const t = (x: number, y: number) => `<text x="${x}" y="${y}" text-anchor="middle" transform="rotate(-20 ${x} ${y})">${xml(texto)}</text>`
    // Ladrillos: una copia en el centro y otra partida entre los bordes, para que se vea también en celulares.
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="380" height="220">`
      + `<g fill="#10193D" fill-opacity="0.09" font-family="Nunito, Arial, sans-serif" font-size="15" font-weight="800">`
      + `${t(190, 60)}${t(0, 162)}${t(380, 162)}</g></svg>`
    return `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`
  }, [texto])
  return <div aria-hidden="true" className="marca-agua" style={{ backgroundImage: fondo }} />
}
