import type { TipoContrato } from './contratos'
import { pedirJson } from '@/lib/api'
import type { Empleado } from '@/modules/asistencias/types'

export type NuevoTrabajador = {
  Nombre: string
  Area: string
  Ingreso: string
  TipoContrato?: TipoContrato | null
  /** Puesto (sale en la nómina semanal). */
  Puesto?: string | null
}

/** Área del catálogo y cuántos trabajadores activos tiene. */
export type Area = { id: number; Nombre: string; trabajadores: number }

export function getAreas(): Promise<Area[]> {
  return pedirJson('/api/areas')
}

/** Agrega un área al catálogo. Requiere "gestionar Empleado" o "editar Empleado". */
export function crearArea(nombre: string): Promise<Area> {
  return pedirJson('/api/areas', { method: 'POST', body: { Nombre: nombre }, aviso: 'Área creada' })
}

/** Cambia el nombre de un área; sus trabajadores pasan al nombre nuevo. Requiere "gestionar Empleado" o "editar Empleado". */
export function renombrarArea(id: number, nombre: string): Promise<{ id: number; Nombre: string; anterior: string }> {
  return pedirJson(`/api/areas/${id}`, { method: 'PATCH', body: { Nombre: nombre }, aviso: 'Área renombrada' })
}

/** Quita un área que ningún trabajador tiene. Requiere "gestionar Empleado". */
export function quitarArea(id: number): Promise<unknown> {
  return pedirJson(`/api/areas/${id}`, { method: 'DELETE', aviso: 'Área eliminada' })
}

export type ContactoEmergencia = { Nombre: string; Parentesco: string; Telefono: string }

/** Datos sensibles: solo los ve quien tiene el permiso "gestionar DatosPersonales". Los vacíos llegan como null. */
export type DatosPersonales = {
  FechaNacimiento: string | null
  Celular: string | null
  Correo: string | null
  CURP: string | null
  RFC: string | null
  NSS: string | null
  Domicilio: string | null
  ContactosEmergencia: ContactoEmergencia[]
  /** En pesos. Con él se calcula la prima vacacional. */
  SalarioDiario: number | null
}

export type DatosPersonalesGuardados = DatosPersonales & { ActualizadoEn: string | null; ActualizadoPor: string | null }

/**
 * Requiere el permiso "gestionar Empleado". `DatosPersonales` es opcional y requiere además
 * "gestionar DatosPersonales". El sistema le asigna su ID de checador (`PinChecador`).
 */
export function crearTrabajador(datos: NuevoTrabajador & { DatosPersonales?: DatosPersonales }): Promise<Empleado> {
  return pedirJson('/api/empleados', { method: 'POST', body: datos, aviso: 'Trabajador dado de alta' })
}

/** Requiere el permiso "gestionar DatosPersonales". */
export function getDatosPersonales(uuid: string): Promise<DatosPersonalesGuardados> {
  return pedirJson(`/api/empleados/${uuid}/datos-personales`)
}

/** Reemplaza todos los datos personales. Si la CURP, RFC o NSS ya es de otro trabajador, responde con error. */
export function guardarDatosPersonales(uuid: string, datos: DatosPersonales): Promise<DatosPersonalesGuardados> {
  return pedirJson(`/api/empleados/${uuid}/datos-personales`, { method: 'PUT', body: datos, aviso: 'Datos personales guardados' })
}

/** `false` = dar de baja, `true` = reactivar. Requiere el permiso "gestionar Empleado". */
export function cambiarActivo(uuid: string, activo: boolean): Promise<Empleado> {
  return pedirJson(`/api/empleados/${uuid}`, { method: 'PATCH', body: { Activo: activo }, aviso: activo ? 'Trabajador reactivado' : 'Trabajador dado de baja' })
}

/** Cambia nombre, área y fecha de ingreso. Requiere el permiso "editar Empleado". */
export function editarTrabajador(uuid: string, datos: NuevoTrabajador): Promise<Empleado> {
  return pedirJson(`/api/empleados/${uuid}/perfil`, { method: 'PATCH', body: datos, aviso: 'Cambios guardados' })
}

/** Cambia la foto. `imagen` viene de prepararFotoDePerfil (src/lib/imagen.ts). Requiere "editar Empleado". */
export function subirFotoTrabajador(uuid: string, imagen: string): Promise<{ Foto: string }> {
  return pedirJson(`/api/empleados/${uuid}/foto`, { method: 'POST', body: { imagen }, aviso: 'Foto actualizada' })
}

/** Quita la foto (vuelven a verse las iniciales). Requiere "editar Empleado". */
export function quitarFotoTrabajador(uuid: string): Promise<{ Foto: null }> {
  return pedirJson(`/api/empleados/${uuid}/foto`, { method: 'DELETE', aviso: 'Foto quitada' })
}

export type AccesoBitacora = {
  id: number
  Accion: 'consulta' | 'alta' | 'cambio'
  Campos: string[] | null
  Nota: string | null
  Usuario: string
  Correo: string
  IP: string | null
  Fecha: string
}

/** Quién consultó o cambió los datos personales del trabajador. Requiere "ver Bitacora". */
export function getBitacora(uuid: string): Promise<AccesoBitacora[]> {
  return pedirJson(`/api/empleados/${uuid}/datos-personales/bitacora`)
}
