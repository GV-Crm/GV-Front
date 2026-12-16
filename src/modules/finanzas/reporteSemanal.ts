import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { periodoLargo, type SemanaNomina } from './nomina'
import type { Formato } from './VistaSemanas'

/*
 * Reporte por semana de un mes con el formato de la hoja de nómina (encabezado con la empresa, el título, la semana y
 * el periodo; tabla con encabezado oscuro y total al pie):
 *   - Excel: una pestaña por semana y una de "Resumen del mes" (lo de cada renglón por semana).
 *   - PDF: una hoja por semana.
 *   - CSV: todas las semanas en una tabla.
 * Lo usan Nómina externa y Proveedores (Nómina general tiene el suyo, con faltas y deducciones: nominaReportes.ts).
 */

export type Columna = {
  titulo: string
  tipo: 'texto' | 'numero' | 'dinero'
  /** Ancho en Excel (caracteres). */
  ancho: number
}
export type Valor = string | number | null

export type SemanaReporte = {
  semana: SemanaNomina
  /** Un renglón por persona: sus valores en el orden de las columnas. */
  filas: { clave: string | number; nombre: string; valores: Valor[] }[]
  /** Totales al pie (null en las columnas sin total). */
  total: Valor[]
}

export type Reporte = {
  /** "NÓMINA EXTERNA", "PROVEEDORES"… */
  titulo: string
  empresa: string | null
  mes: Date
  columnas: Columna[]
  /** La columna que se suma en el resumen del mes (lo que se paga en la semana). */
  columnaResumen: number
  semanas: SemanaReporte[]
  /** "Nomina externa" → "Nomina externa diciembre 2026.xlsx". */
  archivo: string
}

const AZUL = '#1B2A3A'
const MONEDA = '"$"#,##0.00'
const pesos = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' })
const texto = (v: Valor, tipo: Columna['tipo']) => (v === null ? '—' : tipo === 'dinero' ? pesos.format(Number(v)) : String(v))
const nombreArchivo = (r: Reporte, ext: string) => `${r.archivo} ${format(r.mes, 'MMMM yyyy', { locale: es })}.${ext}`

export async function descargarReporteSemanal(formato: Formato, r: Reporte) {
  if (formato === 'excel') return excel(r)
  if (formato === 'pdf') return pdf(r)
  return csv(r)
}

async function excel(r: Reporte) {
  const { default: writeXlsxFile } = await import('write-excel-file/browser')
  type Celda = Record<string, unknown> | null
  const n = r.columnas.length
  const borde = { borderStyle: 'thin', borderColor: '#9CA3AF' }
  const titulo = (value: string, extra: Record<string, unknown> = {}, ancho = n): Celda[] => [
    { value, align: 'center', columnSpan: ancho, fontWeight: 'bold', ...extra },
    ...Array.from({ length: ancho - 1 }, () => null),
  ]
  const encabezado = (titulos: string[]): Celda[] =>
    titulos.map((value) => ({
      value,
      fontWeight: 'bold',
      textColor: '#FFFFFF',
      backgroundColor: AZUL,
      align: 'center',
      alignVertical: 'center',
      wrap: true,
      height: 30,
      ...borde,
    }))
  const celda = (v: Valor, tipo: Columna['tipo'], extra: Record<string, unknown> = {}): Celda => {
    if (v === null) return { value: '—', align: 'center', textColor: '#6B7280', ...borde, ...extra }
    if (tipo === 'dinero') return { value: Number(v), type: Number, format: MONEDA, ...borde, ...extra }
    if (tipo === 'numero') return { value: Number(v), type: Number, align: 'center', ...borde, ...extra }
    return { value: String(v), ...borde, ...extra }
  }
  const empresa = (r.empresa ?? '').toUpperCase()

  const hojas = r.semanas.map(({ semana, filas, total }) => ({
    sheet: `Semana ${semana.numero}`,
    data: [
      titulo(empresa, { fontSize: 14 }),
      titulo(`${r.titulo} — SEMANA ${semana.numero}`, { fontSize: 13 }),
      titulo(periodoLargo(semana).toUpperCase(), { fontSize: 11 }),
      Array.from({ length: n }, () => null),
      encabezado(r.columnas.map((c) => c.titulo)),
      ...filas.map((f) => f.valores.map((v, i) => celda(v, r.columnas[i].tipo))),
      total.map((v, i) =>
        i === 0
          ? { value: `TOTAL (${filas.length})`, fontWeight: 'bold', ...borde }
          : v === null
            ? { value: '', ...borde }
            : celda(v, r.columnas[i].tipo, { fontWeight: 'bold' }),
      ),
    ],
    columns: r.columnas.map((c) => ({ width: c.ancho })),
    showGridLines: false,
    stickyRowsCount: 5,
  }))

  // Resumen del mes: lo de la columna de resumen, por persona y por semana.
  const personas = new Map<string | number, { nombre: string; porSemana: Map<number, number | null> }>()
  for (const { semana, filas } of r.semanas)
    for (const f of filas) {
      const p = personas.get(f.clave) ?? { nombre: f.nombre, porSemana: new Map() }
      const v = f.valores[r.columnaResumen]
      p.porSemana.set(semana.numero, v === null ? null : Number(v))
      personas.set(f.clave, p)
    }
  const ancho = r.semanas.length + 2
  const resumen: Celda[][] = [
    titulo(empresa, { fontSize: 14, align: 'left' }, ancho),
    titulo(`RESUMEN — ${r.titulo} — ${format(r.mes, 'MMMM yyyy', { locale: es }).toUpperCase()}`, { align: 'left' }, ancho),
    Array.from({ length: ancho }, () => null),
    encabezado(['NOMBRE', ...r.semanas.map((s) => `SEMANA ${s.semana.numero}`), 'TOTAL']),
    ...[...personas.values()]
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
      .map((p) => {
        const montos = r.semanas.map((s) => p.porSemana.get(s.semana.numero) ?? null)
        return [
          { value: p.nombre, ...borde },
          ...montos.map((m) => celda(m, 'dinero')),
          celda(
            montos.reduce<number>((s, m) => s + (m ?? 0), 0),
            'dinero',
            { fontWeight: 'bold' },
          ),
        ]
      }),
    [
      { value: 'TOTAL', fontWeight: 'bold', ...borde },
      ...r.semanas.map((s) => celda(Number(s.total[r.columnaResumen] ?? 0), 'dinero', { fontWeight: 'bold' })),
      celda(
        r.semanas.reduce((t, s) => t + Number(s.total[r.columnaResumen] ?? 0), 0),
        'dinero',
        { fontWeight: 'bold' },
      ),
    ],
  ]

  await writeXlsxFile(
    [
      ...hojas,
      {
        sheet: 'Resumen del mes',
        data: resumen,
        columns: [{ width: 32 }, ...r.semanas.map(() => ({ width: 14 })), { width: 15 }],
        showGridLines: false,
      },
    ] as never,
    { fontFamily: 'Calibri', fontSize: 11 } as never,
  ).toFile(nombreArchivo(r, 'xlsx'))
}

