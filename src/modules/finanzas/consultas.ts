import { useDatos } from '@/lib/consultas'
import { getSueldos, type EmpleadoConSueldo } from './api'

/** Sueldo fijo de cada trabajador. Lo comparten el Resumen, la Nómina general y Prestaciones. */
export function useSueldos() {
  return useDatos<EmpleadoConSueldo[]>(['sueldos'], getSueldos)
}
