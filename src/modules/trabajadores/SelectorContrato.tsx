import { cn } from 'cn'
import { CONTRATOS, type TipoContrato } from './contratos'

/** Lista para elegir el tipo de contrato (o dejarlo sin registrar). */
function SelectorContrato({
  valor,
  onCambio,
  disabled,
}: {
  valor: TipoContrato | null
  onCambio: (valor: TipoContrato | null) => void
  disabled?: boolean
}) {
  return (
    <select
      value={valor ?? ''}
      disabled={disabled}
      onChange={(e) => onCambio((e.target.value || null) as TipoContrato | null)}
      className={cn(
        'h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50',
        !valor && 'text-muted-foreground',
      )}
    >
      <option value="">Sin registrar</option>
      {CONTRATOS.map((c) => (
        <option key={c.id} value={c.id}>
          {c.nombre}
        </option>
      ))}
    </select>
  )
}

export default SelectorContrato