async function pdf(r: Reporte) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'letter' })
  const ancho = doc.internal.pageSize.getWidth()
  const alineacion = (tipo: Columna['tipo']) => (tipo === 'dinero' ? 'right' : tipo === 'numero' ? 'center' : 'left')

  r.semanas.forEach(({ semana, filas, total }, i) => {
    if (i > 0) doc.addPage()
    doc.setFont('helvetica', 'bold')
    if (r.empresa) {
      doc.setFontSize(14)
      doc.text(r.empresa.toUpperCase(), ancho / 2, 44, { align: 'center' })
    }
    doc.setFontSize(16)
    doc.text(`${r.titulo}        SEMANA ${semana.numero}`, ancho / 2, 66, { align: 'center' })
    doc.setFontSize(10)
    doc.text(periodoLargo(semana).toUpperCase(), ancho / 2, 84, { align: 'center' })

    autoTable(doc, {
      startY: 100,
      head: [r.columnas.map((c) => c.titulo)],
      body: filas.map((f) => f.valores.map((v, j) => texto(v, r.columnas[j].tipo))),
      foot: [total.map((v, j) => (j === 0 ? `TOTAL (${filas.length})` : v === null ? '' : texto(v, r.columnas[j].tipo)))],
      theme: 'grid',
      styles: { fontSize: 9, cellPadding: 4, lineColor: [156, 163, 175], lineWidth: 0.5 },
      headStyles: { fillColor: [27, 42, 58], textColor: 255, fontStyle: 'bold', halign: 'center', valign: 'middle' },
      footStyles: { fillColor: [243, 245, 247], textColor: 20, fontStyle: 'bold' },
      columnStyles: Object.fromEntries(r.columnas.map((c, j) => [j, { halign: alineacion(c.tipo) }])),
      didParseCell: (data) => {
        if (data.section === 'foot') data.cell.styles.halign = alineacion(r.columnas[data.column.index].tipo)
      },
    })
  })

  doc.save(nombreArchivo(r, 'pdf'))
}

function csv(r: Reporte) {
  const celda = (v: Valor) => {
    const t = v === null ? '' : String(v)
    return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
  }
  const sinAcentos = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '')
  const renglones: Valor[][] = [
    ['Semana', 'Del', 'Al', ...r.columnas.map((c) => sinAcentos(c.titulo.charAt(0) + c.titulo.slice(1).toLowerCase()))],
    ...r.semanas.flatMap(({ semana, filas }) => filas.map((f) => [semana.numero, semana.desde, semana.hasta, ...f.valores])),
  ]
  // Con BOM para que Excel lea bien los acentos.
  const contenido = '﻿' + renglones.map((fila) => fila.map(celda).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob([contenido], { type: 'text/csv;charset=utf-8' }))
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombreArchivo(r, 'csv')
  enlace.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
