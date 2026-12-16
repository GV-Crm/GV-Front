import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { CameraIcon, CheckIcon, Loader2Icon, PencilIcon } from 'lucide-react'
import { editarTrabajador, quitarFotoTrabajador, subirFotoTrabajador, type Area } from './api'
import AsistenciaHoy from './AsistenciaHoy'
import SelectorArea from './SelectorArea'
import SelectorContrato from './SelectorContrato'
import type { TipoContrato } from './contratos'
import type { DiaCalendario, Empleado } from '@/modules/asistencias/types'
import Avatar from '@/components/Avatar'
import { Campo } from '@/components/Campo'
import { prepararFotoDePerfil } from '@/lib/imagen'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'

type Props = {
  empleado: Empleado
  /** Áreas del catálogo para elegir. */
  areas: Area[]
  /** Se llama si desde el panel se agrega un área nueva al catálogo. */
  onAreaCreada: (area: Area) => void
  /** Se llama con el trabajador actualizado (al cambiar la foto o al guardar los datos). */
  onCambio: (empleado: Empleado) => void
  /** Su asistencia de hoy, si se puede ver (permiso "ver Asistencia"). */
  hoy?: DiaCalendario
}

/**
 * Botón de lápiz que abre una ventana centrada para editar el perfil de un trabajador.
 * Solo se muestra a quien tiene el permiso "editar Empleado" (ver TrabajadoresPage).
 * - La foto se guarda en cuanto se elige (igual que en Mi perfil).
 * - Nombre, área y fecha de ingreso se guardan con el botón "Guardar cambios".
 */
