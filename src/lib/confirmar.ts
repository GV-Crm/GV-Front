import { useSyncExternalStore } from 'react'

/*
 * Confirmación con el diálogo del sistema, en lugar del confirm() del navegador. Se usa igual de fácil:
 *
 *   if (!(await confirmar('¿Quitar el movimiento de $500?'))) return
 *   if (!(await confirmar({ titulo: '¿Quitar a Juan?', detalle: 'No se puede deshacer.', accion: 'Quitar' }))) return
 *
 * Lo dibuja <Confirmacion /> (src/components/Confirmacion.tsx), montado una sola vez en App.
 */

export type OpcionesConfirmar = {
  titulo: string
  detalle?: string
  /** Texto del botón que confirma. Por defecto "Quitar". */
  accion?: string
  /** Botón rojo: para quitar o borrar. Por defecto sí. */
  peligro?: boolean
}

/** La pregunta actual. Se conserva al cerrar (abierta: false) para que el texto no desaparezca durante la animación. */
export type Pregunta = OpcionesConfirmar & { abierta: boolean; responder: (si: boolean) => void }

let pendiente: Pregunta | null = null
const oyentes = new Set<() => void>()
const notificar = () => oyentes.forEach((oyente) => oyente())

export function confirmar(opciones: string | OpcionesConfirmar): Promise<boolean> {
  const datos = typeof opciones === 'string' ? { titulo: opciones } : opciones
  // Si ya había una pregunta abierta, se toma como cancelada.
  if (pendiente?.abierta) pendiente.responder(false)
  return new Promise((resolver) => {
    const pregunta: Pregunta = {
      ...datos,
      abierta: true,
      responder: (si) => {
        if (pendiente !== pregunta || !pregunta.abierta) return
        pendiente = { ...pregunta, abierta: false }
        notificar()
        resolver(si)
      },
    }
    pendiente = pregunta
    notificar()
  })
}

export function usePregunta(): Pregunta | null {
  return useSyncExternalStore(
    (oyente) => {
      oyentes.add(oyente)
      return () => oyentes.delete(oyente)
    },
    () => pendiente,
  )
}
