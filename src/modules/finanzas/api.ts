import { pedirJson } from '@/lib/api'

export type Sueldo = {
  SueldoMensual: number
  SueldoSemanal: number
  ActualizadoEn: string
  ActualizadoPor: string | null
}

export type EmpleadoConSueldo = {
  Uuid: string
  Nombre: string
  Area: string | null
  Foto: string | null
  Activo: boolean | null
  /** null si todavía no se registra cuánto se le paga. */
  Sueldo: Sueldo | null
}

/** Todos los trabajadores con su sueldo. Requiere "ver Finanzas" (o "editar Finanzas"). */
export function getSueldos(): Promise<EmpleadoConSueldo[]> {
  return pedirJson('/api/sueldos')
}

/** Guarda el sueldo mensual y semanal de un trabajador. Requiere "editar Finanzas". */
export function guardarSueldo(uuid: string, sueldo: { SueldoMensual: number; SueldoSemanal: number }): Promise<Sueldo> {
  return pedirJson(`/api/sueldos/${uuid}`, { method: 'PUT', body: sueldo })
}

/** Quita el sueldo registrado. Requiere "editar Finanzas". */
export function quitarSueldo(uuid: string): Promise<void> {
  return pedirJson(`/api/sueldos/${uuid}`, { method: 'DELETE' })
}
