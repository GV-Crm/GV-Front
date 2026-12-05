import { useState } from 'react'
import { RefreshCwIcon, WifiOffIcon } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { ENTRADA } from '@/lib/animaciones'
import { useRecargarPantalla } from '@/lib/recargar'

type Props = {
  /** El mensaje del error que se obtuvo. */
  mensaje: string
  /** Qué no cargó, p. ej. "la lista de trabajadores". */
  que?: string
  /** Repite solo esta carga. Si no se da, se vuelve a montar toda la pantalla. */
  onRecargar?: () => void
  className?: string
}

/** Aviso de "no se pudo cargar" con botón para recargar. La sesión sigue abierta. */
function ErrorDeCarga({ mensaje, que, onRecargar, className }: Props) {
  const recargarPantalla = useRecargarPantalla()
  const [recargando, setRecargando] = useState(false)

  const recargar = () => {
    setRecargando(true)
    ;(onRecargar ?? recargarPantalla)()
    setTimeout(() => setRecargando(false), 1500)
  }

  return (
    <div
      role="alert"
      className={cn('flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-12 text-center', ENTRADA, className)}
    >
      <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <WifiOffIcon className="size-5" />
      </span>
      <div className="space-y-1">
        <p className="font-medium">{que ? `No se pudo cargar ${que}` : 'No se pudieron cargar los datos'}</p>
        <p className="max-w-sm text-sm text-muted-foreground">{mensaje}</p>
      </div>
      <Button variant="outline" onClick={recargar} disabled={recargando}>
        <RefreshCwIcon className={cn(recargando && 'animate-spin')} />
        Recargar
      </Button>
    </div>
  )
}

export default ErrorDeCarga
