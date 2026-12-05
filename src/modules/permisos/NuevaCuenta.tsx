import { useState, type FormEvent } from 'react'
import { Loader2Icon, UserPlusIcon } from 'lucide-react'
import { crearCuenta, MIN_CONTRASENA, type Cuenta } from './api'
import CampoContrasena from './CampoContrasena'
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

/**
 * Botón "Nueva cuenta" que abre un panel lateral para dar acceso a alguien.
 * El área (rol) se elige de las que ya existen o se escribe una nueva: se crea con la cuenta, sin permisos.
 */
type Props = { roles: string[]; onCreada: (cuenta: Cuenta, usaContrasenaExistente: boolean) => void }

function NuevaCuenta({ roles, onCreada }: Props) {
  const [abierto, setAbierto] = useState(false)
  const [nombre, setNombre] = useState('')
  const [correo, setCorreo] = useState('')
  const [rol, setRol] = useState('')
  const [contrasena, setContrasena] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function cambiarAbierto(valor: boolean) {
    setAbierto(valor)
    if (!valor) {
      setNombre('')
      setCorreo('')
      setRol('')
      setContrasena('')
      setError(null)
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setEnviando(true)
    setError(null)
    try {
      const { usaContrasenaExistente, ...cuenta } = await crearCuenta({
        Nombre: nombre.trim(),
        Correo: correo.trim(),
        Rol: rol.trim(),
        Contrasena: contrasena,
      })
      onCreada(cuenta, usaContrasenaExistente)
      cambiarAbierto(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la cuenta')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Sheet open={abierto} onOpenChange={cambiarAbierto}>
      <SheetTrigger render={<Button size="sm" />}>
        <UserPlusIcon data-icon="inline-start" />
        Nueva cuenta
      </SheetTrigger>

      <SheetContent className="w-full sm:max-w-md">
        <form onSubmit={handleSubmit} className="flex h-full flex-col">
          <SheetHeader>
            <SheetTitle>Nueva cuenta</SheetTitle>
            <SheetDescription>
              Entra con su correo y la contraseña inicial.
            </SheetDescription>
          </SheetHeader>

          <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
            <label className="flex flex-col gap-1.5 text-[0.8125rem] font-medium">
              Nombre
              <Input required autoFocus value={nombre} onChange={(e) => setNombre(e.target.value)} />
            </label>

            <label className="flex flex-col gap-1.5 text-[0.8125rem] font-medium">
              Correo
              <Input type="email" required value={correo} onChange={(e) => setCorreo(e.target.value)} />
            </label>

            <CampoArea id="rol-cuenta" roles={roles} valor={rol} onCambio={setRol} />

            <div className="space-y-1.5">
              <CampoContrasena etiqueta="Contraseña inicial" valor={contrasena} onCambio={setContrasena} />
              <p className="text-xs text-muted-foreground">
                Mínimo {MIN_CONTRASENA} caracteres.
              </p>
            </div>

            {error && (
              <p role="alert" className="text-[0.8125rem] text-destructive">
                {error}
              </p>
            )}
          </div>

          <SheetFooter>
            <Button type="submit" disabled={enviando}>
              {enviando && <Loader2Icon data-icon="inline-start" className="animate-spin" />}
              {enviando ? 'Guardando…' : 'Dar acceso'}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}

export default NuevaCuenta
