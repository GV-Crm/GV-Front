import { useState, type ReactNode } from 'react'
import { ChartColumnIcon, ChevronDownIcon, type LucideIcon } from 'lucide-react'
import { cn } from 'cn'

export type CifraResumen = {
  valor: ReactNode
  etiqueta: string
  /** Ícono del estado, dentro de la pastilla del número. */
  icono?: LucideIcon
  /** Clases de color de la pastilla (p. ej. ESTADOS.falta.badge). Si el valor es 0 se queda en gris. */
  tono?: string
}

/** Número en una pastilla con el color de su estado; en 0 queda gris para que el color solo aparezca cuando importa. */
export function Contador({ valor, icono: Icono, tono }: Pick<CifraResumen, 'valor' | 'icono' | 'tono'>) {
  const conColor = tono && valor !== 0 && valor !== '0'
  return (
    <span
      className={cn(
        'inline-flex h-5 min-w-5 shrink-0 items-center justify-center gap-1 rounded-md px-1.5 text-xs font-semibold tabular-nums',
        conColor ? tono : 'bg-muted text-muted-foreground',
      )}
    >
      {Icono && <Icono className="size-3" />}
      {valor}
    </span>
  )
}

type Props = {
  /** Identificador para recordar en este equipo si quedó abierto o cerrado, p. ej. "hoy". */
  id: string
  titulo?: string
  /** Cifras clave que se leen sin abrir el panel. */
  resumen: CifraResumen[]
  children: ReactNode
  className?: string
}

const clave = (id: string) => `gv:metricas:${id}`

/**
 * Las métricas viven detrás de un botón: cerrado ocupa una sola línea con las cifras clave
 * ("9 faltas · 0 retardos"); al abrirlo se despliega la franja completa. Se recuerda si se dejó abierto.
 */
function MetricasDesplegables({ id, titulo = 'Métricas', resumen, children, className }: Props) {
  const [abierto, setAbierto] = useState(() => localStorage.getItem(clave(id)) === '1')

  function alternar() {
    setAbierto((v) => {
      localStorage.setItem(clave(id), v ? '0' : '1')
      return !v
    })
  }

  return (
    <div className={cn('flex flex-col', className)}>
      <button
        type="button"
        aria-expanded={abierto}
        onClick={alternar}
        className={cn(
          'group flex h-9 w-full items-center gap-3 rounded-lg border bg-card px-3 text-left text-[0.8125rem] transition-colors outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50',
          abierto && 'rounded-b-none border-b-transparent',
        )}
      >
        <span className="flex shrink-0 items-center gap-1.5 font-medium">
          <ChartColumnIcon className="size-3.5 text-muted-foreground" />
          {titulo}
        </span>
        {/* Cerrado: las cifras clave en línea. Abierto: se ocultan porque ya se ven abajo. */}
        <span
          className={cn(
            'flex min-w-0 flex-1 items-center gap-3 overflow-hidden text-muted-foreground transition-opacity',
            abierto && 'opacity-0',
          )}
          aria-hidden={abierto}
        >
          {resumen.map((c, i) => (
            <span key={c.etiqueta} className={cn('flex shrink-0 items-center gap-1.5 whitespace-nowrap', i > 1 && 'hidden sm:flex', i > 3 && 'sm:hidden lg:flex')}>
              {c.tono ? (
                <Contador valor={c.valor} icono={c.icono} tono={c.tono} />
              ) : (
                <span className="font-semibold text-foreground tabular-nums">{c.valor}</span>
              )}
              {c.etiqueta}
            </span>
          ))}
        </span>
        <span className="ml-auto flex shrink-0 items-center gap-1 text-xs text-muted-foreground group-hover:text-foreground">
          <span className="hidden sm:inline">{abierto ? 'Ocultar' : 'Ver todo'}</span>
          <ChevronDownIcon className={cn('size-4 transition-transform duration-200', abierto && 'rotate-180')} />
        </span>
      </button>

      {/* Se despliega animando la altura (de 0fr a 1fr). */}
      <div
        className={cn(
          'grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none',
          abierto ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
        )}
      >
        <div className="min-h-0 overflow-hidden" inert={!abierto}>
          {/* La franja pega con el botón: se le quitan las esquinas de arriba. */}
          <div className="[&>*]:rounded-t-none">{children}</div>
        </div>
      </div>
    </div>
  )
}

export default MetricasDesplegables
