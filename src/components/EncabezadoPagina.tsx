import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { ChevronRightIcon, type LucideIcon } from 'lucide-react'
import { useBarraSuperior } from '@/lib/barra-superior'

type Props = {
  icono?: LucideIcon
  titulo: string
  /** Botones a la derecha de la barra de arriba. Úsalos compactos (size="sm"). */
  acciones?: ReactNode
  /** Pantalla de la que viene (ruta de navegación): "Asistencias › Carlos Mendez". Sirve para regresar. */
  padre?: { titulo: string; ruta: string }
}

/**
 * Título de la pantalla y sus acciones. Se dibuja dentro de la barra de arriba (junto al botón del menú),
 * así no ocupa una franja propia. Si la barra no existe (p. ej. en una prueba), se dibuja en su lugar.
 */
function EncabezadoPagina({ icono: Icono, titulo, acciones, padre }: Props) {
  const barra = useBarraSuperior()

  const contenido = (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      {Icono && <Icono className="hidden size-4 shrink-0 text-muted-foreground sm:block" />}
      {padre && (
        <>
          <Link
            to={padre.ruta}
            className="shrink-0 rounded-sm text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            {padre.titulo}
          </Link>
          <ChevronRightIcon className="size-3.5 shrink-0 text-muted-foreground/70" />
        </>
      )}
      <h1 className="min-w-0 truncate text-sm font-semibold">{titulo}</h1>
      {acciones && <div className="ml-auto flex shrink-0 items-center gap-1.5">{acciones}</div>}
    </div>
  )

  return barra ? createPortal(contenido, barra) : <header className="flex items-center gap-2">{contenido}</header>
}

export default EncabezadoPagina
