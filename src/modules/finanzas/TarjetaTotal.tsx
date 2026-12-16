import type { LucideIcon } from 'lucide-react'
import { cn } from 'cn'
import { ENTRADA, retrasoEscalonado } from '@/lib/animaciones'

/** Una cifra de los totales de arriba (Nómina general, Nómina externa, Proveedores, Clientes). */
function TarjetaTotal({
  icono: Icono,
  titulo,
  valor,
  detalle,
  destacada,
  posicion,
}: {
  icono: LucideIcon
  titulo: string
  valor: string
  detalle: string
  destacada?: boolean
  posicion: number
}) {
  return (
    <div style={retrasoEscalonado(posicion)} className={cn('px-4 py-3', ENTRADA)}>
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icono className="size-3.5" />
        {titulo}
      </p>
      <p className={cn('mt-1 text-2xl font-semibold tracking-tight tabular-nums', destacada && 'text-primary')}>{valor}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">{detalle}</p>
    </div>
  )
}

export default TarjetaTotal
