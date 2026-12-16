import { ScanFaceIcon } from 'lucide-react'
import { cn } from 'cn'

/** Recuadro con el PIN del trabajador en el checador (6 dígitos): es el número que hay que usar al registrarlo en el equipo. */
function PinChecador({ pin, className }: { pin: number; className?: string }) {
  return (
    <div className={cn('flex items-center gap-3 rounded-lg border px-4 py-3', className)}>
      <ScanFaceIcon className="size-5 shrink-0 text-muted-foreground" />
      <p className="flex-1 text-[0.8125rem] text-muted-foreground">PIN del checador</p>
      <p className="text-2xl leading-none font-semibold tabular-nums">{pin}</p>
    </div>
  )
}

export default PinChecador
