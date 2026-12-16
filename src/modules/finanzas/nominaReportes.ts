import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import type { NominaPeriodo } from './api'
import { filasDeNomina, periodoLargo, totalesDeNomina, type FilaNomina, type SemanaNomina } from './nomina'

/*
 * Reportes de la nómina semanal de un mes, con el formato de la hoja impresa:
 *   - Excel: una pestaña por semana ("Semana 46") y una de "Resumen del mes".
 *   - PDF: una hoja por semana.
 *   - CSV: todas las semanas en una tabla (con la semana en cada renglón), para otros sistemas.
 */

export type SemanaConNomina = { semana: SemanaNomina; nomina: NominaPeriodo }

const AZUL = '#1B2A3A'
const AMARILLO = '#FFF59D'
const MONEDA = '"$"#,##0.00'
const COLUMNAS = [
  'DEPARTAMENTO',
  'PUESTO',
  'NOMBRE',
  'FALTAS',
  'DÍAS LABORADOS',
  'COSTO X DÍA',
  'DEDUCCIONES',
  'SEMANAL',
] as const

const empresaDe = (semanas: SemanaConNomina[]) =>
  (semanas.find((s) => s.nomina.empresa)?.nomina.empresa ?? 'Nómina').toUpperCase()
const pesos = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' })
const dinero = (n: number | null) => (n === null ? 'Sin sueldo' : pesos.format(n))

function nombreArchivo(mes: Date, extension: string) {
  return `Nomina semanal ${format(mes, 'MMMM yyyy', { locale: es })}.${extension}`
}

/** Los valores de una fila, en el orden de COLUMNAS. */
function valores(f: FilaNomina) {
  return [
    f.Area?.trim() || 'Sin área',
    f.Puesto ?? '',
    f.Nombre,
    f.faltas,
    f.diasLaborados,
    f.costoDia,
    f.deducciones,
    f.pago,
  ] as const
}

