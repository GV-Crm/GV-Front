import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { CalendarDaysIcon, CalendarRangeIcon, PencilIcon, SearchIcon, SunIcon, UserRoundXIcon } from 'lucide-react'
import { cn } from 'cn'
import { guardarSueldo, quitarSueldo, type EmpleadoConSueldo, type Sueldo } from './api'
import { usePuede } from '@/auth/permisos'
import Avatar from '@/components/Avatar'
import MetricasDesplegables from '@/components/MetricasDesplegables'
import { ENTRADA, retrasoEscalonado } from '@/lib/animaciones'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import ErrorDeCarga from '@/components/ErrorDeCarga'
import EditorPago from './EditorPago'
import NominaSemanal from './NominaSemanal'
import TarjetaTotal from './TarjetaTotal'
import { useSueldos } from './consultas'

const pesos = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN',
})
const dinero = (monto: number) => pesos.format(monto)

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
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-3 py-2 sm:grid-cols-[minmax(0,1fr)_8rem_9rem_9rem_2.5rem]">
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
                <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                  De baja
                </span>
              )}
            </p>
            <p className="truncate text-xs text-muted-foreground">{empleado.Area?.trim() || 'Sin área'}</p>
          </div>
        </div>

        <div className="hidden text-right sm:block">
          <Monto monto={sueldo ? sueldo.SueldoSemanal / 7 : undefined} className="font-medium text-muted-foreground" />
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
              data-ayuda={sueldo ? 'Cambiar sueldo' : 'Registrar sueldo'}
              onClick={onEditar}
            >
              <PencilIcon />
            </Button>
          )}
        </div>

        {/* Celular: los dos montos en un renglón. */}
        <dl className="col-span-2 grid grid-cols-3 gap-2 rounded-lg bg-muted/40 px-3 py-2 sm:hidden">
          <div>
            <dt className="text-xs text-muted-foreground">Por día</dt>
            <dd>
              <Monto monto={sueldo ? sueldo.SueldoSemanal / 7 : undefined} />
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Semanal</dt>
            <dd>
              <Monto monto={sueldo?.SueldoSemanal} />
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Mensual</dt>
            <dd>
              <Monto monto={sueldo?.SueldoMensual} />
            </dd>
          </div>
        </dl>
      </div>

      {editando && (
        <div className="px-3 pb-3 sm:pl-11">
          <EditorPago
            nombre={empleado.Nombre}
            actual={sueldo ? { semanal: sueldo.SueldoSemanal, mensual: sueldo.SueldoMensual } : null}
            onGuardar={async ({ semanal, mensual }) =>
              onGuardado(await guardarSueldo(empleado.Uuid, { SueldoMensual: mensual, SueldoSemanal: semanal }))
            }
            onQuitar={async () => {
              await quitarSueldo(empleado.Uuid)
              onGuardado(null)
            }}
            onCancelar={onCerrar}
          />
        </div>
      )}
    </li>
  )
}

/**
 * Finanzas: cuánto se le paga a cada trabajador, a la semana y al mes, y el total de la nómina.
 * Ver: "ver Finanzas". Registrar o cambiar sueldos: "editar Finanzas".
 */
/** Nómina general: el sueldo fijo de cada trabajador (interno), con los totales a la semana y al mes. */
function NominaGeneral() {
  const puedeEditar = usePuede('editar', 'Finanzas')
  const consultaSueldos = useSueldos()
  const empleados = consultaSueldos.datos ?? null
  const error = consultaSueldos.error && !empleados ? consultaSueldos.error.message : null
  const setEmpleados = consultaSueldos.setDatos
  const [busqueda, setBusqueda] = useState('')
  const [verBajas, setVerBajas] = useState(false)
  const [editando, setEditando] = useState<string | null>(null)
  /** Sube cada vez que cambia un sueldo, para que la nómina semanal se vuelva a calcular. */
  const [version, setVersion] = useState(0)
  const [verSemanas, setVerSemanas] = useState(false)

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
    setEmpleados((lista) => lista?.map((e) => (e.Uuid === uuid ? { ...e, Sueldo: sueldo } : e)))
    setEditando(null)
    setVersion((v) => v + 1)
  }

  return (
    <div className="flex flex-col gap-5">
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
              { valor: dinero(totalSemanal / 7), etiqueta: 'al día' },
              { valor: dinero(totalSemanal), etiqueta: 'a la semana' },
              { valor: dinero(totalMensual), etiqueta: 'al mes' },
              { valor: sinSueldo, etiqueta: 'sin sueldo' },
            ]}
          >
            <section
              className="grid grid-cols-2 divide-y overflow-hidden rounded-lg border bg-card lg:grid-cols-4 lg:divide-x lg:divide-y-0"
              aria-label="Totales de la nómina"
            >
              <TarjetaTotal
                icono={SunIcon}
                titulo="Nómina por día"
                valor={dinero(totalSemanal / 7)}
                detalle="Sueldo semanal ÷ 7 de los activos"
                posicion={0}
              />
              <TarjetaTotal
                icono={CalendarRangeIcon}
                titulo="Nómina semanal"
                valor={dinero(totalSemanal)}
                detalle={`${conSueldo.length} ${conSueldo.length === 1 ? 'trabajador activo' : 'trabajadores activos'}`}
                destacada
                posicion={1}
              />
              <TarjetaTotal
                icono={CalendarDaysIcon}
                titulo="Nómina mensual"
                valor={dinero(totalMensual)}
                detalle="Suma del pago mensual de los activos"
                posicion={2}
              />
              <TarjetaTotal
                icono={UserRoundXIcon}
                titulo="Sin sueldo registrado"
                valor={String(sinSueldo)}
                detalle={sinSueldo ? 'Trabajadores activos que no se cuentan en los totales' : 'Todos los activos tienen sueldo'}
                posicion={3}
              />
            </section>
          </MetricasDesplegables>

          {verSemanas ? (
            <NominaSemanal version={version} onCerrar={() => setVerSemanas(false)} />
          ) : (
            <section
              style={retrasoEscalonado(4)}
              className={cn('overflow-hidden rounded-lg border bg-card', ENTRADA)}
              aria-label="Sueldo de cada trabajador"
            >
              <div className="flex flex-wrap items-center gap-2 border-b px-3 py-2">
                <h2 className="mr-auto text-[0.8125rem] font-semibold">Sueldos por trabajador</h2>
                <Button size="sm" variant="outline" onClick={() => setVerSemanas(true)}>
                  <CalendarRangeIcon data-icon="inline-start" />
                  Ver por semana
                </Button>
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
              <div className="hidden grid-cols-[minmax(0,1fr)_8rem_9rem_9rem_2.5rem] gap-x-3 border-b bg-muted/40 px-3 py-2 text-xs text-muted-foreground sm:grid">
                <span>Trabajador</span>
                <span className="text-right">Por día</span>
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
              <div className="grid grid-cols-3 gap-x-3 border-t bg-muted/40 px-3 py-2.5 text-[0.8125rem] sm:grid-cols-[minmax(0,1fr)_8rem_9rem_9rem_2.5rem]">
                <span className="col-span-3 font-medium sm:col-span-1">Total de activos</span>
                <span className="tabular-nums sm:text-right">
                  <span className="text-xs text-muted-foreground sm:hidden">Día </span>
                  <span className="font-semibold">{dinero(totalSemanal / 7)}</span>
                </span>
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
          )}
        </>
      )}
    </div>
  )
}

export default NominaGeneral
