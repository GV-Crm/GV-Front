import type { ReactNode } from 'react'
import { cn } from 'cn'

type PropsCampo = {
  etiqueta: string
  /** Pista corta debajo del campo (formato, longitud). */
  ayuda?: string
  children: ReactNode
  className?: string
  /** "div" cuando el contenido ya trae su propia etiqueta accesible (p. ej. un select con opción extra). */
  como?: 'label' | 'div'
}

/** Etiqueta + control + pista: el bloque básico de todos los formularios. */
export function Campo({ etiqueta, ayuda, children, className, como = 'label' }: PropsCampo) {
  const Etiqueta = como
  return (
    <Etiqueta className={cn('flex min-w-0 flex-col gap-1.5 text-[0.8125rem] font-medium', className)}>
      {etiqueta}
      {children}
      {ayuda && <span className="text-xs font-normal text-muted-foreground">{ayuda}</span>}
    </Etiqueta>
  )
}

type PropsSeccion = {
  titulo: string
  descripcion?: string
  children: ReactNode
  /** En paneles angostos: título arriba y campos en una sola columna. */
  apilada?: boolean
}

/**
 * Sección de formulario al estilo de una página de ajustes: el título y una línea de contexto a la
 * izquierda, los campos a la derecha. Las secciones se separan con una línea, sin recuadros anidados.
 */
export function SeccionFormulario({ titulo, descripcion, children, apilada = false }: PropsSeccion) {
  return (
    <section
      className={cn(
        'grid gap-x-8 gap-y-3 border-t py-5 first:border-t-0 first:pt-0 last:pb-0',
        !apilada && 'md:grid-cols-[10rem_minmax(0,1fr)]',
      )}
    >
      <div>
        <h3 className="text-[0.8125rem] font-semibold">{titulo}</h3>
        {descripcion && <p className="mt-0.5 text-xs text-muted-foreground">{descripcion}</p>}
      </div>
      <div className={cn('grid content-start gap-4', !apilada && 'sm:grid-cols-2')}>{children}</div>
    </section>
  )
}
