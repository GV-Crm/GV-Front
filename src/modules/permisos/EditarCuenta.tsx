import { useState, type FormEvent } from 'react'
import { Loader2Icon, LockIcon, PencilIcon } from 'lucide-react'
import { editarCuenta, type Cuenta } from './api'
import CampoArea from './CampoArea'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'

type Props = { cuenta: Cuenta; roles: string[]; onGuardada: (cuenta: Cuenta) => void }

/** Botón "Editar" que abre un panel para cambiar el nombre y el área (rol) de una cuenta. */
function EditarCuenta({ cuenta, roles, onGuardada }: Props) {
  const [abierto, setAbierto] = useState(false)
  const [nombre, setNombre] = useState(cuenta.Nombre ?? '')
  const [rol, setRol] = useState(cuenta.Rol)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Un backend anterior no manda nombreBloqueado: ahí el nombre no se puede cambiar.
  const nombreBloqueado = cuenta.nombreBloqueado === undefined ? 'Actualiza el servidor para cambiar nombres' : cuenta.nombreBloqueado

  function cambiarAbierto(valor: boolean) {
    setAbierto(valor)
    if (valor) {
      setNombre(cuenta.Nombre ?? '')
      setRol(cuenta.Rol)
      setError(null)
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const cambios: { Nombre?: string; Rol?: string } = {}
    if (!nombreBloqueado && nombre.trim() !== (cuenta.Nombre ?? '').trim()) cambios.Nombre = nombre.trim()
    if (!cuenta.bloqueado && rol.trim() !== cuenta.Rol) cambios.Rol = rol.trim()
    if (Object.keys(cambios).length === 0) return cambiarAbierto(false)

    setEnviando(true)
    setError(null)
    try {
      onGuardada(await editarCuenta(cuenta.id, cambios))
      setAbierto(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron guardar los cambios')
    } finally {
      setEnviando(false)
    }
  }

  const etiqueta = cuenta.Nombre ?? cuenta.Correo

  return (
    <Sheet open={abierto} onOpenChange={cambiarAbierto}>
      <SheetTrigger render={<Button variant="outline" size="sm" title={`Editar el nombre y el área de ${etiqueta}`} />}>
        <PencilIcon data-icon="inline-start" />
        Editar
      </SheetTrigger>

      <SheetContent className="w-full sm:max-w-md">
        <form onSubmit={handleSubmit} className="flex h-full flex-col">
          <SheetHeader>
            <SheetTitle>Editar cuenta</SheetTitle>
            <SheetDescription>
              {cuenta.Correo}
            </SheetDescription>
          </SheetHeader>

          <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
            <div className="flex flex-col gap-1.5 text-[0.8125rem] font-medium">
              <label htmlFor={`nombre-cuenta-${cuenta.id}`}>Nombre</label>
              <Input
                id={`nombre-cuenta-${cuenta.id}`}
                required
                autoFocus
                maxLength={80}
                disabled={Boolean(nombreBloqueado)}
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
              />
              {nombreBloqueado && (
                <span className="flex items-center gap-1 text-xs font-normal text-muted-foreground">
                  <LockIcon className="size-3" />
                  {nombreBloqueado}
                </span>
              )}
            </div>

            <CampoArea
              id={`rol-cuenta-${cuenta.id}`}
              roles={roles}
              valor={rol}
              onCambio={setRol}
              bloqueado={cuenta.bloqueado}
            />

            {error && (
              <p role="alert" className="text-[0.8125rem] text-destructive">
                {error}
              </p>
            )}
          </div>

          <SheetFooter>
            <Button type="submit" disabled={enviando}>
              {enviando && <Loader2Icon data-icon="inline-start" className="animate-spin" />}
              {enviando ? 'Guardando…' : 'Guardar cambios'}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}

export default EditarCuenta
