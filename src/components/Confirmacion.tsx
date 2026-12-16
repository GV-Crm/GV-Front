import { TriangleAlertIcon } from 'lucide-react'
import { usePregunta } from '@/lib/confirmar'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'

/**
 * Diálogo de las confirmaciones de src/lib/confirmar.ts. Va una sola vez en App.
 * Cerrar con Esc, con la X o tocando afuera cuenta como "Cancelar".
 */
function Confirmacion() {
  const datos = usePregunta()
  const peligro = datos?.peligro ?? true

  return (
    <Dialog open={datos?.abierta ?? false} onOpenChange={(abierto) => !abierto && datos?.responder(false)}>
      <DialogContent className="sm:max-w-md" showCloseButton={false}>
        <DialogHeader className="flex-row items-start gap-3">
          {peligro && (
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <TriangleAlertIcon className="size-4.5" />
            </span>
          )}
          <div className="min-w-0 flex-1 space-y-1.5">
            <DialogTitle className="leading-snug">{datos?.titulo}</DialogTitle>
            <DialogDescription>{datos?.detalle ?? 'Esta acción no se puede deshacer.'}</DialogDescription>
          </div>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" onClick={() => datos?.responder(false)}>
            Cancelar
          </Button>
          <Button
            variant={peligro ? 'destructive' : 'default'}
            autoFocus
            onClick={() => datos?.responder(true)}
            className={
              peligro
                ? 'bg-destructive text-white hover:bg-destructive/90 dark:bg-destructive dark:hover:bg-destructive/90'
                : undefined
            }
          >
            {datos?.accion ?? 'Quitar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default Confirmacion
