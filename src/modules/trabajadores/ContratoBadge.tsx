import { cn } from 'cn'
import { contratoDe, type TipoContrato } from './contratos'

/** Etiqueta del tipo de contrato ("Indefinido", "Por obra", "Temporal"). Nada si no está registrado. */
function ContratoBadge({ tipo, className }: { tipo: TipoContrato | null | undefined; className?: string }) {
  const c = contratoDe(tipo)
  if (!c) return null
  return (
    <span
      title={`Contrato ${c.nombre.toLowerCase()}`}
      className={cn(
        'inline-flex h-5 shrink-0 items-center gap-1 rounded-md px-1.5 text-xs font-medium ring-1 ring-inset',
        c.badge,
        className,
      )}
    >
      <c.icono className="size-3" />
      {c.corto}
    </span>
  )
}

export default ContratoBadge