function EditarTrabajador({ empleado, areas, onAreaCreada, onCambio, hoy }: Props) {
  const [abierto, setAbierto] = useState(false)
  const [nombre, setNombre] = useState(empleado.Nombre)
  const [area, setArea] = useState(empleado.Area?.trim() ?? '')
  const [ingreso, setIngreso] = useState(empleado.Ingreso ?? '')
  const [contrato, setContrato] = useState<TipoContrato | null>(empleado.TipoContrato ?? null)
  const [puesto, setPuesto] = useState(empleado.Puesto ?? '')
  const [guardando, setGuardando] = useState(false)
  const [subiendoFoto, setSubiendoFoto] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const entradaFoto = useRef<HTMLInputElement>(null)

  // Al abrir, el formulario parte de los datos actuales del trabajador.
  function cambiarAbierto(valor: boolean) {
    setAbierto(valor)
    if (valor) {
      setNombre(empleado.Nombre)
      setArea(empleado.Area?.trim() ?? '')
      setIngreso(empleado.Ingreso ?? '')
      setContrato(empleado.TipoContrato ?? null)
      setPuesto(empleado.Puesto ?? '')
      setError(null)
    }
  }

  async function alElegirFoto(e: ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0]
    e.target.value = ''
    if (!archivo) return
    setError(null)
    setSubiendoFoto(true)
    try {
      const { Foto } = await subirFotoTrabajador(empleado.Uuid, await prepararFotoDePerfil(archivo))
      onCambio({ ...empleado, Foto })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo subir la foto')
    } finally {
      setSubiendoFoto(false)
    }
  }

  async function quitarFoto() {
    setError(null)
    setSubiendoFoto(true)
    try {
      await quitarFotoTrabajador(empleado.Uuid)
      onCambio({ ...empleado, Foto: null })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo quitar la foto')
    } finally {
      setSubiendoFoto(false)
    }
  }

  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    setGuardando(true)
    try {
      const actualizado = await editarTrabajador(empleado.Uuid, {
        Nombre: nombre.trim(),
        Area: area.trim(),
        Ingreso: ingreso,
        TipoContrato: contrato,
        Puesto: puesto.trim() || null,
      })
      onCambio(actualizado)
      setAbierto(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron guardar los cambios')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={cambiarAbierto}>
      <DialogTrigger
        render={
          // Es la acción principal de la fila: lleva su nombre escrito (en el celular, solo el ícono).
          <Button
            variant="outline"
            size="sm"
            className="h-7 px-2 text-[0.8125rem] max-md:size-7 max-md:border-transparent max-md:bg-transparent max-md:px-0 max-md:shadow-none"
            aria-label={`Editar a ${empleado.Nombre}`}
          />
        }
      >
        <PencilIcon className="text-muted-foreground" />
        <span className="hidden md:inline">Editar</span>
      </DialogTrigger>

      <DialogContent className="sm:max-w-lg">
        <form onSubmit={guardar} className="flex min-h-0 flex-1 flex-col">
          <DialogHeader>
            <DialogTitle>Editar trabajador</DialogTitle>
            <DialogDescription>{empleado.Nombre}</DialogDescription>
          </DialogHeader>

          <DialogBody className="flex flex-col gap-5">
            {/* Foto: se guarda en cuanto se elige. A la derecha, cómo va hoy. */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => entradaFoto.current?.click()}
                disabled={subiendoFoto}
                aria-label="Cambiar foto"
                className="group relative shrink-0 rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <Avatar nombre={empleado.Nombre} foto={empleado.Foto} className="size-14 text-lg" />
                <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100">
                  <CameraIcon className="size-4" />
                </span>
                {subiendoFoto && (
                  <span className="absolute inset-0 flex items-center justify-center rounded-full bg-background/60">
                    <Loader2Icon className="size-4 animate-spin text-primary" />
                  </span>
                )}
              </button>
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={subiendoFoto}
                  onClick={() => entradaFoto.current?.click()}
                >
                  <CameraIcon data-icon="inline-start" />
                  {empleado.Foto ? 'Cambiar foto' : 'Subir foto'}
                </Button>
                {empleado.Foto && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-muted-foreground"
                    disabled={subiendoFoto}
                    onClick={quitarFoto}
                  >
                    Quitar
                  </Button>
                )}
              </div>
              {hoy && <AsistenciaHoy dia={hoy} className="hidden shrink-0 sm:flex" />}
              <input ref={entradaFoto} type="file" accept="image/*" className="sr-only" tabIndex={-1} onChange={alElegirFoto} />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Campo etiqueta="Nombre completo" className="sm:col-span-2">
                <Input required maxLength={120} value={nombre} onChange={(e) => setNombre(e.target.value)} />
              </Campo>
              <Campo etiqueta="Área" como="div">
                <SelectorArea areas={areas} valor={area} onCambio={setArea} onAreaCreada={onAreaCreada} disabled={guardando} />
              </Campo>
              <Campo etiqueta="Fecha de ingreso" ayuda="Desde aquí se cuentan sus faltas">
                <Input type="date" required value={ingreso} onChange={(e) => setIngreso(e.target.value)} />
              </Campo>
              <Campo etiqueta="Puesto (opcional)" className="sm:col-span-2">
                <Input
                  maxLength={80}
                  placeholder="Ej. Encargado, Gerente general"
                  value={puesto}
                  onChange={(e) => setPuesto(e.target.value)}
                />
              </Campo>
              <Campo etiqueta="Tipo de contrato" className="sm:col-span-2">
                <SelectorContrato valor={contrato} onCambio={setContrato} disabled={guardando} />
              </Campo>
            </div>

            {error && (
              <p role="alert" className="text-[0.8125rem] text-destructive">
                {error}
              </p>
            )}
          </DialogBody>

          <DialogFooter>
            <DialogClose render={<Button type="button" variant="ghost" />}>Cancelar</DialogClose>
            <Button type="submit" disabled={guardando}>
              {guardando ? (
                <Loader2Icon data-icon="inline-start" className="animate-spin" />
              ) : (
                <CheckIcon data-icon="inline-start" />
              )}
              Guardar cambios
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export default EditarTrabajador
