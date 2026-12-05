import { useState, type FormEvent } from 'react'
import { Building2Icon, CheckIcon, Loader2Icon, PencilIcon, PlusIcon, Trash2Icon, UsersIcon, XIcon } from 'lucide-react'
import { cn } from 'cn'
import { crearArea, quitarArea, renombrarArea, type Area } from './api'
import { usePuede } from '@/auth/permisos'
import { ENTRADA } from '@/lib/animaciones'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'

type CambioArea = { id: number; Nombre: string; anterior: string }

function FilaArea({ area, onQuitada, onRenombrada }: { area: Area; onQuitada: (id: number) => void; onRenombrada: (cambio: CambioArea) => void }) {
  const puedeQuitar = usePuede('gestionar', 'Empleado')
  const [quitando, setQuitando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [editando, setEditando] = useState(false)
  const [nombre, setNombre] = useState(area.Nombre)
  const [guardando, setGuardando] = useState(false)

  function empezar() {
    setNombre(area.Nombre)
    setError(null)
    setEditando(true)
  }

  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (nombre.trim() === area.Nombre) return setEditando(false)
    setGuardando(true)
    setError(null)
    try {
      onRenombrada(await renombrarArea(area.id, nombre))
      setEditando(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cambiar el nombre')
    } finally {
      setGuardando(false)
    }
  }

  async function quitar() {
    setQuitando(true)
    setError(null)
    try {
      await quitarArea(area.id)
      onQuitada(area.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo quitar')
      setQuitando(false)
    }
  }

  return (
    <li className={cn('group px-3 py-2', ENTRADA)}>
      <div className="flex min-h-8 items-center gap-2">
        {editando ? (
          <form onSubmit={guardar} className="flex min-w-0 flex-1 items-center gap-1">
            <Input
              autoFocus
              aria-label={`Nuevo nombre de ${area.Nombre}`}
              maxLength={60}
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && setEditando(false)}
              className="h-8"
            />
            <Button type="submit" size="icon-sm" aria-label="Guardar nombre" title="Guardar" disabled={guardando || !nombre.trim()}>
              {guardando ? <Loader2Icon className="animate-spin" /> : <CheckIcon />}
            </Button>
            <Button type="button" variant="ghost" size="icon-sm" aria-label="Cancelar" title="Cancelar" disabled={guardando} onClick={() => setEditando(false)}>
              <XIcon />
            </Button>
          </form>
        ) : (
          <div className="min-w-0 flex-1">
            <p className="truncate text-[0.8125rem] font-medium">{area.Nombre}</p>
          </div>
        )}
        {!editando && (
          <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground tabular-nums" title="Trabajadores en esta área">
            <UsersIcon className="size-3" />
            {area.trabajadores}
          </span>
        )}
        {!editando && (
          <Button variant="ghost" size="icon-sm" className="text-muted-foreground sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100" aria-label={`Cambiar el nombre de ${area.Nombre}`} title="Cambiar nombre" onClick={empezar}>
            <PencilIcon />
          </Button>
        )}
        {/* Solo se puede quitar un área vacía; el backend lo vuelve a revisar (incluye trabajadores de baja). */}
        {!editando && puedeQuitar && area.trabajadores === 0 && (
          <Button variant="ghost" size="icon-sm" className="text-muted-foreground hover:text-destructive sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100" aria-label={`Quitar ${area.Nombre}`} title="Quitar área" disabled={quitando} onClick={quitar}>
            {quitando ? <Loader2Icon className="animate-spin" /> : <Trash2Icon />}
          </Button>
        )}
      </div>
      {error && <p className="mt-1 text-xs text-destructive">{error}</p>}
    </li>
  )
}

type Props = {
  areas: Area[]
  onAgregada: (area: Area) => void
  onQuitada: (id: number) => void
  /** El área cambió de nombre: sus trabajadores (activos y de baja) ya tienen el nombre nuevo. */
  onRenombrada: (cambio: CambioArea) => void
}

/** Botón "Áreas" que abre un panel para ver las áreas de la empresa, agregar nuevas, cambiarles el nombre y quitar las que no se usan. */
function GestionAreas({ areas, onAgregada, onQuitada, onRenombrada }: Props) {
  const [nombre, setNombre] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function agregar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setGuardando(true)
    setError(null)
    try {
      onAgregada(await crearArea(nombre))
      setNombre('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo agregar el área')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Sheet>
      <SheetTrigger render={<Button size="sm" variant="ghost" className="text-muted-foreground" />}>
        <Building2Icon data-icon="inline-start" />
        Áreas
      </SheetTrigger>
      <SheetContent className="w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Áreas de la empresa</SheetTitle>
          <SheetDescription>Al renombrar una, sus trabajadores pasan al nombre nuevo.</SheetDescription>
        </SheetHeader>

        <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
          <form onSubmit={agregar} className="space-y-1.5">
            <label className="sr-only" htmlFor="nueva-area">
              Agregar área
            </label>
            <div className="flex gap-2">
              <Input
                id="nueva-area"
                maxLength={60}
                placeholder="Nueva área (ej. Ventas)"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
              />
              <Button type="submit" disabled={guardando || !nombre.trim()}>
                {guardando ? <Loader2Icon data-icon="inline-start" className="animate-spin" /> : <PlusIcon data-icon="inline-start" />}
                Agregar
              </Button>
            </div>
            {error && <p className="text-[0.8125rem] text-destructive">{error}</p>}
          </form>

          {areas.length === 0 ? (
            <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
              Todavía no hay áreas. Agrega la primera.
            </p>
          ) : (
            <ul className="divide-y rounded-lg border bg-card">
              {areas.map((a) => (
                <FilaArea key={a.id} area={a} onQuitada={onQuitada} onRenombrada={onRenombrada} />
              ))}
            </ul>
          )}
          <p className="text-xs text-muted-foreground">Solo se pueden quitar las áreas sin trabajadores.</p>
        </div>
      </SheetContent>
    </Sheet>
  )
}

export default GestionAreas
