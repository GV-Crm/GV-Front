import { useState, type FormEvent } from 'react'
import { CircleCheckIcon, IdCardIcon, Loader2Icon, UserPlusIcon } from 'lucide-react'
import { crearTrabajador, type Area } from './api'
import CamposDatosPersonales from './CamposDatosPersonales'
import { aDatos, FORM_VACIO, tieneDatos, type FormDatosPersonales } from './datosPersonales'
import PinChecador from './PinChecador'
import SelectorArea from './SelectorArea'
import SelectorContrato from './SelectorContrato'
import type { TipoContrato } from './contratos'
import { usePuede } from '@/auth/permisos'
import type { Empleado } from '@/modules/asistencias/types'
import { claveFecha } from '@/modules/asistencias/formatHora'
import { Campo } from '@/components/Campo'
import Desplegable from '@/components/Desplegable'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'

type Props = {
  areas: Area[]
  onCreado: (empleado: Empleado) => void
  /** Se llama si desde el formulario se agrega un área nueva al catálogo. */
  onAreaCreada: (area: Area) => void
}

/**
 * Botón "Nuevo trabajador" que abre un panel lateral con el formulario de alta.
 * Con el permiso "gestionar DatosPersonales" se pueden capturar también sus datos personales.
 * Al terminar se muestra el ID que el sistema le asignó para registrarlo en el checador.
 */
function FormularioTrabajador({ areas, onCreado, onAreaCreada }: Props) {
  const puedeDatosPersonales = usePuede('gestionar', 'DatosPersonales')
  const [abierto, setAbierto] = useState(false)
  const [nombre, setNombre] = useState('')
  const [area, setArea] = useState('')
  const [ingreso, setIngreso] = useState(() => claveFecha(new Date()))
  const [contrato, setContrato] = useState<TipoContrato | null>(null)
  const [puesto, setPuesto] = useState('')
  const [datosPersonales, setDatosPersonales] = useState<FormDatosPersonales>(FORM_VACIO)
  const [creado, setCreado] = useState<Empleado | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function cambiarAbierto(valor: boolean) {
    setAbierto(valor)
    if (!valor) {
      setNombre('')
      setArea('')
      setIngreso(claveFecha(new Date()))
      setContrato(null)
      setPuesto('')
      setDatosPersonales(FORM_VACIO)
      setCreado(null)
      setError(null)
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setEnviando(true)
    setError(null)
    try {
      const nuevo = await crearTrabajador({
        Nombre: nombre.trim(),
        Area: area.trim(),
        Ingreso: ingreso,
        TipoContrato: contrato,
        Puesto: puesto.trim() || null,
        ...(puedeDatosPersonales && tieneDatos(datosPersonales) ? { DatosPersonales: aDatos(datosPersonales) } : {}),
      })
      onCreado(nuevo)
      setCreado(nuevo)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo dar de alta al trabajador')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Sheet open={abierto} onOpenChange={cambiarAbierto}>
      <SheetTrigger render={<Button size="sm" />}>
        <UserPlusIcon data-icon="inline-start" />
        Nuevo trabajador
      </SheetTrigger>

      <SheetContent className="w-full sm:max-w-md">
        {creado ? (
          <div className="flex h-full flex-col">
            <SheetHeader>
              <SheetTitle className="flex items-center gap-2">
                <CircleCheckIcon className="size-4 text-emerald-600 dark:text-emerald-400" />
                Trabajador dado de alta
              </SheetTitle>
              <SheetDescription>{creado.Nombre}</SheetDescription>
            </SheetHeader>
            <div className="flex flex-1 flex-col gap-3 px-5 py-4">
              <PinChecador pin={creado.PinChecador} />
              <p className="text-[0.8125rem] text-muted-foreground">
                Crea en el checador un usuario con este ID y registra su rostro o huella.
              </p>
            </div>
            <SheetFooter>
              <Button onClick={() => cambiarAbierto(false)}>Listo</Button>
            </SheetFooter>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex h-full flex-col">
            <SheetHeader>
              <SheetTitle>Nuevo trabajador</SheetTitle>
              <SheetDescription>Empieza a contar en asistencias desde su fecha de ingreso.</SheetDescription>
            </SheetHeader>

            <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
              <Campo etiqueta="Nombre completo">
                <Input required maxLength={120} autoFocus value={nombre} onChange={(e) => setNombre(e.target.value)} />
              </Campo>
              <div className="grid gap-4 sm:grid-cols-2">
                <Campo etiqueta="Área" como="div">
                  <SelectorArea areas={areas} valor={area} onCambio={setArea} onAreaCreada={onAreaCreada} disabled={enviando} />
                </Campo>
                <Campo etiqueta="Fecha de ingreso" ayuda="Desde aquí cuentan sus faltas">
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
                  <SelectorContrato valor={contrato} onCambio={setContrato} disabled={enviando} />
                </Campo>
              </div>

              {puedeDatosPersonales && (
                <Desplegable titulo="Datos personales" icono={IdCardIcon} resumen="Opcional">
                  <CamposDatosPersonales valor={datosPersonales} onCambio={setDatosPersonales} disabled={enviando} />
                </Desplegable>
              )}

              {error && (
                <p role="alert" className="text-[0.8125rem] text-destructive">
                  {error}
                </p>
              )}
            </div>

            <SheetFooter>
              <Button type="submit" disabled={enviando}>
                {enviando && <Loader2Icon data-icon="inline-start" className="animate-spin" />}
                {enviando ? 'Guardando…' : 'Dar de alta'}
              </Button>
            </SheetFooter>
          </form>
        )}
      </SheetContent>
    </Sheet>
  )
}

export default FormularioTrabajador
