import { Fragment, type ReactNode } from 'react'

// Texto con formato sencillo, sin librerías y sin HTML (no se inyecta nada):
//   ## Título · párrafos separados por una línea en blanco · - listas · **negrilla**
// Lo usan la teoría de los momentos y los enunciados de los ejercicios.

function enLinea(texto: string): ReactNode[] {
  return texto.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((t, i) =>
    t.startsWith('**') && t.endsWith('**') ? <strong key={i}>{t.slice(2, -2)}</strong> : <Fragment key={i}>{t}</Fragment>)
}

export function TextoRico({ texto, tam = 17 }: { texto: string; tam?: number }) {
  const bloques = texto.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean)
  const salida: ReactNode[] = []
  let lista: string[] = []
  const cerrarLista = () => {
    if (!lista.length) return
    salida.push(<ul key={`l${salida.length}`} style={{ margin: 0, paddingLeft: 22, display: 'flex', flexDirection: 'column', gap: 6 }}>{lista.map((x, i) => <li key={i}>{enLinea(x)}</li>)}</ul>)
    lista = []
  }
  for (const b of bloques) {
    if (b.startsWith('- ')) { lista.push(b.slice(2)); continue }
    cerrarLista()
    if (b.startsWith('## ')) salida.push(<h3 key={salida.length} style={{ margin: '6px 0 0', fontFamily: 'Nunito, sans-serif', fontWeight: 900, fontSize: tam + 4, lineHeight: 1.25 }}>{enLinea(b.slice(3))}</h3>)
    else salida.push(<p key={salida.length} style={{ margin: 0 }}>{enLinea(b)}</p>)
  }
  cerrarLista()
  return <div className="lectura" style={{ fontSize: tam, lineHeight: 1.7, display: 'flex', flexDirection: 'column', gap: 12 }}>{salida}</div>
}
