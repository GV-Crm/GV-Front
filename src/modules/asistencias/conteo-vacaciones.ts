import { festivo } from './festivos'
import { claveFecha, fechaDesdeClave } from './formatHora'
import type { HorarioDia } from './types'

/** Por qué un día del rango cuenta o no como vacaciones. */
export type DiaDelRango = { fecha: string; tipo: 'cuenta' | 'descanso' | 'festivo'; motivo?: string }

/** Sin horario conocido se descansa el domingo. */
const descansaEse = (fecha: string, horarioSemanal?: HorarioDia[]) => {
  const diaSemana = fechaDesdeClave(fecha).getDay()
  return horarioSemanal ? horarioSemanal[diaSemana] === null : diaSemana === 0
}

/** Tope para no congelar la pantalla con un rango absurdo. */
const MAX_DIAS_RANGO = 400

/**
 * Cada día de calendario entre `desde` y `hasta`: si cuenta como vacaciones o no, y por qué (su descanso semanal o un
 * festivo oficial del art. 74). Solo cuentan los días laborables (art. 76).
 */
export function desglosarRango(desde: string, hasta: string, horarioSemanal?: HorarioDia[]): DiaDelRango[] {
  if (!desde || !hasta || desde > hasta) return []
  const dias: DiaDelRango[] = []
  for (let d = fechaDesdeClave(desde); claveFecha(d) <= hasta && dias.length < MAX_DIAS_RANGO; d.setDate(d.getDate() + 1)) {
    const fecha = claveFecha(d)
    const nombreFestivo = festivo(fecha)
    if (descansaEse(fecha, horarioSemanal)) dias.push({ fecha, tipo: 'descanso', motivo: 'Descanso semanal' })
    else if (nombreFestivo) dias.push({ fecha, tipo: 'festivo', motivo: nombreFestivo })
    else dias.push({ fecha, tipo: 'cuenta' })
  }
  return dias
}

/** Si el día no cuenta como vacaciones (descanso o festivo), para deshabilitarlo en el calendario. */
export const noCuenta = (fecha: string, horarioSemanal?: HorarioDia[]) => descansaEse(fecha, horarioSemanal) || festivo(fecha) !== null

/** El primer día laborable después de `fecha`: cuando se reincorpora. */
export function diaDeRegreso(fecha: string, horarioSemanal?: HorarioDia[]) {
  const d = fechaDesdeClave(fecha)
  for (let i = 0; i < 30; i++) {
    d.setDate(d.getDate() + 1)
    if (!noCuenta(claveFecha(d), horarioSemanal)) return claveFecha(d)
  }
  return claveFecha(d)
}

/** La racha más larga de días de vacaciones seguidos (sin contar en medio sus descansos ni festivos). */
export function rachaMasLarga(fechas: string[], horarioSemanal?: HorarioDia[]) {
  let mejor = 0
  let actual = 0
  for (let i = 0; i < fechas.length; i++) {
    const seguida = i > 0 && desglosarRango(fechas[i - 1], fechas[i], horarioSemanal).filter((d) => d.tipo === 'cuenta').length === 2
    actual = seguida ? actual + 1 : 1
    mejor = Math.max(mejor, actual)
  }
  return mejor
}
