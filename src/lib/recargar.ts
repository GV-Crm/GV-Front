import { createContext, useContext } from 'react'

/**
 * Vuelve a montar la pantalla abierta, así repite todas sus peticiones sin recargar la app ni cerrar la sesión.
 * Lo da AppLayout; fuera de él (o si falta) se recarga la página completa.
 */
export const RecargarPantallaContext = createContext<(() => void) | null>(null)

export function useRecargarPantalla(): () => void {
  return useContext(RecargarPantallaContext) ?? (() => window.location.reload())
}
