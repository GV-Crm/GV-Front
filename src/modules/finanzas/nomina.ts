import { addDays, addWeeks, endOfMonth, format, getISOWeek, startOfMonth, startOfWeek } from 'date-fns'
import { es } from 'date-fns/locale'
import type { NominaPeriodo, TrabajadorNomina } from './api'
import { clave } from './formato'

/*
 * Nómina semanal (como la hoja impresa): por trabajador, faltas, días laborados, costo por día, deducciones y lo que
 * se paga en la semana.
 *   - Costo por día = sueldo semanal ÷ 7.
 *   - Días laborados = los 7 días de la semana (o los que ya trabajaba, si entró a media semana) menos las faltas.
 *   - Se paga = costo por día × días laborados; deducciones = sueldo semanal − lo que se paga.
 * Las faltas justificadas, vacaciones e incapacidades no se descuentan.
 */

export type SemanaNomina = {
  /** Lunes (YYYY-MM-DD). */
  desde: string
  /** Domingo (YYYY-MM-DD). */
  hasta: string
  /** Número de semana del año (ISO), como en la hoja: "Semana 46". */
  numero: number
  inicio: Date
  fin: Date
}

export type FilaNomina = TrabajadorNomina & {
  costoDia: number | null
  diasLaborados: number
  deducciones: number | null
  /** Lo que se le paga en la semana. */
  pago: number | null
}

const centavos = (n: number) => Math.round(n * 100) / 100

/** Las semanas (lunes a domingo) que tocan el mes, en orden. */
export function semanasDelMes(mes: Date): SemanaNomina[] {
  const semanas: SemanaNomina[] = []
  const fin = endOfMonth(mes)
  for (let inicio = startOfWeek(startOfMonth(mes), { weekStartsOn: 1 }); inicio <= fin; inicio = addWeeks(inicio, 1)) {
    const domingo = addDays(inicio, 6)
    semanas.push({ desde: clave(inicio), hasta: clave(domingo), numero: getISOWeek(inicio), inicio, fin: domingo })
  }
  return semanas
}

export function filaDeNomina(t: TrabajadorNomina): FilaNomina {
  const diasLaborados = Math.max(t.dias - t.faltas, 0)
  if (t.SueldoSemanal === null) return { ...t, costoDia: null, diasLaborados, deducciones: null, pago: null }
  const costoDia = t.SueldoSemanal / 7
  const pago = centavos(costoDia * diasLaborados)
  return { ...t, costoDia: centavos(costoDia), diasLaborados, deducciones: centavos(t.SueldoSemanal - pago), pago }
}

/** Filas ordenadas como en la hoja: por departamento (área) y después por nombre. */
export function filasDeNomina(nomina: NominaPeriodo): FilaNomina[] {
  return nomina.trabajadores
    .map(filaDeNomina)
    .sort((a, b) => (a.Area ?? '￿').localeCompare(b.Area ?? '￿', 'es') || a.Nombre.localeCompare(b.Nombre, 'es'))
}

export function totalesDeNomina(filas: FilaNomina[]) {
  const suma = (f: (x: FilaNomina) => number | null) => centavos(filas.reduce((s, x) => s + (f(x) ?? 0), 0))
  return {
    faltas: filas.reduce((s, x) => s + x.faltas, 0),
    costoDia: suma((x) => x.costoDia),
    deducciones: suma((x) => x.deducciones),
    pago: suma((x) => x.pago),
    sueldoSemanal: suma((x) => x.SueldoSemanal),
    sueldoMensual: suma((x) => x.SueldoMensual),
    sinSueldo: filas.filter((x) => x.SueldoSemanal === null).length,
  }
}

/** "DEL 9 DE NOVIEMBRE AL 15 DE NOVIEMBRE DEL 2026" (en mayúsculas en los reportes). */
export const periodoLargo = (s: SemanaNomina) =>
  `del ${format(s.inicio, "d 'de' MMMM", { locale: es })} al ${format(s.fin, "d 'de' MMMM 'del' yyyy", { locale: es })}`

/** "9–15 nov" */
export const periodoCorto = (s: SemanaNomina) =>
  s.inicio.getMonth() === s.fin.getMonth()
    ? `${format(s.inicio, 'd')}–${format(s.fin, 'd MMM', { locale: es })}`
    : `${format(s.inicio, 'd MMM', { locale: es })} – ${format(s.fin, 'd MMM', { locale: es })}`
