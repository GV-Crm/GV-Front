import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import type { CalculoFiniquito } from './api'

const pesos = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' })
const fecha = (f: string) => format(new Date(`${f}T12:00:00`), "d 'de' MMMM 'de' yyyy", { locale: es })

export const MOTIVOS: Record<CalculoFiniquito['motivo'], string> = {
  renuncia: 'Renuncia voluntaria',
  despido_justificado: 'Despido justificado',
  despido_injustificado: 'Despido injustificado',
}

/** Hoja de cálculo de finiquito (y liquidación) con renglones para firma de recibido. Tamaño carta. */
export async function descargarFiniquitoPdf(calculo: CalculoFiniquito, empresa: string | null) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF({ unit: 'pt', format: 'letter' })
  const ancho = doc.internal.pageSize.getWidth()
  const margen = 56
  const { trabajador } = calculo

  doc.setFont('helvetica', 'bold').setFontSize(13)
  if (empresa) doc.text(empresa.toUpperCase(), ancho / 2, 56, { align: 'center' })
  doc
    .setFontSize(12)
    .text(calculo.totalLiquidacion > 0 ? 'CÁLCULO DE FINIQUITO Y LIQUIDACIÓN' : 'CÁLCULO DE FINIQUITO', ancho / 2, 76, {
      align: 'center',
    })

  doc.setFont('helvetica', 'normal').setFontSize(10)
  const datos: [string, string][] = [
    ['Trabajador', trabajador.Nombre],
    ['Puesto / área', [trabajador.Puesto, trabajador.Area].filter(Boolean).join(' · ') || '—'],
    ['Fecha de ingreso', fecha(trabajador.Ingreso)],
    ['Fecha de baja', fecha(calculo.fechaBaja)],
    ['Motivo', MOTIVOS[calculo.motivo]],
    ['Antigüedad', `${calculo.antiguedad.anios} años, ${calculo.antiguedad.meses} meses y ${calculo.antiguedad.dias} días`],
    ['Salario diario', pesos.format(calculo.salarioDiario)],
    ['Salario diario integrado', pesos.format(calculo.salarioIntegrado)],
  ]
  autoTable(doc, {
    startY: 96,
    margin: { left: margen, right: margen },
    body: datos,
    theme: 'plain',
    styles: { fontSize: 10, cellPadding: 3 },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 150 } },
  })

  const filas = calculo.conceptos.map((c) => [c.concepto, c.detalle, pesos.format(c.monto)])
  const pie = [['Total finiquito', '', pesos.format(calculo.totalFiniquito)]]
  if (calculo.totalLiquidacion > 0) {
    pie.push(
      ['Total liquidación', '', pesos.format(calculo.totalLiquidacion)],
      ['TOTAL A PAGAR', '', pesos.format(calculo.total)],
    )
  }
  autoTable(doc, {
    startY: (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 14,
    margin: { left: margen, right: margen },
    head: [['Concepto', 'Cálculo', 'Monto']],
    body: filas,
    foot: pie,
    theme: 'grid',
    styles: { fontSize: 9.5, cellPadding: 5, lineColor: [160, 160, 160] },
    headStyles: { fillColor: [235, 235, 235], textColor: 20 },
    footStyles: { fillColor: [245, 245, 245], textColor: 20 },
    columnStyles: { 2: { halign: 'right', cellWidth: 100 } },
    didParseCell: (data) => {
      if (data.section !== 'body' && data.column.index === 2) data.cell.styles.halign = 'right'
    },
  })

  let y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 16
  doc.setFontSize(8).setTextColor(110)
  const nota = doc.splitTextToSize(
    'Montos brutos, antes de ISR. Cálculo de referencia: revísalo con el contador o abogado antes de pagar y timbra el recibo (CFDI). No incluye salarios caídos ni otras prestaciones del contrato.',
    ancho - margen * 2,
  ) as string[]
  doc.text(nota, margen, y)
  doc.setTextColor(0)

  y += nota.length * 11 + 70
  doc.setFontSize(9)
  doc.line(margen, y, margen + 210, y)
  doc.line(ancho - margen - 210, y, ancho - margen, y)
  doc.text(`Recibí: ${trabajador.Nombre}`, margen, y + 13)
  doc.text('Entregó: nombre y firma', ancho - margen - 210, y + 13)
  doc.setTextColor(110)
  doc.text('Fecha: ______________________', margen, y + 30)
  doc.setTextColor(0)

  doc.save(`Finiquito ${trabajador.Nombre.replace(/[^\p{L}\p{N} ._-]+/gu, ' ').trim()} ${calculo.fechaBaja}.pdf`)
}
