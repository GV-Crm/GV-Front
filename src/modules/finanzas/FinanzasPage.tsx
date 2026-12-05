import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import {
  CalendarDaysIcon,
  CalendarRangeIcon,
  CheckIcon,
  Loader2Icon,
  PencilIcon,
  SearchIcon,
  Trash2Icon,
  UserRoundXIcon,
  WalletIcon,
  XIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { getSueldos, guardarSueldo, quitarSueldo, type EmpleadoConSueldo, type Sueldo } from './api'
import { usePuede } from '@/auth/permisos'
import Avatar from '@/components/Avatar'
import EncabezadoPagina from '@/components/EncabezadoPagina'
import MetricasDesplegables from '@/components/MetricasDesplegables'
import { ENTRADA, retrasoEscalonado } from '@/lib/animaciones'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import ErrorDeCarga from '@/components/ErrorDeCarga'

/** Días promedio de un mes (365 / 12), como se usa en nómina: semanal = mensual ÷ 30.4 × 7. */
const DIAS_POR_MES = 30.4

const pesos = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN',
})
const dinero = (monto: number) => pesos.format(monto)
const redondear = (monto: number) => Math.round(monto * 100) / 100
const semanalDe = (mensual: number) => redondear((mensual / DIAS_POR_MES) * 7)
const mensualDe = (semanal: number) => redondear((semanal / 7) * DIAS_POR_MES)

const aNumero = (texto: string) => {
  const limpio = texto.replace(/[$,\s]/g, '')
  return limpio === '' ? null : Number(limpio)
}

