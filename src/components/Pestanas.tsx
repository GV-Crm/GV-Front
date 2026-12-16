import { Fragment, useEffect, useRef } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from 'cn'

type Pestana<T extends string> = { id: T; nombre: string; icono: LucideIcon }

type Props<T extends string> = {
  /** Pestañas agrupadas: entre un grupo y otro se dibuja una separación. */
  grupos: readonly (readonly Pestana<T>[])[]
  valor: T
  onCambio: (valor: T) => void
  /** Texto para lectores de pantalla, p. ej. "Apartados de finanzas". */
  etiqueta: string
  className?: string
}

/**
 * Pestañas para moverse entre las secciones de un módulo (p. ej. Finanzas). La elegida lleva el color de la marca
 * y una línea abajo, como el menú lateral. En el celular se desliza de lado (las orillas se desvanecen para que se note
 * que hay más) y la elegida queda centrada.
 * Para elegir entre 2 o 3 vistas de una misma cosa usa Segmentos.
 */
function Pestanas<T extends string>({ grupos, valor, onCambio, etiqueta, className }: Props<T>) {
  const elegida = useRef<HTMLButtonElement>(null)

  const primeraVez = useRef(true)

  useEffect(() => {
    // Al abrir, la elegida aparece ya centrada (sin animación); después se desliza.
    elegida.current?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: primeraVez.current ? 'instant' : 'smooth' })
    primeraVez.current = false
  }, [valor])

  return (
    <nav aria-label={etiqueta} className={cn('relative -mx-4 border-b sm:mx-0', className)}>
      <div
        role="tablist"
        aria-label={etiqueta}
        className="flex items-stretch gap-0.5 overflow-x-auto px-4 [mask-image:linear-gradient(to_right,transparent,black_1rem,black_calc(100%-1.5rem),transparent)] [scrollbar-width:none] sm:px-0 sm:[mask-image:none] [&::-webkit-scrollbar]:hidden"
      >
        {grupos.map((grupo, i) => (
          <Fragment key={grupo[0]?.id ?? i}>
            {i > 0 && <span aria-hidden className="mx-1.5 my-2.5 w-px shrink-0 bg-border" />}
            {grupo.map((p) => {
              const activa = p.id === valor
              return (
                <button
                  key={p.id}
                  ref={activa ? elegida : undefined}
                  type="button"
                  role="tab"
                  aria-selected={activa}
                  onClick={() => onCambio(p.id)}
                  className={cn(
                    'group relative flex h-10 shrink-0 items-center gap-1.5 px-2.5 text-[0.8125rem] font-medium whitespace-nowrap transition-colors duration-150',
                    'focus-visible:outline-none',
                    activa ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <span
                    className={cn(
                      'flex items-center gap-1.5 rounded-md px-2 py-1 transition-colors duration-150 group-focus-visible:ring-3 group-focus-visible:ring-ring/50',
                      activa ? 'bg-primary/[0.08]' : 'group-hover:bg-primary/[0.06]',
                    )}
                  >
                    <p.icono className="size-4" />
                    {p.nombre}
                  </span>
                  <span
                    aria-hidden
                    className={cn(
                      'absolute inset-x-2.5 -bottom-px h-0.5 rounded-full bg-primary transition-opacity duration-150',
                      activa ? 'opacity-100' : 'opacity-0',
                    )}
                  />
                </button>
              )
            })}
          </Fragment>
        ))}
      </div>
    </nav>
  )
}

export default Pestanas
