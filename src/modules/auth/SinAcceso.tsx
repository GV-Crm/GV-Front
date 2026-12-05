import { useState } from 'react'
import { RefreshCwIcon, ShieldAlertIcon, WifiOffIcon } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { supabase } from '@/lib/supabase'

type Props = {
  correo?: string
  mensaje: string | null
  /** true si el perfil no cargó por una falla de conexión (no porque le negaran el acceso). */
  porConexion?: boolean
  /** Vuelve a pedir el perfil sin recargar toda la página. */
  onRecargar?: () => void
}

function SinAcceso({ correo, mensaje, porConexion = false, onRecargar }: Props) {
  const [recargando, setRecargando] = useState(false)

  const recargar = () => {
    if (!onRecargar) return window.location.reload()
    setRecargando(true)
    onRecargar()
    // La petición no avisa cuándo termina si vuelve a fallar: el giro solo indica que se intentó.
    setTimeout(() => setRecargando(false), 1500)
  }

  return (
    <div className="flex min-h-svh items-center justify-center bg-muted/40 p-4">
      <div className="flex w-full max-w-sm flex-col items-center gap-4 rounded-xl border bg-background p-6 text-center shadow-sm">
        <span
          className={cn(
            'flex size-12 items-center justify-center rounded-full',
            porConexion
              ? 'bg-muted text-muted-foreground'
              : 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300',
          )}
        >
          {porConexion ? <WifiOffIcon className="size-6" /> : <ShieldAlertIcon className="size-6" />}
        </span>
        <div className="space-y-1">
          <h1 className="text-lg font-semibold">{porConexion ? 'No se pudieron cargar tus datos' : 'No puedes entrar todavía'}</h1>
          <p className="text-sm text-muted-foreground">
            {porConexion
              ? 'Tu sesión sigue activa. Revisa tu conexión y vuelve a intentarlo.'
              : (mensaje ?? 'No se pudo comprobar tu rol.')}
          </p>
          {porConexion && mensaje && <p className="text-xs text-muted-foreground">Detalle: {mensaje}</p>}
          {correo && <p className="text-xs text-muted-foreground">Sesión: {correo}</p>}
        </div>
        <div className="flex gap-2">
          <Button variant={porConexion ? 'default' : 'outline'} onClick={recargar} disabled={recargando}>
            <RefreshCwIcon className={cn(recargando && 'animate-spin')} />
            Recargar
          </Button>
          <Button variant={porConexion ? 'outline' : 'default'} onClick={() => supabase.auth.signOut()}>
            Cerrar sesión
          </Button>
        </div>
      </div>
    </div>
  )
}

export default SinAcceso