function Tarjeta({
  icono: Icono,
  titulo,
  valor,
  detalle,
  destacada,
  posicion,
}: {
  icono: typeof WalletIcon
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

/**
 * Formulario para el sueldo de un trabajador. Al escribir uno de los dos montos, el otro se calcula solo
 * (mensual ÷ 30.4 × 7) mientras no se haya cambiado a mano.
 */
function EditorSueldo({
  empleado,
  onGuardado,
  onCancelar,
}: {
  empleado: EmpleadoConSueldo
  onGuardado: (sueldo: Sueldo | null) => void
  onCancelar: () => void
}) {
  const [mensual, setMensual] = useState(empleado.Sueldo ? String(empleado.Sueldo.SueldoMensual) : '')
  const [semanal, setSemanal] = useState(empleado.Sueldo ? String(empleado.Sueldo.SueldoSemanal) : '')
  // El monto que se calcula solo a partir del otro. Al escribirlo a mano, deja de calcularse.
  const [automatico, setAutomatico] = useState<'mensual' | 'semanal' | 'pendiente' | null>(empleado.Sueldo ? null : 'pendiente')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function cambiar(campo: 'mensual' | 'semanal', texto: string) {
    const otro = campo === 'mensual' ? 'semanal' : 'mensual'
    ;(campo === 'mensual' ? setMensual : setSemanal)(texto)
    if (automatico === campo) {
      setAutomatico(null)
      return
    }
    // Sin sueldo previo, el primero que se escribe manda y el otro se calcula.
    if (automatico === 'pendiente') setAutomatico(otro)
    else if (automatico !== otro) return
    const n = aNumero(texto)
    const valor = n !== null && Number.isFinite(n) ? String(campo === 'mensual' ? semanalDe(n) : mensualDe(n)) : ''
    ;(otro === 'mensual' ? setMensual : setSemanal)(valor)
  }

  function recalcular() {
    const n = aNumero(mensual)
    if (n !== null && Number.isFinite(n)) setSemanal(String(semanalDe(n)))
  }

  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const m = aNumero(mensual)
    const s = aNumero(semanal)
    if (m === null || s === null || !Number.isFinite(m) || !Number.isFinite(s) || m < 0 || s < 0) {
      setError('Escribe el sueldo mensual y el semanal (números de 0 en adelante)')
      return
    }
    setEnviando(true)
    setError(null)
    try {
      onGuardado(
        await guardarSueldo(empleado.Uuid, {
          SueldoMensual: m,
          SueldoSemanal: s,
        }),
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar')
      setEnviando(false)
    }
  }

  async function quitar() {
    if (!window.confirm(`¿Quitar el sueldo registrado de ${empleado.Nombre}?`)) return
    setEnviando(true)
    setError(null)
    try {
      await quitarSueldo(empleado.Uuid)
      onGuardado(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo quitar')
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={guardar} className={cn('space-y-3 rounded-lg border bg-muted/30 p-3', ENTRADA)}>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-xs font-medium">
          Pago semanal
          <Input
            inputMode="decimal"
            placeholder="0.00"
            value={semanal}
            onChange={(e) => cambiar('semanal', e.target.value)}
            className="bg-card tabular-nums"
            autoFocus
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Pago mensual
          <Input
            inputMode="decimal"
            placeholder="0.00"
            value={mensual}
            onChange={(e) => cambiar('mensual', e.target.value)}
            className="bg-card tabular-nums"
          />
        </label>
      </div>
      <p className="text-xs text-muted-foreground">
        Semanal = mensual ÷ {DIAS_POR_MES} días × 7. Al registrar un sueldo nuevo se calcula solo; puedes ajustarlo a mano.
        {automatico === null && aNumero(mensual) !== null && (
          <>
            {' '}
            <button type="button" className="font-medium text-primary underline-offset-2 hover:underline" onClick={recalcular}>
              Calcular el semanal desde el mensual
            </button>
          </>
        )}
      </p>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {empleado.Sueldo && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="mr-auto text-destructive"
            disabled={enviando}
            onClick={quitar}
          >
            <Trash2Icon data-icon="inline-start" />
            Quitar sueldo
          </Button>
        )}
        <Button type="button" variant="ghost" size="sm" disabled={enviando} onClick={onCancelar}>
          <XIcon data-icon="inline-start" />
          Cancelar
        </Button>
        <Button type="submit" size="sm" disabled={enviando}>
          {enviando ? <Loader2Icon data-icon="inline-start" className="animate-spin" /> : <CheckIcon data-icon="inline-start" />}
          Guardar
        </Button>
      </div>
    </form>
  )
}

function Monto({ monto, className }: { monto: number | undefined; className?: string }) {
  if (monto === undefined) return <span className="text-sm text-muted-foreground">Sin registrar</span>
  return <span className={cn('font-semibold tabular-nums', className)}>{dinero(monto)}</span>
}

function FilaEmpleado({
  empleado,
  posicion,
  editando,
  puedeEditar,
  onEditar,
  onCerrar,
  onGuardado,
}: {
  empleado: EmpleadoConSueldo
  posicion: number
  editando: boolean
  puedeEditar: boolean
  onEditar: () => void
  onCerrar: () => void
  onGuardado: (sueldo: Sueldo | null) => void
}) {
  const sueldo = empleado.Sueldo
  return (
    <li style={retrasoEscalonado(posicion)} className={cn(ENTRADA, !empleado.Activo && 'bg-muted/30')}>
      {/* En el celular los montos van debajo del nombre; en pantallas grandes, en columnas como tabla. */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-3 py-2 sm:grid-cols-[minmax(0,1fr)_9rem_9rem_2.5rem]">
        <div
          className="flex min-w-0 items-center gap-2.5"
          title={
            sueldo
              ? `Actualizado el ${format(new Date(sueldo.ActualizadoEn), "d 'de' MMM yyyy", { locale: es })}${sueldo.ActualizadoPor ? ` por ${sueldo.ActualizadoPor}` : ''}`
              : undefined
          }
        >
          <Avatar
            nombre={empleado.Nombre}
            foto={empleado.Foto}
            className={cn('size-6 text-[0.625rem]', !empleado.Activo && 'grayscale')}
          />
          <div className="min-w-0">
            <p className="flex items-center gap-2 truncate text-[0.8125rem] font-medium">
              <span className="truncate">{empleado.Nombre}</span>
              {!empleado.Activo && (
                <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[0.6875rem] font-medium text-muted-foreground">
                  De baja
                </span>
              )}
            </p>
            <p className="truncate text-xs text-muted-foreground">{empleado.Area?.trim() || 'Sin área'}</p>
          </div>
        </div>

        <div className="hidden text-right sm:block">
          <Monto monto={sueldo?.SueldoSemanal} />
        </div>
        <div className="hidden text-right sm:block">
          <Monto monto={sueldo?.SueldoMensual} />
        </div>

        <div className="flex justify-end">
          {puedeEditar && !editando && (
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-muted-foreground"
              aria-label={`Cambiar el sueldo de ${empleado.Nombre}`}
              title={sueldo ? 'Cambiar sueldo' : 'Registrar sueldo'}
              onClick={onEditar}
            >
              <PencilIcon />
            </Button>
          )}
        </div>

        {/* Celular: los dos montos en un renglón. */}
        <dl className="col-span-2 grid grid-cols-2 gap-2 rounded-lg bg-muted/40 px-3 py-2 sm:hidden">
          <div>
            <dt className="text-[0.6875rem] text-muted-foreground">Semanal</dt>
            <dd>
              <Monto monto={sueldo?.SueldoSemanal} />
            </dd>
          </div>
          <div>
            <dt className="text-[0.6875rem] text-muted-foreground">Mensual</dt>
            <dd>
              <Monto monto={sueldo?.SueldoMensual} />
            </dd>
          </div>
        </dl>
      </div>

      {editando && (
        <div className="px-3 pb-3 sm:pl-11">
          <EditorSueldo empleado={empleado} onGuardado={onGuardado} onCancelar={onCerrar} />
        </div>
      )}
    </li>
  )
}

/**
 * Finanzas: cuánto se le paga a cada trabajador, a la semana y al mes, y el total de la nómina.
 * Ver: "ver Finanzas". Registrar o cambiar sueldos: "editar Finanzas".
 */
function FinanzasPage() {
  const puedeEditar = usePuede('editar', 'Finanzas')
  const [empleados, setEmpleados] = useState<EmpleadoConSueldo[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busqueda, setBusqueda] = useState('')
  const [verBajas, setVerBajas] = useState(false)
  const [editando, setEditando] = useState<string | null>(null)

  useEffect(() => {
    getSueldos()
      .then(setEmpleados)
      .catch((err) => setError(err instanceof Error ? err.message : 'No se pudieron cargar los sueldos'))
  }, [])

  const activos = useMemo(() => (empleados ?? []).filter((e) => e.Activo), [empleados])
  const conSueldo = activos.filter((e) => e.Sueldo)
  const totalSemanal = conSueldo.reduce((s, e) => s + (e.Sueldo?.SueldoSemanal ?? 0), 0)
  const totalMensual = conSueldo.reduce((s, e) => s + (e.Sueldo?.SueldoMensual ?? 0), 0)
  const sinSueldo = activos.length - conSueldo.length
  const bajas = (empleados ?? []).length - activos.length

  const texto = busqueda.trim().toLowerCase()
  const visibles = (empleados ?? []).filter(
    (e) =>
      (verBajas || e.Activo) &&
      (!texto || e.Nombre.toLowerCase().includes(texto) || (e.Area ?? '').toLowerCase().includes(texto)),
  )

  function actualizar(uuid: string, sueldo: Sueldo | null) {
    setEmpleados((lista) => lista?.map((e) => (e.Uuid === uuid ? { ...e, Sueldo: sueldo } : e)) ?? null)
    setEditando(null)
  }

  return (
    <div className="flex flex-col gap-5">
      <EncabezadoPagina icono={WalletIcon} titulo="Finanzas" />

      {error ? (
        <ErrorDeCarga mensaje={error} que="los sueldos" />
      ) : !empleados ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-28 rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-80 rounded-xl" />
        </div>
      ) : (
        <>
          <MetricasDesplegables
            id="finanzas"
            titulo="Totales de la nómina"
            resumen={[
              { valor: dinero(totalSemanal), etiqueta: 'a la semana' },
              { valor: dinero(totalMensual), etiqueta: 'al mes' },
              { valor: sinSueldo, etiqueta: 'sin sueldo' },
            ]}
          >
            <section
              className="grid divide-y overflow-hidden rounded-lg border bg-card sm:grid-cols-3 sm:divide-x sm:divide-y-0"
              aria-label="Totales de la nómina"
            >
              <Tarjeta
                icono={CalendarRangeIcon}
                titulo="Nómina semanal"
                valor={dinero(totalSemanal)}
                detalle={`${conSueldo.length} ${conSueldo.length === 1 ? 'trabajador activo' : 'trabajadores activos'}`}
                destacada
                posicion={1}
              />
              <Tarjeta
                icono={CalendarDaysIcon}
                titulo="Nómina mensual"
                valor={dinero(totalMensual)}
                detalle="Suma del pago mensual de los activos"
                posicion={2}
              />
              <Tarjeta
                icono={UserRoundXIcon}
                titulo="Sin sueldo registrado"
                valor={String(sinSueldo)}
                detalle={sinSueldo ? 'Trabajadores activos que no se cuentan en los totales' : 'Todos los activos tienen sueldo'}
                posicion={3}
              />
            </section>
          </MetricasDesplegables>

          <section
            style={retrasoEscalonado(4)}
            className={cn('overflow-hidden rounded-lg border bg-card', ENTRADA)}
            aria-label="Sueldo de cada trabajador"
          >
            <div className="flex flex-wrap items-center gap-2 border-b px-3 py-2">
              <h2 className="mr-auto text-[0.8125rem] font-semibold">Sueldos por trabajador</h2>
              <div className="relative w-full sm:w-64">
                <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="search"
                  placeholder="Buscar por nombre o área"
                  aria-label="Buscar trabajador"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  className="h-8 pl-8 text-[0.8125rem]"
                />
              </div>
              {bajas > 0 && (
                <label className="flex items-center gap-2 text-[0.8125rem] text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={verBajas}
                    onChange={(e) => setVerBajas(e.target.checked)}
                    className="size-4 accent-primary"
                  />
                  Ver bajas ({bajas})
                </label>
              )}
            </div>

            {/* Encabezados de columna (solo en pantallas grandes). */}
            <div className="hidden grid-cols-[minmax(0,1fr)_9rem_9rem_2.5rem] gap-x-3 border-b bg-muted/40 px-3 py-2 text-xs text-muted-foreground sm:grid">
              <span>Trabajador</span>
              <span className="text-right">Semanal</span>
              <span className="text-right">Mensual</span>
              <span />
            </div>

            {visibles.length === 0 ? (
              <p className="p-8 text-center text-sm text-muted-foreground">
                {empleados.length === 0
                  ? 'Todavía no hay trabajadores dados de alta.'
                  : 'Ningún trabajador coincide con la búsqueda.'}
              </p>
            ) : (
              <ul className="divide-y">
                {visibles.map((e, i) => (
                  <FilaEmpleado
                    key={e.Uuid}
                    empleado={e}
                    posicion={Math.min(i + 5, 15)}
                    editando={editando === e.Uuid}
                    puedeEditar={puedeEditar}
                    onEditar={() => setEditando(e.Uuid)}
                    onCerrar={() => setEditando(null)}
                    onGuardado={(sueldo) => actualizar(e.Uuid, sueldo)}
                  />
                ))}
              </ul>
            )}

            {/* Totales al pie, como en una tabla. */}
            <div className="grid grid-cols-2 gap-x-3 border-t bg-muted/40 px-3 py-2.5 text-[0.8125rem] sm:grid-cols-[minmax(0,1fr)_9rem_9rem_2.5rem]">
              <span className="col-span-2 font-medium sm:col-span-1">Total de activos</span>
              <span className="tabular-nums sm:text-right">
                <span className="text-xs text-muted-foreground sm:hidden">Semanal </span>
                <span className="font-semibold">{dinero(totalSemanal)}</span>
              </span>
              <span className="tabular-nums sm:text-right">
                <span className="text-xs text-muted-foreground sm:hidden">Mensual </span>
                <span className="font-semibold">{dinero(totalMensual)}</span>
              </span>
            </div>
          </section>
        </>
      )}
    </div>
  )
}

export default FinanzasPage
