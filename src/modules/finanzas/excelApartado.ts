import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import type { Apartado, MovimientoApartado } from './api'
import { fechaLarga, planDelApartado, rangoSemana } from './semanasApartado'

/*
 * Excel del "Programa de apartados" (como el formato impreso que se firma): encabezado, meta, una fila por semana
 * con lo apartado (y las que faltan, programadas), acumulado y pendiente, el resumen y las líneas de firma de los
 * responsables. Se imprime, se firma y se sube como documento firmado.
 */

const AZUL = '#1B2A3A'
const GRIS = '#F3F5F7'
const MONEDA = '"$"#,##0.00'
const EMPRESA = 'GV CHAPAS & TABLEROS'

const quien = (a: Apartado) => (a.Beneficiario ?? a.Nombre).split(' ')[0]

/** Referencia de la semana: a quién y el concepto de lo apartado ("David / Nómina"). */
function referencia(a: Apartado, movs: MovimientoApartado[], programado: boolean) {
  if (programado) return `${quien(a)}\nProgramado`
  const conceptos = [...new Set(movs.map((m) => (m.Tipo === 'entrada' ? 'Retiro' : (m.Concepto ?? 'Aportación'))))]
  return `${quien(a)}\n${conceptos.join(', ')}`
}

export async function descargarExcelApartado(a: Apartado, movimientos: MovimientoApartado[], hoy = new Date()) {
  const { default: writeXlsxFile } = await import('write-excel-file/browser')
  const plan = planDelApartado(a, movimientos, hoy)
  type Celda = Record<string, unknown> | null
  const filas: Celda[][] = []
  const vacia = () => filas.push([null, null, null, null, null])
  const borde = { bottomBorderStyle: 'thin', bottomBorderColor: '#D9DEE3' }

  filas.push([
    { value: 'PROGRAMA DE APARTADOS', fontWeight: 'bold', fontSize: 18, textColor: AZUL, align: 'right', columnSpan: 5 },
    null,
    null,
    null,
    null,
  ])
  filas.push([{ value: EMPRESA, align: 'right', textColor: AZUL, columnSpan: 5 }, null, null, null, null])
  vacia()
  filas.push([
    { value: a.Beneficiario ?? a.Nombre, fontWeight: 'bold', fontSize: 14, textColor: AZUL, columnSpan: 5 },
    null,
    null,
    null,
    null,
  ])
  const subtitulo = a.Descripcion ?? (a.Beneficiario ? a.Nombre : null)
  if (subtitulo) filas.push([{ value: subtitulo, textColor: '#6B7280', columnSpan: 5 }, null, null, null, null])
  const principal = a.Responsables[0]
  if (principal)
    filas.push([
      { value: `${principal.Cargo || 'Responsable'}: ${principal.Nombre}`, textColor: '#6B7280', columnSpan: 5 },
      null,
      null,
      null,
      null,
    ])
  filas.push([
    { value: 'Meta del fondo', fontSize: 12, columnSpan: 3, alignVertical: 'center' },
    null,
    null,
    { value: plan.meta, type: Number, format: MONEDA, fontWeight: 'bold', fontSize: 16, align: 'right', columnSpan: 2 },
    null,
  ])
  vacia()

  const encabezado = { fontWeight: 'bold', textColor: '#FFFFFF', backgroundColor: AZUL, height: 26, alignVertical: 'center' }
  filas.push([
    { value: 'REFERENCIA', ...encabezado },
    { value: 'FECHA / PERIODO', ...encabezado },
    { value: 'APARTADO', ...encabezado, align: 'right' },
    { value: 'ACUMULADO', ...encabezado, align: 'right' },
    { value: 'PENDIENTE', ...encabezado, align: 'right' },
  ])

  // Una fila por semana con algo apartado y las programadas (las semanas sin movimiento no salen).
  const visibles = plan.semanas.filter((s) => s.monto !== 0)
  visibles.forEach((s, i) => {
    const programado = s.programado
    const final = plan.completa && s.sabado.getTime() === plan.completa.getTime()
    const fecha =
      s.movimientos.length === 1
        ? format(new Date(`${s.movimientos[0].Fecha}T12:00:00`), 'dd MMM yyyy', { locale: es })
        : programado
          ? format(s.sabado, 'dd MMM yyyy', { locale: es })
          : `Semana ${s.numero}\n${rangoSemana(s)}`
    const base = {
      ...borde,
      wrap: true,
      height: 32,
      alignVertical: 'center',
      backgroundColor: final ? '#E9EDF1' : i % 2 ? GRIS : undefined,
      fontWeight: final ? 'bold' : undefined,
      textColor: programado && !final ? '#6B7280' : undefined,
      fontStyle: programado && !final ? 'italic' : undefined,
    }
    filas.push([
      { value: referencia(a, s.movimientos, programado), ...base },
      { value: fecha, ...base },
      { value: s.monto, type: Number, format: MONEDA, align: 'right', ...base },
      { value: s.acumulado, type: Number, format: MONEDA, align: 'right', ...base },
      { value: s.pendiente, type: Number, format: MONEDA, align: 'right', ...base },
    ])
  })
  if (!visibles.length)
    filas.push([{ value: 'Todavía no hay nada apartado', textColor: '#6B7280', columnSpan: 5 }, null, null, null, null])

  vacia()
  filas.push([
    { value: `Acumulado al ${format(hoy, "d 'de' MMMM", { locale: es })}`, fontWeight: 'bold', fontSize: 12, columnSpan: 3 },
    null,
    null,
    { value: plan.acumulado, type: Number, format: MONEDA, fontWeight: 'bold', fontSize: 12, align: 'right', columnSpan: 2 },
    null,
  ])
  filas.push([
    { value: 'Pendiente para completar', fontSize: 12, columnSpan: 3 },
    null,
    null,
    { value: plan.pendiente, type: Number, format: MONEDA, fontSize: 12, align: 'right', columnSpan: 2 },
    null,
  ])
  if (plan.completa)
    filas.push([
      {
        value: `${plan.cumplida ? 'Meta completada el' : 'Meta completa el'} ${fechaLarga(plan.completa)}`,
        fontWeight: 'bold',
        fontSize: 12,
        columnSpan: 5,
      },
      null,
      null,
      null,
      null,
    ])

  // Firmas: dos por renglón, con la línea arriba del nombre.
  const responsables = a.Responsables.length ? a.Responsables : [{ Nombre: '', Cargo: 'Responsable de apartados' }]
  for (let i = 0; i < responsables.length; i += 2) {
    vacia()
    vacia()
    filas.push([null, null, null, null, null].map(() => ({ value: '', height: 36 })))
    const par = responsables.slice(i, i + 2)
    const linea = { topBorderStyle: 'medium', topBorderColor: AZUL, align: 'center', columnSpan: 2 }
    const celdas = (texto: (r: (typeof par)[number]) => string, extra: Record<string, unknown>) => {
      const izquierda = { value: texto(par[0]), ...extra }
      const derecha = par[1] ? { value: texto(par[1]), ...extra } : null
      return [izquierda, null, null, derecha, null]
    }
    filas.push(celdas((r) => r.Nombre, linea))
    filas.push(celdas((r) => r.Cargo, { align: 'center', columnSpan: 2, textColor: '#4B5563' }))
  }

  const nombre = `Apartado ${a.Beneficiario ?? a.Nombre} ${format(hoy, 'yyyy-MM-dd')}`.replace(/[\\/:*?"<>|]/g, '')
  await writeXlsxFile(
    filas as never,
    {
      sheet: 'Programa de apartados',
      columns: [{ width: 21 }, { width: 16 }, { width: 14 }, { width: 14 }, { width: 14 }],
      showGridLines: false,
    },
    { fontFamily: 'Calibri', fontSize: 11 },
  ).toFile(`${nombre}.xlsx`)
}
