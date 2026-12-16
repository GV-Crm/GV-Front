import { CircleAlertIcon, CircleCheckIcon, InfoIcon, XIcon } from 'lucide-react'
import { cn } from 'cn'
import { quitarAviso, useAvisos, type TipoAviso } from '@/lib/avisos'

const ICONOS: Record<TipoAviso, { icono: typeof InfoIcon; clase: string }> = {
  exito: { icono: CircleCheckIcon, clase: 'text-emerald-600 dark:text-emerald-400' },
  error: { icono: CircleAlertIcon, clase: 'text-destructive' },
  info: { icono: InfoIcon, clase: 'text-primary' },
}

/**
 * Lugar donde aparecen los avisos de src/lib/avisos.ts. Va una sola vez en App.
 * Los lectores de pantalla los anuncian (role="status"; los errores con role="alert").
 */
function Avisos() {
  const avisos = useAvisos()
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-3 bottom-3 z-[100] flex flex-col items-end gap-2 sm:inset-x-auto sm:right-4 sm:bottom-4 sm:w-96"
    >
      {avisos.map((aviso) => {
        const { icono: Icono, clase } = ICONOS[aviso.tipo]
        return (
          <div
            key={aviso.id}
            role={aviso.tipo === 'error' ? 'alert' : 'status'}
            className="pointer-events-auto flex w-full items-start gap-3 rounded-lg border bg-popover px-3.5 py-3 text-popover-foreground shadow-lg motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-200"
          >
            <Icono className={cn('mt-0.5 size-4 shrink-0', clase)} />
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-medium">{aviso.titulo}</p>
              {aviso.detalle && <p className="text-muted-foreground">{aviso.detalle}</p>}
            </div>
            <button
              type="button"
              onClick={() => quitarAviso(aviso.id)}
              aria-label="Cerrar aviso"
              className="-m-1 rounded-md p-1 text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <XIcon className="size-3.5" />
            </button>
          </div>
        )
      })}
    </div>
  )
}

export default Avisos
