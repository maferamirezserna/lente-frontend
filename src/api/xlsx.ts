// Generador mínimo de archivos .xlsx (Excel) sin dependencias.
// Un .xlsx es un ZIP con unos pocos XML. Aquí se escribe una sola hoja de texto, con la primera
// fila como encabezado. Todo va como texto en línea («inlineStr»): Excel nunca lo ejecuta como
// fórmula, aunque el valor empiece por = + - @, así que no hace falta anteponer comillas.

export const TIPO_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

const texto = new TextEncoder()

// ---- ZIP sin compresión ("stored") ----------------------------------------------------------

const TABLA_CRC = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

function crc32(datos: Uint8Array) {
  let c = 0xffffffff
  for (let i = 0; i < datos.length; i++) c = TABLA_CRC[(c ^ datos[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function zip(archivos: { nombre: string; datos: Uint8Array }[]) {
  const partes: Uint8Array[] = []
  const central: Uint8Array[] = []
  let pos = 0
  const DOS_FECHA = (46 << 9) | (1 << 5) | 1   // 1-ene-2026; el ZIP exige una fecha, no importa cuál
  for (const a of archivos) {
    const nombre = texto.encode(a.nombre)
    const crc = crc32(a.datos)
    const local = new DataView(new ArrayBuffer(30))
    local.setUint32(0, 0x04034b50, true)
    local.setUint16(4, 20, true)          // versión necesaria
    local.setUint16(6, 0x0800, true)      // nombres en UTF-8
    local.setUint16(8, 0, true)           // sin compresión
    local.setUint16(10, 0, true)
    local.setUint16(12, DOS_FECHA, true)
    local.setUint32(14, crc, true)
    local.setUint32(18, a.datos.length, true)
    local.setUint32(22, a.datos.length, true)
    local.setUint16(26, nombre.length, true)
    local.setUint16(28, 0, true)
    partes.push(new Uint8Array(local.buffer), nombre, a.datos)

    const c = new DataView(new ArrayBuffer(46))
    c.setUint32(0, 0x02014b50, true)
    c.setUint16(4, 20, true)
    c.setUint16(6, 20, true)
    c.setUint16(8, 0x0800, true)
    c.setUint16(10, 0, true)
    c.setUint16(12, 0, true)
    c.setUint16(14, DOS_FECHA, true)
    c.setUint32(16, crc, true)
    c.setUint32(20, a.datos.length, true)
    c.setUint32(24, a.datos.length, true)
    c.setUint16(28, nombre.length, true)
    c.setUint32(42, pos, true)            // dónde empieza su cabecera local
    central.push(new Uint8Array(c.buffer), nombre)
    pos += 30 + nombre.length + a.datos.length
  }
  const tamCentral = central.reduce((s, p) => s + p.length, 0)
  const fin = new DataView(new ArrayBuffer(22))
  fin.setUint32(0, 0x06054b50, true)
  fin.setUint16(8, archivos.length, true)
  fin.setUint16(10, archivos.length, true)
  fin.setUint32(12, tamCentral, true)
  fin.setUint32(16, pos, true)
  const todo = [...partes, ...central, new Uint8Array(fin.buffer)]
  const salida = new Uint8Array(todo.reduce((s, p) => s + p.length, 0))
  let o = 0
  for (const p of todo) { salida.set(p, o); o += p.length }
  return salida
}

// ---- Hoja de cálculo -------------------------------------------------------------------------

// Escapa el texto para XML y quita los caracteres de control que XML no permite.
function xml(v: string) {
  return v
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function columna(n: number) {   // 0 → A, 1 → B…
  let s = ''
  for (let i = n + 1; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s
  return s
}

const ENCABEZADO = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'

/** Crea un .xlsx con una hoja. `filas[0]` es el encabezado (en negrita y fija al desplazarse). */
export function crearXlsx(filas: string[][], hoja = 'Hoja1', anchos: number[] = []): Blob {
  const filasXml = filas.map((f, i) =>
    `<row r="${i + 1}">` + f.map((v, j) =>
      `<c r="${columna(j)}${i + 1}" t="inlineStr"${i === 0 ? ' s="1"' : ''}><is><t xml:space="preserve">${xml(v)}</t></is></c>`).join('') + '</row>').join('')
  const cols = anchos.length
    ? '<cols>' + anchos.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('') + '</cols>'
    : ''
  const ultima = `${columna(Math.max(0, (filas[0]?.length ?? 1) - 1))}${Math.max(1, filas.length)}`

  const archivos = [
    ['[Content_Types].xml', ENCABEZADO + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
      + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
      + '<Default Extension="xml" ContentType="application/xml"/>'
      + '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
      + '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
      + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
      + '</Types>'],
    ['_rels/.rels', ENCABEZADO + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
      + '</Relationships>'],
    ['xl/workbook.xml', ENCABEZADO + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
      + `<sheets><sheet name="${xml(hoja.slice(0, 31))}" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', ENCABEZADO + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
      + '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
      + '</Relationships>'],
    ['xl/styles.xml', ENCABEZADO + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
      + '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts>'
      + '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'
      + '<fill><patternFill patternType="solid"><fgColor rgb="FF1F3864"/><bgColor indexed="64"/></patternFill></fill></fills>'
      + '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
      + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
      + '<cellXfs count="2"><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>'
      + '<xf numFmtId="49" fontId="1" fillId="2" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"/></cellXfs>'
      + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>'
      + '</styleSheet>'],
    ['xl/worksheets/sheet1.xml', ENCABEZADO + '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
      + `<dimension ref="A1:${ultima}"/>`
      + '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
      + `<sheetFormatPr defaultRowHeight="15"/>${cols}<sheetData>${filasXml}</sheetData></worksheet>`],
  ].map(([nombre, contenido]) => ({ nombre, datos: texto.encode(contenido) }))

  return new Blob([zip(archivos)], { type: TIPO_XLSX })
}
