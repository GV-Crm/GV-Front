import type { LucideIcon } from 'lucide-react'
import { cn } from 'cn'

type Opcion<T extends string> = { id: T; nombre: string; icono?: LucideIcon }

type Props<T extends string> = {
  opciones: readonly Opcion<T>[]
  valor: T
  onCambio: (valor: T) => void
  /** Texto para lectores de pantalla, p. ej. "Vista". */
  etiqueta: string
  /** Por ejemplo "w-full sm:w-fit" para que en el celular ocupe todo el ancho. */
  className?: string
  /** En el celular, las opciones no elegidas muestran solo su ícono (para que quepan muchas). */
  compactoEnMovil?: boolean
}

/** Botones tipo pestaña para elegir una opción, p. ej. "Calendario | Resumen". */
function Segmentos<T extends string>({ opciones, valor, onCambio, etiqueta, className, compactoEnMovil = false }: Props<T>) {
  return (
    <div role="tablist" aria-label={etiqueta} className={cn('flex w-fit gap-0.5 rounded-lg bg-primary/[0.06] p-0.5 ring-1 ring-inset ring-primary/15', className)}>
      {opciones.map((opcion) => {
        const elegida = valor === opcion.id
        return (
          <button
            key={opcion.id}
            type="button"
            role="tab"
            aria-selected={elegida}
            onClick={() => onCambio(opcion.id)}
            title={opcion.nombre}
            className={cn(
              'flex h-7 flex-1 items-center justify-center gap-1.5 rounded-md px-2.5 text-[0.8125rem] font-medium whitespace-nowrap transition-colors duration-150',
              // La opción elegida va rellena con el color de la marca para que se distinga de un vistazo.
              elegida
                ? 'bg-primary text-primary-foreground shadow-sm shadow-primary/25'
                : 'text-muted-foreground hover:bg-primary/[0.06] hover:text-primary',
            )}
          >
            {opcion.icono && <opcion.icono className="size-3.5" />}
            <span className={cn(compactoEnMovil && !elegida && opcion.icono && 'sr-only sm:not-sr-only')}>{opcion.nombre}</span>
          </button>
        )
      })}
    </div>
  )
}

export default Segmentos
