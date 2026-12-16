import { addDays, addWeeks, differenceInCalendarWeeks, format, getISOWeek, startOfWeek } from 'date-fns'
import { es } from 'date-fns/locale'
import type { Apartado, MovimientoApartado } from './api'
import { clave } from './formato'

/*
 * Un apartado visto por semana (lunes a domingo, como en el resto de la app). La meta se reparte entre semanas:
 *   - con aporte por semana: esa cantidad cada semana (la última, lo que falte);
 *   - sin aporte pero con fecha límite: la meta entre las semanas que van del inicio a la fecha límite;
 *   - sin ninguno de los dos no hay reparto: solo se ve lo que se ha apartado cada semana.
 * Las semanas pasadas y la actual muestran lo que de verdad se apartó; las que siguen, lo programado para llegar
 * a la meta (de ahí sale en qué semana se completa).
 */

export type SemanaApartado = {
  /** Lunes de la semana (YYYY-MM-DD). */
  clave: string
  /** Número de semana del año (ISO), como "Semana 44". */
  numero: number
  inicio: Date
  fin: Date
  /** Sábado de esa semana: el día de pago, la fecha que sale en el documento. */
  sabado: Date
  cuando: 'pasada' | 'actual' | 'futura'
  /** Lo que tocaba apartar según el reparto (null si no hay reparto). */
  meta: number | null
  /** Lo que de verdad se apartó (aportaciones menos retiros). */
  real: number
  /** Lo que cuenta en el acumulado: lo apartado o, si falta (esta semana y las que siguen), lo programado. */
  monto: number
  /** El monto es programado (todavía no se aparta). */
  programado: boolean
  movimientos: MovimientoApartado[]
  acumulado: number
  pendiente: number
}

export type PlanApartado = {
  semanas: SemanaApartado[]
  meta: number
  /** Cuánto toca por semana según el reparto (null si no hay). */
  porSemana: number | null
  /** De dónde sale el reparto. */
  origen: 'aporte' | 'fecha' | null
  /** Lo apartado hasta hoy. */
  acumulado: number
  pendiente: number
  /** Sábado de la semana en que se completa (ya completa o programado); null si no se puede saber. */
  completa: Date | null
  /** Ya se llegó a la meta. */
  cumplida: boolean
  /** Semanas pasadas en las que se apartó menos de lo que tocaba. */
  atrasadas: number
}

const centavos = (n: number) => Math.round(n * 100) / 100
const lunes = (fecha: Date) => startOfWeek(fecha, { weekStartsOn: 1 })
const deClave = (fechaClave: string) => new Date(`${fechaClave}T12:00:00`)
/** Máximo de semanas a programar hacia adelante (para no hacer una tabla infinita con aportes muy chicos). */
const MAX_SEMANAS_FUTURAS = 156

