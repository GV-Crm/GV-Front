import { useState, type FormEvent } from 'react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { CheckIcon, IdCardIcon, Loader2Icon } from 'lucide-react'
import { getDatosPersonales, guardarDatosPersonales, type DatosPersonalesGuardados } from './api'
import CamposDatosPersonales from './CamposDatosPersonales'
import BitacoraTrabajador from './BitacoraTrabajador'
import { usePuede } from '@/auth/permisos'
import { aDatos, aFormulario, FORM_VACIO, type FormDatosPersonales } from './datosPersonales'
import { cn } from 'cn'
import { EstatusBadge } from '@/modules/asistencias/componentes'
import type { Empleado } from '@/modules/asistencias/types'
import Avatar from '@/components/Avatar'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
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

/**
 * Botón que abre el apartado de información personal de un trabajador (CURP, RFC, NSS, contacto,
 * domicilio y contactos de emergencia). Solo se muestra con el permiso "gestionar DatosPersonales".
 * Se abre en una ventana centrada; los datos se piden al abrirla, para no traer datos sensibles en la lista.
 */
function DatosPersonalesTrabajador({ empleado }: { empleado: Empleado }) {
  const [abierto, setAbierto] = useState(false)
  const [form, setForm] = useState<FormDatosPersonales>(FORM_VACIO)
  const [guardado, setGuardado] = useState<DatosPersonalesGuardados | null>(null)
  const [cargando, setCargando] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const puedeVerBitacora = usePuede('ver', 'Bitacora')

  async function cambiarAbierto(valor: boolean) {
    setAbierto(valor)
    if (!valor) return
    setError(null)
    setGuardado(null)
    setForm(FORM_VACIO)
    setCargando(true)
    try {
      const datos = await getDatosPersonales(empleado.Uuid)
      setGuardado(datos)
      setForm(aFormulario(datos))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron cargar los datos personales')
    } finally {
      setCargando(false)
    }
  }

  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    setGuardando(true)
    try {
      await guardarDatosPersonales(empleado.Uuid, aDatos(form))
      setAbierto(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron guardar los datos personales')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={cambiarAbierto}>
      <DialogTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            className="text-muted-foreground"
            aria-label={`Información personal de ${empleado.Nombre}`}
            data-ayuda="Información personal"
          />
        }
      >
        <IdCardIcon />
      </DialogTrigger>

      <DialogContent className="sm:max-w-3xl">
        <form onSubmit={guardar} className="flex min-h-0 flex-1 flex-col">
          {/* Encabezado: a quién se le capturan los datos, con su PIN del checador a la vista. */}
          <DialogHeader className="flex-row items-center gap-3">
            <Avatar
              nombre={empleado.Nombre}
              foto={empleado.Foto}
              className={cn('size-10 text-sm', !empleado.Activo && 'grayscale')}
            />
            <div className="min-w-0 flex-1">
              <DialogTitle className="flex items-center gap-2">
                <span className="truncate">{empleado.Nombre}</span>
                {!empleado.Activo && <EstatusBadge activo={false} />}
              </DialogTitle>
              <DialogDescription className="truncate">
                Información personal · {empleado.Area?.trim() || 'Sin área'} · PIN {empleado.PinChecador} en el checador
              </DialogDescription>
            </div>
          </DialogHeader>

          <DialogBody className="flex flex-col gap-4">
            {cargando ? (
              <div className="grid gap-4 md:grid-cols-[10rem_1fr_1fr]">
                {Array.from({ length: 9 }, (_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : (
              <CamposDatosPersonales valor={form} onCambio={setForm} disabled={guardando} enColumnas />
            )}

            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </DialogBody>

          <DialogFooter className="sm:items-center">
            {guardado?.ActualizadoEn && (
              <p className="text-xs text-muted-foreground sm:mr-auto">
                Actualizado el {format(new Date(guardado.ActualizadoEn), 'd MMM yyyy, HH:mm', { locale: es })}
                {guardado.ActualizadoPor && ` · ${guardado.ActualizadoPor}`}
              </p>
            )}
            {puedeVerBitacora && <BitacoraTrabajador empleado={empleado} />}
            <DialogClose render={<Button type="button" variant="ghost" />}>Cancelar</DialogClose>
            <Button type="submit" disabled={guardando || cargando}>
              {guardando ? (
                <Loader2Icon data-icon="inline-start" className="animate-spin" />
              ) : (
                <CheckIcon data-icon="inline-start" />
              )}
              Guardar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export default DatosPersonalesTrabajador
