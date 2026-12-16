import { pedirJson } from '@/lib/api'
import type {
  Asistencia,
  Calendario,
  ChecadaManual,
  Empleado,
  EmpleadoDetalle,
  HorarioDia,
  Incapacidades,
  PeriodoIncapacidad,
  PeriodoVacaciones,
  Vacaciones,
} from './types'

export function getAsistencias(): Promise<Asistencia[]> {
  return pedirJson('/api/asistencias')
}

export function getEmpleados(): Promise<Empleado[]> {
  return pedirJson('/api/empleados')
}

export function getDetalles(uuid: string): Promise<EmpleadoDetalle> {
  return pedirJson(`/api/empleados/${uuid}`)
}

/** Estado de cada día (máx. 31). Sin `desde` el backend usa hoy; los días futuros no se devuelven. */
export function getCalendario(filtro: { desde?: string; hasta?: string; uuid?: string } = {}): Promise<Calendario> {
  const params = new URLSearchParams(Object.entries(filtro).filter((par): par is [string, string] => Boolean(par[1])))
  return pedirJson(`/api/calendario?${params}`)
}

/** Vacaciones y prima vacacional según su antigüedad. Los montos en pesos requieren "gestionar DatosPersonales". */
export function getVacaciones(uuid: string): Promise<Vacaciones> {
  return pedirJson(`/api/empleados/${uuid}/vacaciones`)
}

/**
 * Registra una solicitud de vacaciones con sus días exactos (YYYY-MM-DD; pueden ser salteados, sin domingos).
 * Requiere "gestionar Vacaciones".
 */
export function registrarVacaciones(uuid: string, fechas: string[], nota?: string): Promise<PeriodoVacaciones> {
  return pedirJson('/api/vacaciones', { method: 'POST', body: { uuid, fechas, nota }, aviso: 'Vacaciones registradas' })
}

/** Quita un periodo de vacaciones. Requiere "gestionar Vacaciones". */
export function quitarVacaciones(id: number): Promise<unknown> {
  return pedirJson(`/api/vacaciones/${id}`, { method: 'DELETE', aviso: 'Vacaciones quitadas' })
}

/** Incapacidades registradas del trabajador. Requiere "ver Asistencia". */
export function getIncapacidades(uuid: string): Promise<Incapacidades> {
  return pedirJson(`/api/empleados/${uuid}/incapacidades`)
}

/**
 * Registra una incapacidad con sus días exactos (YYYY-MM-DD; pueden ser salteados, sin domingos) y su leyenda.
 * Requiere "gestionar Incapacidad".
 */
export function registrarIncapacidad(uuid: string, fechas: string[], nota?: string): Promise<PeriodoIncapacidad> {
  return pedirJson('/api/incapacidades', { method: 'POST', body: { uuid, fechas, nota }, aviso: 'Incapacidad registrada' })
}

/** Quita una incapacidad. Requiere "gestionar Incapacidad". */
export function quitarIncapacidad(id: number): Promise<unknown> {
  return pedirJson(`/api/incapacidades/${id}`, { method: 'DELETE', aviso: 'Incapacidad quitada' })
}

/** Horas `HH:MM` (hora de México) de las checadas a mano de un día. Las que no se llenan no se mandan. */
export type HorasManuales = { entrada?: string; salida?: string; inicioExtra?: string; finExtra?: string }

/**
 * Registra a mano las checadas de un día (cuando falló el checador). `motivo` es obligatorio.
 * Requiere "registrar Checada".
 */
export function registrarChecadasManuales(uuid: string, fecha: string, horas: HorasManuales, motivo: string): Promise<ChecadaManual[]> {
  return pedirJson('/api/checadas-manuales', { method: 'POST', body: { uuid, fecha, ...horas, motivo }, aviso: 'Checada registrada' })
}

/** Quita una checada a mano. Requiere "registrar Checada". */
export function quitarChecadaManual(id: number): Promise<unknown> {
  return pedirJson(`/api/checadas-manuales/${id}`, { method: 'DELETE', aviso: 'Checada quitada' })
}

/**
 * Da permiso para salir antes: abre 10 minutos para que cheque su salida. Solo hoy, si ya llegó.
 * Requiere "autorizar Salida".
 */
export function darPermisoSalida(uuid: string, motivo?: string): Promise<{ id: number; VenceEn: string }> {
  return pedirJson('/api/permisos-salida', { method: 'POST', body: { uuid, motivo }, aviso: 'Permiso de salida autorizado' })
}

/** Cancela un permiso de salida que todavía no se usa. Requiere "autorizar Salida". */
export function cancelarPermisoSalida(id: number): Promise<unknown> {
  return pedirJson(`/api/permisos-salida/${id}`, { method: 'DELETE', aviso: 'Permiso de salida quitado' })
}

/** Requiere el permiso "justificar Falta". Para justificar, `motivo` es obligatorio. */
export function justificarFalta(uuid: string, fecha: string, justificada: boolean, motivo?: string): Promise<unknown> {
  return pedirJson('/api/faltas/justificar', { method: 'POST', body: { uuid, fecha, justificada, motivo }, aviso: justificada ? 'Falta justificada' : 'Justificación quitada' })
}

/** Un horario del trabajador: de domingo (0) a sábado (6), y la fecha desde la que aplica. */
export type VersionHorario = { vigenteDesde: string; dias: HorarioDia[] }

export type HorarioEmpleado = {
  hoy: string
  /** El horario de quien no tiene uno propio (L-V 8 a 18, S 8 a 14). */
  general: HorarioDia[]
  /** El que aplica hoy. */
  actual: HorarioDia[]
  /** Todos sus horarios, del más viejo al más nuevo (los de fecha futura son cambios programados). */
  versiones: VersionHorario[]
}

/** Horario del trabajador. Requiere "ver Asistencia", "editar Empleado" o "editar Horario". */
export function getHorario(uuid: string): Promise<HorarioEmpleado> {
  return pedirJson(`/api/empleados/${uuid}/horario`)
}

/** Asigna un horario desde una fecha (reemplaza el que empezara ese mismo día). Requiere "editar Horario". */
export function guardarHorario(uuid: string, horario: VersionHorario): Promise<VersionHorario> {
  return pedirJson(`/api/empleados/${uuid}/horario`, { method: 'PUT', body: horario, aviso: 'Horario guardado' })
}

/** Quita un cambio de horario: desde esa fecha vuelve a aplicar el anterior. Requiere "editar Horario". */
export function quitarHorario(uuid: string, vigenteDesde: string): Promise<void> {
  return pedirJson(`/api/empleados/${uuid}/horario?vigenteDesde=${vigenteDesde}`, { method: 'DELETE', aviso: 'Horario quitado' })
}
