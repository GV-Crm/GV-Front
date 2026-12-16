import { useSyncExternalStore } from 'react'

/*
 * Avisos cortos que aparecen abajo a la derecha y se van solos ("Sueldo guardado", "No se pudo borrar…").
 * Se llaman desde cualquier parte, sin hooks:
 *
 *   avisar.exito('Sueldo guardado')
 *   avisar.error('No se pudo guardar', 'Revisa tu conexión')
 *
 * Los dibuja <Avisos /> (src/components/Avisos.tsx), que está montado una sola vez en App.
 */

export type TipoAviso = 'exito' | 'error' | 'info'
export type Aviso = { id: number; tipo: TipoAviso; titulo: string; detalle?: string }

const DURACION_MS: Record<TipoAviso, number> = { exito: 3500, info: 4500, error: 7000 }
const MAXIMO = 4

let avisos: Aviso[] = []
let siguienteId = 1
const oyentes = new Set<() => void>()
const notificar = () => oyentes.forEach((oyente) => oyente())

export function quitarAviso(id: number) {
  avisos = avisos.filter((a) => a.id !== id)
  notificar()
}

function mostrar(tipo: TipoAviso, titulo: string, detalle?: string) {
  const id = siguienteId++
  avisos = [...avisos, { id, tipo, titulo, detalle }].slice(-MAXIMO)
  notificar()
  setTimeout(() => quitarAviso(id), DURACION_MS[tipo])
  return id
}

export const avisar = {
  exito: (titulo: string, detalle?: string) => mostrar('exito', titulo, detalle),
  error: (titulo: string, detalle?: string) => mostrar('error', titulo, detalle),
  info: (titulo: string, detalle?: string) => mostrar('info', titulo, detalle),
}

export function useAvisos(): Aviso[] {
  return useSyncExternalStore(
    (oyente) => {
      oyentes.add(oyente)
      return () => oyentes.delete(oyente)
    },
    () => avisos,
  )
}
