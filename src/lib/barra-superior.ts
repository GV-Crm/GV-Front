import { createContext, useContext } from 'react'

/**
 * Lugar en la barra de arriba donde cada pantalla pone su título y sus botones (ver EncabezadoPagina).
 * Así el título no ocupa una franja aparte y el contenido empieza más arriba, como en Linear.
 */
export const BarraSuperiorContext = createContext<HTMLElement | null>(null)

export const useBarraSuperior = () => useContext(BarraSuperiorContext)