export async function descargarExcelNomina(mes: Date, semanas: SemanaConNomina[]) {
  const { default: writeXlsxFile } = await import('write-excel-file/browser')
  const empresa = empresaDe(semanas)
  type Celda = Record<string, unknown> | null
  const vacia = (): Celda[] => COLUMNAS.map(() => null)
  const titulo = (value: string, extra: Record<string, unknown> = {}): Celda[] => [
    { value, align: 'center', columnSpan: COLUMNAS.length, fontWeight: 'bold', ...extra },
    ...COLUMNAS.slice(1).map(() => null),
  ]
  const borde = { borderStyle: 'thin', borderColor: '#9CA3AF' }

  const hojas = semanas.map(({ semana, nomina }) => {
    const filas = filasDeNomina(nomina)
    const totales = totalesDeNomina(filas)
    const datos: Celda[][] = [
      titulo(empresa, { fontSize: 14 }),
      titulo(`NÓMINA SEMANAL — SEMANA ${semana.numero}`, { fontSize: 13 }),
      titulo(periodoLargo(semana).toUpperCase(), { fontSize: 11 }),
      vacia(),
      COLUMNAS.map((c, i) => ({
        value: c,
        fontWeight: 'bold',
        textColor: '#FFFFFF',
        backgroundColor: AZUL,
        align: i >= 3 ? 'center' : 'left',
        wrap: true,
        alignVertical: 'center',
        height: 30,
        ...borde,
      })),
      ...filas.map((f) =>
        valores(f).map((v, i) => {
          const base = { ...borde }
          if (i <= 2) return { value: v, ...base }
          if (i <= 4)
            return {
              value: v,
              type: Number,
              align: 'center',
              ...base,
              backgroundColor: i === 3 && f.faltas ? AMARILLO : undefined,
            }
          return v === null
            ? { value: 'Sin sueldo', textColor: '#6B7280', align: 'right', ...base }
            : { value: v, type: Number, format: MONEDA, ...base }
        }),
      ),
      [
        { value: `TOTAL (${filas.length} trabajadores)`, fontWeight: 'bold', columnSpan: 3, ...borde },
        null,
        null,
        { value: totales.faltas, type: Number, fontWeight: 'bold', align: 'center', ...borde },
        { value: '', ...borde },
        { value: totales.costoDia, type: Number, format: MONEDA, fontWeight: 'bold', ...borde },
        { value: totales.deducciones, type: Number, format: MONEDA, fontWeight: 'bold', ...borde },
        { value: totales.pago, type: Number, format: MONEDA, fontWeight: 'bold', ...borde },
      ],
    ]
    if (totales.sinSueldo)
      datos.push(
        vacia(),
        titulo(`${totales.sinSueldo} sin sueldo registrado: no se cuentan en el total`, {
          fontWeight: undefined,
          textColor: '#6B7280',
          align: 'left',
        }),
      )
    return {
      sheet: `Semana ${semana.numero}`,
      data: datos,
      columns: [
        { width: 18 },
        { width: 20 },
        { width: 32 },
        { width: 8 },
        { width: 11 },
        { width: 13 },
        { width: 14 },
        { width: 14 },
      ],
      showGridLines: false,
      stickyRowsCount: 5,
    }
  })

  // Resumen del mes: cuánto se paga a cada quien cada semana y en el mes.
  const nombres = new Map<string, { nombre: string; area: string; porSemana: Map<number, number | null> }>()
  for (const { semana, nomina } of semanas)
    for (const f of filasDeNomina(nomina)) {
      const r = nombres.get(f.Uuid) ?? { nombre: f.Nombre, area: f.Area?.trim() || 'Sin área', porSemana: new Map() }
      r.porSemana.set(semana.numero, f.pago)
      nombres.set(f.Uuid, r)
    }
  const encabezado = ['DEPARTAMENTO', 'NOMBRE', ...semanas.map((s) => `SEMANA ${s.semana.numero}`), 'TOTAL']
  const resumen: Celda[][] = [
    [{ value: empresa, fontWeight: 'bold', fontSize: 14, columnSpan: encabezado.length }, ...encabezado.slice(1).map(() => null)],
    [
      {
        value: `RESUMEN DE NÓMINA — ${format(mes, 'MMMM yyyy', { locale: es }).toUpperCase()}`,
        fontWeight: 'bold',
        columnSpan: encabezado.length,
      },
      ...encabezado.slice(1).map(() => null),
    ],
    encabezado.map(() => null),
    encabezado.map((value) => ({ value, fontWeight: 'bold', textColor: '#FFFFFF', backgroundColor: AZUL, ...borde })),
    ...[...nombres.values()]
      .sort((a, b) => a.area.localeCompare(b.area, 'es') || a.nombre.localeCompare(b.nombre, 'es'))
      .map((r) => {
        const montos = semanas.map((s) => r.porSemana.get(s.semana.numero) ?? null)
        return [
          { value: r.area, ...borde },
          { value: r.nombre, ...borde },
          ...montos.map((m) =>
            m === null ? { value: '—', align: 'center', ...borde } : { value: m, type: Number, format: MONEDA, ...borde },
          ),
          { value: montos.reduce<number>((s, m) => s + (m ?? 0), 0), type: Number, format: MONEDA, fontWeight: 'bold', ...borde },
        ]
      }),
    [
      { value: 'TOTAL', fontWeight: 'bold', columnSpan: 2, ...borde },
      null,
      ...semanas.map((s) => ({
        value: totalesDeNomina(filasDeNomina(s.nomina)).pago,
        type: Number,
        format: MONEDA,
        fontWeight: 'bold',
        ...borde,
      })),
      {
        value: semanas.reduce((t, s) => t + totalesDeNomina(filasDeNomina(s.nomina)).pago, 0),
        type: Number,
        format: MONEDA,
        fontWeight: 'bold',
        ...borde,
      },
    ],
  ]

  await writeXlsxFile(
    [
      ...hojas,
      {
        sheet: 'Resumen del mes',
        data: resumen,
        columns: [{ width: 18 }, { width: 32 }, ...semanas.map(() => ({ width: 14 })), { width: 15 }],
        showGridLines: false,
      },
    ] as never,
    { fontFamily: 'Calibri', fontSize: 11 } as never,
  ).toFile(nombreArchivo(mes, 'xlsx'))
}

