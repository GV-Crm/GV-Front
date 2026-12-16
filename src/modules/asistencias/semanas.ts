import { addDays, endOfMonth, format, startOfMonth, startOfWeek } from 'date-fns'
import { es } from 'date-fns/locale'
import { claveFecha, minutosTrabajados } from './formatHora'
import type { DiaCalendario, EstadoDia } from './types'

export type FilaHoras = { dia: DiaCalendario; horas: ReturnType<typeof minutosTrabajados> }

/** Una semana (de lunes a domingo) recortada a los días del mes que se está viendo. */
export type Semana = {
  /** Fecha del lunes, `YYYY-MM-DD`. Sirve de identificador. */
  clave: string
  /** 1, 2, 3… dentro del mes. */
  numero: number
  /** Primer y último día de la semana que caen dentro del mes. */
  inicio: Date
  fin: Date
  /** Días con algo que mostrar (los domingos sin checadas no cuentan), en orden. */
  filas: FilaHoras[]
  /** De lunes a sábado (dentro del mes), para la gráfica por día. */
  laborables: { clave: string; fecha: Date; fila: FilaHoras | null }[]
  total: number
  jornada: number
  /** Tiempo extra que cuenta: solo las horas completas de cada día. */
  extra: number
  /** Todo el tiempo extra registrado (con los minutos que no completaron una hora). */
  extraRegistrado: number
  diasConHoras: number
  /** Cuántos días hubo de cada estado. */
  estados: Partial<Record<EstadoDia, number>>
  /** Días con entrada pero sin salida (o al revés): no se pueden contar. */
  incompletos: number
}

/** Estados que se cuentan en el resumen de la semana, en este orden. */
export const ESTADOS_SEMANA: EstadoDia[] = [
  'asistio',
  'retardo',
  'permiso',
  'sin_salida',
  'sin_entrada',
  'falta',
  'justificada',
  'vacaciones',
  'incapacidad',
]

const lunesDe = (fecha: Date) => startOfWeek(fecha, { weekStartsOn: 1 })

/** Agrupa los días del mes por semana (lunes a domingo). La primera y la última pueden quedar incompletas. */
export function agruparPorSemana(mes: Date, dias: DiaCalendario[]): Semana[] {
  const primerDia = startOfMonth(mes)
  const ultimoDia = endOfMonth(mes)
  const porFecha = new Map(dias.map((d) => [d.fecha, d]))

  const semanas: Semana[] = []
  for (let lunes = lunesDe(primerDia); lunes <= ultimoDia; lunes = addDays(lunes, 7)) {
    const inicio = lunes < primerDia ? primerDia : lunes
    const domingo = addDays(lunes, 6)
    const fin = domingo > ultimoDia ? ultimoDia : domingo

    const filas: FilaHoras[] = []
    const laborables: Semana['laborables'] = []
    for (let f = inicio; f <= fin; f = addDays(f, 1)) {
      const clave = claveFecha(f)
      const dia = porFecha.get(clave)
      const esDomingo = f.getDay() === 0
      const fila = dia && (dia.estado !== 'descanso' || dia.checadas.length > 0) ? { dia, horas: minutosTrabajados(dia) } : null
      if (fila) filas.push(fila)
      if (!esDomingo) laborables.push({ clave, fecha: f, fila })
    }

    // Una "semana" que en este mes es solo un domingo (p. ej. el día 1 cae en domingo) no se muestra.
    if (laborables.length === 0 && filas.length === 0) continue

    const conHoras = filas.flatMap((f) => (f.horas ? [f.horas] : []))
    const estados: Semana['estados'] = {}
    for (const { dia } of filas) estados[dia.estado] = (estados[dia.estado] ?? 0) + 1

    semanas.push({
      clave: claveFecha(lunes),
      numero: semanas.length + 1,
      inicio,
      fin,
      filas,
      laborables,
      total: conHoras.reduce((s, h) => s + h.total, 0),
      jornada: conHoras.reduce((s, h) => s + h.jornada, 0),
      extra: conHoras.reduce((s, h) => s + h.extraCuenta, 0),
      extraRegistrado: conHoras.reduce((s, h) => s + h.extra, 0),
      diasConHoras: conHoras.length,
      estados,
      incompletos: filas.filter((f) => !f.horas && (f.dia.entrada || f.dia.salida)).length,
    })
  }
  return semanas
}

/** La semana que se muestra al abrir el mes: la de hoy si hoy cae en este mes; si no, la última con horas; si no, la primera. */
export function semanaInicial(semanas: Semana[], hoy = new Date()): string | undefined {
  const actual = semanas.find((s) => esSemanaActual(s, hoy))
  if (actual) return actual.clave
  const conHoras = semanas.filter((s) => s.diasConHoras > 0)
  return (conHoras.at(-1) ?? semanas[0])?.clave
}

/** ¿Hoy cae en esta semana, dentro del mes que se está viendo? */
export function esSemanaActual(semana: Pick<Semana, 'inicio' | 'fin'>, hoy = new Date()) {
  const clave = claveFecha(hoy)
  return claveFecha(semana.inicio) <= clave && clave <= claveFecha(semana.fin)
}

/** "3 al 8 de noviembre" · "1 de noviembre" */
export function rangoSemana(semana: Pick<Semana, 'inicio' | 'fin'>) {
  const mes = format(semana.fin, "'de' MMMM", { locale: es })
  if (claveFecha(semana.inicio) === claveFecha(semana.fin)) return `${semana.inicio.getDate()} ${mes}`
  return `${semana.inicio.getDate()} al ${semana.fin.getDate()} ${mes}`
}

/** "3–8 nov" (corto, para los botones de semana). */
export function rangoCorto(semana: Pick<Semana, 'inicio' | 'fin'>) {
  const mes = format(semana.fin, 'MMM', { locale: es }).replace('.', '')
  if (claveFecha(semana.inicio) === claveFecha(semana.fin)) return `${semana.inicio.getDate()} ${mes}`
  return `${semana.inicio.getDate()}–${semana.fin.getDate()} ${mes}`
}
