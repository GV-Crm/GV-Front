import { useCallback } from 'react'
import { useDatos } from '@/lib/consultas'
import { getCalendario, getEmpleados } from './api'
import type { Empleado } from './types'

/*
 * Datos de asistencias que usan varias pantallas (Asistencias y Trabajadores). Con la misma clave,
 * lo que pidió una ya está listo al abrir la otra.
 */

export const CLAVES = {
  empleados: ['empleados'] as const,
  calendarioHoy: ['calendario', 'hoy'] as const,
}

/** Lista de trabajadores. `cambiar` modifica la lista guardada (por ejemplo, al dar de alta o de baja). */
export function useEmpleados() {
  const consulta = useDatos(CLAVES.empleados, getEmpleados)
  const { setDatos } = consulta
  const cambiar = useCallback((cambio: (lista: Empleado[]) => Empleado[]) => setDatos((l) => cambio(l ?? [])), [setDatos])
  return { ...consulta, empleados: consulta.datos ?? [], cambiar }
}

/** Calendario de hoy de los trabajadores activos. Mientras alguien tenga un permiso de salida abierto se pide cada 15 s. */
export function useCalendarioHoy(opciones: { activo?: boolean; refrescarCada?: number | false } = {}) {
  return useDatos(CLAVES.calendarioHoy, () => getCalendario(), opciones)
}