export async function descargarPdfNomina(mes: Date, semanas: SemanaConNomina[]) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'letter' })
  const ancho = doc.internal.pageSize.getWidth()
  const empresa = empresaDe(semanas)

  semanas.forEach(({ semana, nomina }, i) => {
    if (i > 0) doc.addPage()
    const filas = filasDeNomina(nomina)
    const totales = totalesDeNomina(filas)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(14)
    doc.text(empresa, ancho / 2, 44, { align: 'center' })
    doc.setFontSize(16)
    doc.text(`NÓMINA SEMANAL        SEMANA ${semana.numero}`, ancho / 2, 66, { align: 'center' })
    doc.setFontSize(10)
    doc.text(periodoLargo(semana).toUpperCase(), ancho / 2, 84, { align: 'center' })

    autoTable(doc, {
      startY: 100,
      head: [[...COLUMNAS]],
      body: filas.map((f) => {
        const v = valores(f)
        return [v[0], v[1], v[2], String(v[3]), String(v[4]), dinero(v[5]), dinero(v[6]), dinero(v[7])]
      }),
      foot: [
        [
          { content: `TOTAL (${filas.length} trabajadores)`, colSpan: 3 },
          String(totales.faltas),
          '',
          dinero(totales.costoDia),
          dinero(totales.deducciones),
          dinero(totales.pago),
        ],
      ],
      theme: 'grid',
      styles: { fontSize: 8.5, cellPadding: 4, lineColor: [156, 163, 175], lineWidth: 0.5 },
      headStyles: { fillColor: [27, 42, 58], textColor: 255, fontStyle: 'bold', halign: 'center', valign: 'middle' },
      footStyles: { fillColor: [243, 245, 247], textColor: 20, fontStyle: 'bold' },
      columnStyles: {
        3: { halign: 'center' },
        4: { halign: 'center' },
        5: { halign: 'right' },
        6: { halign: 'right' },
        7: { halign: 'right' },
      },
      didParseCell: (data) => {
        // Las faltas se resaltan, como en la hoja.
        if (data.section === 'body' && data.column.index === 3 && data.cell.raw !== '0')
          data.cell.styles.fillColor = [255, 245, 157]
        if (data.section === 'foot' && data.column.index >= 5) data.cell.styles.halign = 'right'
        if (data.section === 'foot' && data.column.index === 3) data.cell.styles.halign = 'center'
      },
    })
    if (totales.sinSueldo) {
      const y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 16
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9)
      doc.text(`${totales.sinSueldo} sin sueldo registrado: no se cuentan en el total.`, 40, y)
    }
  })

  doc.save(nombreArchivo(mes, 'pdf'))
}

export function descargarCsvNomina(mes: Date, semanas: SemanaConNomina[]) {
  const celda = (v: string | number | null) => {
    const texto = v === null ? '' : String(v)
    return /[",\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto
  }
  const renglones = [
    [
      'Semana',
      'Del',
      'Al',
      'Departamento',
      'Puesto',
      'Nombre',
      'Faltas',
      'Dias laborados',
      'Costo x dia',
      'Deducciones',
      'Semanal',
    ],
    ...semanas.flatMap(({ semana, nomina }) =>
      filasDeNomina(nomina).map((f) => [semana.numero, semana.desde, semana.hasta, ...valores(f)]),
    ),
  ]
  // Con BOM para que Excel lea bien los acentos.
  const contenido = '﻿' + renglones.map((r) => r.map(celda).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob([contenido], { type: 'text/csv;charset=utf-8' }))
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombreArchivo(mes, 'csv')
  enlace.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