export function planDelApartado(a: Apartado, movimientos: MovimientoApartado[], hoy = new Date()): PlanApartado {
  const meta = a.Meta ?? 0
  const estaSemana = lunes(hoy)

  // Desde dónde se cuenta: la fecha de inicio o, en los viejos, desde que se creó; antes si hay aportaciones previas.
  const fechas = [deClave(a.FechaInicio ?? a.CreadoEn.slice(0, 10)), ...movimientos.map((m) => deClave(m.Fecha))]
  const primera = lunes(new Date(Math.min(...fechas.map((f) => f.getTime()))))
  const limite = a.FechaLimite ? lunes(deClave(a.FechaLimite)) : null

  let porSemana: number | null = null
  let origen: PlanApartado['origen'] = null
  if (a.AporteSemanal) {
    porSemana = a.AporteSemanal
    origen = 'aporte'
  } else if (limite && meta > 0) {
    const total = Math.max(differenceInCalendarWeeks(limite, primera, { weekStartsOn: 1 }) + 1, 1)
    // Hacia arriba al centavo, para que la suma llegue a la meta; la última semana lleva lo que falte.
    porSemana = Math.ceil((meta / total) * 100) / 100
    origen = 'fecha'
  }

  // Lo apartado por semana (aportaciones suman, retiros restan).
  const porClave = new Map<string, MovimientoApartado[]>()
  for (const m of movimientos) {
    const k = clave(lunes(deClave(m.Fecha)))
    porClave.set(k, [...(porClave.get(k) ?? []), m])
  }
  const ultimaConMovimiento = movimientos.length ? lunes(deClave(movimientos[movimientos.length - 1].Fecha)) : primera
  // Hasta esta semana (o la del último movimiento); si empieza más adelante, al menos su primera semana.
  const hastaReal = new Date(Math.max(estaSemana.getTime(), ultimaConMovimiento.getTime(), primera.getTime()))

  const semanas: SemanaApartado[] = []
  /** Lo acumulado hasta la última semana agregada (incluye lo programado). */
  let acumulado = 0
  let acumuladoHoy = 0
  let atrasadas = 0
  const nueva = (
    inicio: Date,
    cuando: SemanaApartado['cuando'],
    tocaba: number | null,
    real: number,
    monto: number,
    movs: MovimientoApartado[],
  ) => {
    acumulado = centavos(acumulado + monto)
    semanas.push({
      clave: clave(inicio),
      numero: getISOWeek(inicio),
      inicio,
      fin: addDays(inicio, 6),
      sabado: addDays(inicio, 5),
      cuando,
      meta: tocaba,
      real: centavos(real),
      monto: centavos(monto),
      programado: centavos(monto) !== centavos(real),
      movimientos: movs,
      acumulado,
      pendiente: centavos(Math.max(meta - acumulado, 0)),
    })
  }
  /** Lo que toca una semana: lo del reparto, sin pasarse de lo que falta. */
  const toca = (cantidad: number | null) =>
    cantidad === null ? null : centavos(Math.max(Math.min(cantidad, meta - acumulado), 0))

  for (let inicio = primera; inicio <= hastaReal; inicio = addWeeks(inicio, 1)) {
    const movs = porClave.get(clave(inicio)) ?? []
    const real = centavos(movs.reduce((s, m) => s + (m.Tipo === 'salida' ? m.Monto : -m.Monto), 0))
    const cuando = inicio < estaSemana ? 'pasada' : inicio.getTime() === estaSemana.getTime() ? 'actual' : 'futura'
    const tocaba = toca(porSemana)
    if (cuando === 'pasada' && tocaba && real < tocaba) atrasadas++
    // En la semana actual, si todavía no se aparta lo que toca, lo que falta se cuenta como programado.
    const monto = cuando === 'actual' && tocaba !== null && real < tocaba ? tocaba : real
    acumuladoHoy = centavos(acumuladoHoy + real)
    nueva(inicio, cuando, tocaba, real, monto, movs)
  }

  let completa: Date | null = null
  const cumplida = meta > 0 && acumuladoHoy >= meta
  if (cumplida) completa = semanas.find((s) => !s.programado && s.acumulado >= meta)?.sabado ?? null

  // Lo programado: desde la semana siguiente, lo que toque cada semana hasta llegar a la meta. Con fecha límite y sin
  // aporte fijo, lo que falte se reparte entre las semanas que quedan (si va atrasado, toca más por semana).
  if (!cumplida && meta > 0) {
    const siguiente = addWeeks(semanas[semanas.length - 1].inicio, 1)
    let futuro = porSemana
    if (origen === 'fecha' && limite) {
      const quedan = differenceInCalendarWeeks(limite, siguiente, { weekStartsOn: 1 }) + 1
      futuro = quedan > 0 ? Math.ceil(((meta - acumulado) / quedan) * 100) / 100 : null
    }
    if (futuro) {
      for (let inicio = siguiente, n = 0; acumulado < meta && n < MAX_SEMANAS_FUTURAS; inicio = addWeeks(inicio, 1), n++) {
        const tocaba = toca(futuro)!
        nueva(inicio, 'futura', tocaba, 0, tocaba, [])
      }
    }
    const ultima = semanas[semanas.length - 1]
    if (ultima.acumulado >= meta) completa = ultima.sabado
  }

  return {
    semanas,
    meta,
    porSemana,
    origen,
    acumulado: acumuladoHoy,
    pendiente: centavos(Math.max(meta - acumuladoHoy, 0)),
    completa,
    cumplida,
    atrasadas,
  }
}

/** "2–8 nov" o "27 oct – 2 nov". */
export function rangoSemana(s: { inicio: Date; fin: Date }) {
  const mismoMes = s.inicio.getMonth() === s.fin.getMonth()
  return mismoMes
    ? `${format(s.inicio, 'd')}–${format(s.fin, 'd MMM', { locale: es })}`
    : `${format(s.inicio, 'd MMM', { locale: es })} – ${format(s.fin, 'd MMM', { locale: es })}`
}

/** "sábado 28 de noviembre de 2026" */
export const fechaLarga = (fecha: Date) => format(fecha, "EEEE d 'de' MMMM 'de' yyyy", { locale: es })
