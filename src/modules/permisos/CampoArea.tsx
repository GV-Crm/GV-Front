import { useState } from 'react'
import { UndoIcon } from 'lucide-react'
import { CLASES_SELECT } from './estilos'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

const NUEVO = '__nuevo__'

type Props = {
  id: string
  roles: string[]
  valor: string
  onCambio: (rol: string) => void
  /** Si se pasa, el campo no se puede cambiar y se muestra este motivo. */
  bloqueado?: string | null
}

/**
 * Campo "Área / rol": se elige una de las que ya existen o se escribe una nueva
 * (el backend la crea sin permisos).
 */
function CampoArea({ id, roles, valor, onCambio, bloqueado }: Props) {
  // true = se escribe el nombre de un área nueva en vez de elegirla.
  const [nueva, setNueva] = useState(false)
  // El área actual de la cuenta puede no estar entre las que este usuario puede asignar (p. ej. Admin).
  const opciones = valor && !nueva && !roles.includes(valor) ? [valor, ...roles] : roles

  return (
    <div className="flex flex-col gap-1.5 text-[0.8125rem] font-medium">
      <label htmlFor={id}>Área / rol</label>
      {nueva ? (
        <div className="flex gap-2">
          <Input
            id={id}
            required
            autoFocus
            minLength={2}
            maxLength={40}
            placeholder="Ej. Recursos Humanos"
            value={valor}
            onChange={(e) => onCambio(e.target.value)}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Elegir un área que ya existe"
            data-ayuda="Elegir un área que ya existe"
            onClick={() => {
              setNueva(false)
              onCambio('')
            }}
          >
            <UndoIcon />
          </Button>
        </div>
      ) : (
        <select
          id={id}
          required
          disabled={Boolean(bloqueado)}
          className={CLASES_SELECT}
          value={valor}
          onChange={(e) => {
            if (e.target.value === NUEVO) {
              setNueva(true)
              onCambio('')
            } else onCambio(e.target.value)
          }}
        >
          <option value="" disabled>
            Elige un área
          </option>
          {opciones.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
          <option value={NUEVO}>＋ Crear nueva área…</option>
        </select>
      )}
      <span className="text-xs font-normal text-muted-foreground">
        {bloqueado ??
          (nueva
            ? 'Se crea sin permisos: después marca lo que puede hacer en "Roles y permisos".'
            : 'El área decide qué puede ver y hacer en la plataforma.')}
      </span>
    </div>
  )
}

export default CampoArea
