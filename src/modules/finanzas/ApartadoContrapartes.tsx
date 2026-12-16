import { useMemo, useState, type FormEvent } from 'react'
import { subYears } from 'date-fns'
import {
  CalendarClockIcon,
  CalendarDaysIcon,
  CalendarRangeIcon,
  CheckIcon,
  ChevronDownIcon,
  CircleCheckIcon,
  CircleDashedIcon,
  Loader2Icon,
  MailIcon,
  PencilIcon,
  PhoneIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
  Undo2Icon,
  UserPlusIcon,
  UserRoundXIcon,
  UsersIcon,
  SunIcon,
} from 'lucide-react'
import { cn } from 'cn'
import {
  cambiarEstadoMovimiento,
  guardarPagoFijo,
  quitarPagoFijo,
  crearContraparte,
  editarContraparte,
  getContrapartes,
  getMovimientos,
  quitarContraparte,
  quitarMovimiento,
  registrarMovimiento,
  type Categoria,
  type Contraparte,
  type DatosContraparte,
  type Estado,
  type Movimiento,
  type TipoContraparte,
} from './api'
import { CATEGORIAS, clave, dinero, fechaCorta, hoyClave } from './formato'
import { usePuede } from '@/auth/permisos'
import Avatar from '@/components/Avatar'
import { Campo } from '@/components/Campo'
import ErrorDeCarga from '@/components/ErrorDeCarga'
import MetricasDesplegables from '@/components/MetricasDesplegables'
import Segmentos from '@/components/Segmentos'
import { ENTRADA, retrasoEscalonado } from '@/lib/animaciones'
import TarjetaTotal from './TarjetaTotal'
import ContrapartesSemanal from './ContrapartesSemanal'
import EditorPago from './EditorPago'
import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { confirmar } from '@/lib/confirmar'
import { avisar } from '@/lib/avisos'
import { conNulos, useDatos } from '@/lib/consultas'

/** Textos de cada apartado: "proveedor / pago / por pagar" o "cliente / cobro / por cobrar". */
export type Textos = {
  singular: string
  plural: string
  /** "Registrar pago" o "Registrar cobro". */
  registrar: string
  pagado: string
  pendiente: string
  /** Botón para los pendientes: "Marcar como pagado" o "Marcar como cobrado". */
  marcar: string
  vacio: string
  /** Encabezado de la columna de nombres: "Proveedor", "Cliente", "Persona". */
  columna: string
}

type Props = {
  tipo: TipoContraparte
  categoria: Categoria
  textos: Textos
  /**
   * nomina: como Nómina general, con el pago fijo semanal y mensual de cada uno (Nómina externa y Proveedores).
   * saldo: lo pagado y lo pendiente de cada uno (Clientes).
   */
  modo?: 'nomina' | 'saldo'
  /** Modo nómina: título de la vista por semana ("Nómina externa") y del archivo de sus reportes. */
  semanas?: { titulo: string; archivo: string }
}

const ESTADOS: { id: Estado; nombre: string; icono: typeof CheckIcon }[] = [
  { id: 'pagado', nombre: 'Pagado', icono: CheckIcon },
  { id: 'pendiente', nombre: 'Pendiente', icono: CircleDashedIcon },
]

/** Alta o edición de un proveedor, cliente o externo. */
function DialogoContraparte({
  abierto,
  onCerrar,
  tipo,
  textos,
  actual,
  onGuardado,
}: {
  abierto: boolean
  onCerrar: () => void
  tipo: TipoContraparte
  textos: Textos
  actual: Contraparte | null
  onGuardado: (c: Contraparte) => void
}) {
  const [datos, setDatos] = useState<DatosContraparte>(() => ({
    nombre: actual?.Nombre ?? '',
    oficio: actual?.Oficio ?? '',
    telefono: actual?.Telefono ?? '',
    correo: actual?.Correo ?? '',
    rfc: actual?.RFC ?? '',
    nota: actual?.Nota ?? '',
  }))
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const campo = (k: keyof DatosContraparte) => ({
    value: datos[k] ?? '',
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setDatos((d) => ({ ...d, [k]: e.target.value })),
  })

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true)
    setError(null)
    try {
      onGuardado(actual ? await editarContraparte(actual.id, datos) : await crearContraparte(tipo, datos))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={(v) => !v && onCerrar()}>
      <DialogContent>
        <form onSubmit={guardar} className="flex min-h-0 flex-1 flex-col">
          <DialogHeader>
            <DialogTitle>{actual ? `Editar ${textos.singular}` : `Nuevo ${textos.singular}`}</DialogTitle>
          </DialogHeader>
          <DialogBody className="grid gap-3 sm:grid-cols-2">
            <Campo etiqueta="Nombre" className="sm:col-span-2">
              <Input required maxLength={120} autoFocus {...campo('nombre')} />
            </Campo>
            {tipo === 'externo' && (
              <Campo etiqueta="Profesión u oficio" className="sm:col-span-2">
                <Input maxLength={80} placeholder="Ej. electricista, contador, diseñador" {...campo('oficio')} />
              </Campo>
            )}
            <Campo etiqueta="Teléfono">
              <Input type="tel" maxLength={30} {...campo('telefono')} />
            </Campo>
            <Campo etiqueta="Correo">
              <Input type="email" maxLength={120} {...campo('correo')} />
            </Campo>
            <Campo etiqueta="RFC">
              <Input maxLength={13} className="uppercase" {...campo('rfc')} />
            </Campo>
            <Campo etiqueta="Nota" className="sm:col-span-2">
              <Input maxLength={300} {...campo('nota')} />
            </Campo>
            {error && (
              <p role="alert" className="text-sm text-destructive sm:col-span-2">
                {error}
              </p>
            )}
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onCerrar}>
              Cancelar
            </Button>
            <Button type="submit" disabled={enviando}>
              {enviando ? (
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

/** Registrar un pago (o cobro): a quién, fecha, monto, concepto y si ya se pagó. */
function DialogoMovimiento({
  abierto,
  onCerrar,
  categoria,
  textos,
  contrapartes,
  elegida,
  onRegistrado,
}: {
  abierto: boolean
  onCerrar: () => void
  categoria: Categoria
  textos: Textos
  contrapartes: Contraparte[]
  elegida: number | null
  onRegistrado: (m: Movimiento) => void
}) {
  const [contraparte, setContraparte] = useState(elegida ? String(elegida) : '')
  const [fecha, setFecha] = useState(hoyClave())
  const [monto, setMonto] = useState('')
  const [concepto, setConcepto] = useState('')
  const [estado, setEstado] = useState<Estado>('pagado')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true)
    setError(null)
    try {
      const m = await registrarMovimiento({
        categoria,
        fecha,
        monto: Number(monto.replace(/[$,\s]/g, '')),
        concepto: concepto.trim() || undefined,
        contraparte: Number(contraparte),
        estado,
      })
      onRegistrado(m)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar')
    } finally {
      setEnviando(false)
    }
  }

  const activas = contrapartes.filter((c) => c.Activo)

  return (
    <Dialog open={abierto} onOpenChange={(v) => !v && onCerrar()}>
      <DialogContent>
        <form onSubmit={guardar} className="flex min-h-0 flex-1 flex-col">
          <DialogHeader>
            <DialogTitle>{textos.registrar}</DialogTitle>
          </DialogHeader>
          <DialogBody className="grid gap-3 sm:grid-cols-2">
            <Campo etiqueta={textos.singular.charAt(0).toUpperCase() + textos.singular.slice(1)} className="sm:col-span-2">
              <select
                required
                value={contraparte}
                onChange={(e) => setContraparte(e.target.value)}
                className="h-8 w-full rounded-md border bg-transparent px-2 text-[0.8125rem] outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <option value="" disabled>
                  Elige…
                </option>
                {activas.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.Nombre}
                    {c.Oficio ? ` · ${c.Oficio}` : ''}
                  </option>
                ))}
              </select>
            </Campo>
            <Campo etiqueta="Fecha">
              <Input type="date" required value={fecha} onChange={(e) => setFecha(e.target.value)} />
            </Campo>
            <Campo etiqueta="Monto">
              <Input required inputMode="decimal" placeholder="$0.00" value={monto} onChange={(e) => setMonto(e.target.value)} />
            </Campo>
            <Campo etiqueta="Concepto" className="sm:col-span-2">
              <Input
                maxLength={200}
                placeholder="Ej. factura 1203, material eléctrico"
                value={concepto}
                onChange={(e) => setConcepto(e.target.value)}
              />
            </Campo>
            <Campo etiqueta="Estado" className="sm:col-span-2">
              <Segmentos
                etiqueta="Estado"
                opciones={ESTADOS.map((o) => ({ ...o, nombre: o.id === 'pagado' ? textos.pagado : textos.pendiente }))}
                valor={estado}
                onCambio={setEstado}
                className="w-full"
              />
            </Campo>
            {error && (
              <p role="alert" className="text-sm text-destructive sm:col-span-2">
                {error}
              </p>
            )}
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onCerrar}>
              Cancelar
            </Button>
            <Button type="submit" disabled={enviando || activas.length === 0}>
              {enviando ? (
                <Loader2Icon data-icon="inline-start" className="animate-spin" />
              ) : (
                <PlusIcon data-icon="inline-start" />
              )}
              Registrar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Columnas de la lista (como en Nómina general): nombre, último movimiento, pagado, por pagar y acciones. */
const COLUMNAS = 'sm:grid-cols-[minmax(0,1fr)_7rem_8.5rem_8.5rem_5.5rem]'
/** Columnas en modo nómina (igual que Nómina general): nombre, semanal, mensual y acciones. */
const COLUMNAS_NOMINA = 'sm:grid-cols-[minmax(0,1fr)_8rem_9rem_9rem_2.5rem]'

/** Un pago o cobro dentro del detalle de una fila: fecha, concepto, estado, monto y acciones. */
function FilaMovimiento({
  m,
  textos,
  puedeRegistrar,
  cambiando,
  onCambiarEstado,
  onQuitar,
}: {
  m: Movimiento
  textos: Textos
  puedeRegistrar: boolean
  cambiando: boolean
  onCambiarEstado: () => void
  onQuitar: () => void
}) {
  return (
    // Celular: concepto y monto arriba; estado y acciones abajo. Pantalla grande: todo en una fila.
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2 sm:min-h-10 sm:flex-nowrap sm:py-1">
      <span className="hidden w-20 shrink-0 text-xs text-muted-foreground tabular-nums sm:block">{fechaCorta(m.Fecha)}</span>
      <span className="min-w-0 flex-1 basis-[calc(100%-7.5rem)] sm:basis-auto">
        <span className="block truncate text-[0.8125rem]">
          {m.Concepto || <span className="text-muted-foreground">Sin concepto</span>}
        </span>
        <span className="block truncate text-xs text-muted-foreground sm:hidden">{fechaCorta(m.Fecha)}</span>
      </span>
      <span
        className={cn(
          'order-3 flex h-5 shrink-0 items-center gap-1 rounded-md px-1.5 text-xs font-medium sm:order-none',
          m.Estado === 'pagado'
            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
            : 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300',
        )}
      >
        {m.Estado === 'pagado' ? <CheckIcon className="size-3" /> : <CircleDashedIcon className="size-3" />}
        {m.Estado === 'pagado' ? textos.pagado : textos.pendiente}
      </span>
      <span className="shrink-0 text-right text-[0.8125rem] font-semibold tabular-nums sm:w-24">{dinero(m.Monto)}</span>
      {puedeRegistrar && m.Estado === 'pendiente' && (
        <Button
          size="sm"
          variant="outline"
          className="order-5 w-full border-emerald-600/30 text-emerald-700 hover:bg-emerald-50 sm:order-none sm:w-auto dark:text-emerald-300 dark:hover:bg-emerald-500/10"
          disabled={cambiando}
          onClick={onCambiarEstado}
        >
          {cambiando ? (
            <Loader2Icon data-icon="inline-start" className="animate-spin" />
          ) : (
            <CircleCheckIcon data-icon="inline-start" />
          )}
          {textos.marcar}
        </Button>
      )}
      {puedeRegistrar && (
        <span className="order-4 ml-auto flex shrink-0 sm:order-none sm:ml-0">
          {m.Estado === 'pagado' && (
            <Button
              size="icon-sm"
              variant="ghost"
              className="text-muted-foreground"
              data-ayuda={`Regresar a "${textos.pendiente}"`}
              aria-label={`Regresar a ${textos.pendiente}`}
              disabled={cambiando}
              onClick={onCambiarEstado}
            >
              <Undo2Icon />
            </Button>
          )}
          <Button
            size="icon-sm"
            variant="ghost"
            className="text-muted-foreground hover:text-destructive"
            data-ayuda="Quitar"
            aria-label="Quitar movimiento"
            onClick={onQuitar}
          >
            <Trash2Icon />
          </Button>
        </span>
      )}
    </li>
  )
}

function Cantidad({ monto, pendiente }: { monto: number; pendiente?: boolean }) {
  if (!monto) return <span className="text-sm text-muted-foreground">—</span>
  return (
    <span className={cn('font-semibold tabular-nums', pendiente && 'text-amber-600 dark:text-amber-400')}>{dinero(monto)}</span>
  )
}

/** Monto del pago fijo, o "Sin registrar" (como en Nómina general). */
function Monto({ monto }: { monto: number | null }) {
  if (monto === null) return <span className="text-sm text-muted-foreground">Sin registrar</span>
  return <span className="font-semibold tabular-nums">{dinero(monto)}</span>
}

type AccionesFila = {
  onAbrir: () => void
  onRegistrar: () => void
  onEditar: () => void
  onQuitar: () => void
  onCambiarEstado: (m: Movimiento) => void
  onQuitarMovimiento: (m: Movimiento) => void
}

/** Al abrir una fila: datos de contacto, acciones (registrar pago, editar, quitar) y sus pagos del último año. */
function DetalleContraparte({
  c,
  movimientos,
  textos,
  puedeRegistrar,
  cambiando,
  acciones,
}: {
  c: Contraparte
  movimientos: Movimiento[]
  textos: Textos
  puedeRegistrar: boolean
  cambiando: number | null
  acciones: AccionesFila
}) {
  return (
    <div className={cn('px-3 pb-3 sm:pl-11', ENTRADA)}>
      <div className="overflow-hidden rounded-lg border bg-card">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
          {c.Telefono && (
            <span className="flex items-center gap-1">
              <PhoneIcon className="size-3" />
              {c.Telefono}
            </span>
          )}
          {c.Correo && (
            <span className="flex items-center gap-1">
              <MailIcon className="size-3" />
              {c.Correo}
            </span>
          )}
          {c.RFC && <span>RFC {c.RFC}</span>}
          {c.Nota && <span className="min-w-0 break-words">{c.Nota}</span>}
          {!c.Telefono && !c.Correo && !c.RFC && !c.Nota && <span>Sin datos de contacto</span>}
          {puedeRegistrar && (
            <span className="ml-auto flex flex-wrap gap-1">
              <Button size="xs" variant="ghost" onClick={acciones.onRegistrar}>
                <PlusIcon />
                {textos.registrar}
              </Button>
              <Button size="xs" variant="ghost" onClick={acciones.onEditar}>
                <PencilIcon />
                Editar datos
              </Button>
              <Button size="xs" variant="ghost" className="hover:text-destructive" onClick={acciones.onQuitar}>
                <Trash2Icon />
                Quitar
              </Button>
            </span>
          )}
        </div>
        {movimientos.length === 0 ? (
          <p className="px-3 py-6 text-center text-[0.8125rem] text-muted-foreground">Sin movimientos en el último año</p>
        ) : (
          <ul className="max-h-80 divide-y overflow-y-auto">
            {movimientos.map((m) => (
              <FilaMovimiento
                key={m.id}
                m={m}
                textos={textos}
                puedeRegistrar={puedeRegistrar}
                cambiando={cambiando === m.id}
                onCambiarEstado={() => acciones.onCambiarEstado(m)}
                onQuitar={() => acciones.onQuitarMovimiento(m)}
              />
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

/** Botón para abrir o cerrar el detalle de una fila. */
function BotonDetalle({ abierta, onAbrir }: { abierta: boolean; onAbrir: () => void }) {
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      className="text-muted-foreground"
      data-ayuda={abierta ? 'Ocultar detalle' : 'Ver detalle y pagos'}
      aria-label={abierta ? 'Ocultar detalle' : 'Ver detalle y pagos'}
      aria-expanded={abierta}
      onClick={onAbrir}
    >
      <ChevronDownIcon className={cn('transition-transform', abierta && 'rotate-180')} />
    </Button>
  )
}

/**
 * Fila en modo nómina (Nómina externa y Proveedores), igual que la de Nómina general: nombre y oficio, pago semanal,
 * pago mensual y el lápiz. Al abrirlo, con "editar Finanzas" se cambia el pago; con "registrar Finanzas" se editan
 * sus datos o se quita.
 */
function FilaNomina({
  c,
  posicion,
  editando,
  puedeEditar,
  puedeRegistrar,
  acciones,
  onEditar,
  onCerrar,
  onPagoGuardado,
}: {
  c: Contraparte
  posicion: number
  editando: boolean
  puedeEditar: boolean
  puedeRegistrar: boolean
  acciones: AccionesFila
  onEditar: () => void
  onCerrar: () => void
  onPagoGuardado: (c: Contraparte) => void
}) {
  const tienePago = c.PagoSemanal !== null && c.PagoMensual !== null
  return (
    <li style={retrasoEscalonado(posicion)} className={cn(ENTRADA, !c.Activo && 'bg-muted/30')}>
      {/* En el celular los montos van debajo del nombre; en pantallas grandes, en columnas como tabla. */}
      <div className={cn('grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-3 py-2', COLUMNAS_NOMINA)}>
        <div
          className="flex min-w-0 items-center gap-2.5"
          title={
            c.PagoActualizadoEn && tienePago
              ? `Actualizado el ${fechaCorta(c.PagoActualizadoEn.slice(0, 10))}${c.PagoActualizadoPor ? ` por ${c.PagoActualizadoPor}` : ''}`
              : undefined
          }
        >
          <Avatar nombre={c.Nombre} foto={null} className={cn('size-6 text-[0.625rem]', !c.Activo && 'grayscale')} />
          <div className="min-w-0">
            <p className="flex items-center gap-2 truncate text-[0.8125rem] font-medium">
              <span className="truncate">{c.Nombre}</span>
              {!c.Activo && (
                <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                  Inactivo
                </span>
              )}
            </p>
            <p className="truncate text-xs text-muted-foreground">{c.Oficio?.trim() || 'Sin oficio'}</p>
          </div>
        </div>

        <div className="hidden text-right text-muted-foreground sm:block">
          <Monto monto={c.PagoSemanal === null ? null : c.PagoSemanal / 7} />
        </div>
        <div className="hidden text-right sm:block">
          <Monto monto={c.PagoSemanal} />
        </div>
        <div className="hidden text-right sm:block">
          <Monto monto={c.PagoMensual} />
        </div>

        <div className="flex justify-end">
          {(puedeEditar || puedeRegistrar) && !editando && (
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-muted-foreground"
              aria-label={`Cambiar el pago de ${c.Nombre}`}
              data-ayuda={tienePago ? 'Cambiar pago' : 'Registrar pago'}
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
              <Monto monto={c.PagoSemanal === null ? null : c.PagoSemanal / 7} />
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Semanal</dt>
            <dd>
              <Monto monto={c.PagoSemanal} />
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Mensual</dt>
            <dd>
              <Monto monto={c.PagoMensual} />
            </dd>
          </div>
        </dl>
      </div>

      {editando && (
        <div className="space-y-2 px-3 pb-3 sm:pl-11">
          {puedeEditar ? (
            <EditorPago
              nombre={c.Nombre}
              que="pago"
              actual={tienePago ? { semanal: c.PagoSemanal ?? 0, mensual: c.PagoMensual ?? 0 } : null}
              onGuardar={async ({ semanal, mensual }) =>
                onPagoGuardado(await guardarPagoFijo(c.id, { PagoSemanal: semanal, PagoMensual: mensual }))
              }
              onQuitar={async () => onPagoGuardado(await quitarPagoFijo(c.id))}
              onCancelar={onCerrar}
            />
          ) : (
            <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
              Tu rol no tiene permiso para cambiar pagos.
              <Button size="xs" variant="ghost" onClick={onCerrar}>
                Cerrar
              </Button>
            </div>
          )}
          {puedeRegistrar && (
            <div className="flex flex-wrap justify-end gap-1">
              <Button size="xs" variant="ghost" className="text-muted-foreground" onClick={acciones.onEditar}>
                <PencilIcon />
                Editar datos
              </Button>
              <Button
                size="xs"
                variant="ghost"
                className="text-muted-foreground hover:text-destructive"
                onClick={acciones.onQuitar}
              >
                <Trash2Icon />
                Quitar
              </Button>
            </div>
          )}
        </div>
      )}
    </li>
  )
}

/** Fila en modo saldo (Clientes): último movimiento, lo cobrado y lo que falta por cobrar. */
function FilaSaldo({
  c,
  posicion,
  abierta,
  movimientos,
  textos,
  puedeRegistrar,
  cambiando,
  acciones,
}: {
  c: Contraparte
  posicion: number
  abierta: boolean
  movimientos: Movimiento[]
  textos: Textos
  puedeRegistrar: boolean
  cambiando: number | null
  acciones: AccionesFila
}) {
  return (
    <li style={retrasoEscalonado(posicion)} className={cn(ENTRADA, !c.Activo && 'bg-muted/30', abierta && 'bg-muted/20')}>
      <div className={cn('grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-3 py-2', COLUMNAS)}>
        <button type="button" onClick={acciones.onAbrir} className="flex min-w-0 items-center gap-2.5 text-left">
          <Avatar nombre={c.Nombre} foto={null} className={cn('size-6 text-[0.625rem]', !c.Activo && 'grayscale')} />
          <span className="min-w-0">
            <span className="block truncate text-[0.8125rem] font-medium">{c.Nombre}</span>
            <span className="block truncate text-xs text-muted-foreground">
              {c.Oficio || c.Telefono || c.Correo || 'Sin datos de contacto'}
            </span>
          </span>
        </button>

        <span className="hidden text-right text-xs text-muted-foreground tabular-nums sm:block">
          {c.ultimo ? fechaCorta(c.ultimo) : '—'}
        </span>
        <span className="hidden text-right sm:block">
          <Cantidad monto={c.pagado} />
        </span>
        <span className="hidden text-right sm:block">
          <Cantidad monto={c.pendiente} pendiente />
        </span>

        <span className="flex justify-end gap-0.5">
          {puedeRegistrar && (
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-muted-foreground"
              data-ayuda={textos.registrar}
              aria-label={`${textos.registrar} a ${c.Nombre}`}
              onClick={acciones.onRegistrar}
            >
              <PlusIcon />
            </Button>
          )}
          <BotonDetalle abierta={abierta} onAbrir={acciones.onAbrir} />
        </span>

        <dl className="col-span-2 grid grid-cols-3 gap-2 rounded-lg bg-muted/40 px-3 py-2 sm:hidden">
          <div>
            <dt className="text-xs text-muted-foreground">Último</dt>
            <dd className="text-sm tabular-nums">{c.ultimo ? fechaCorta(c.ultimo) : '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">{textos.pagado}</dt>
            <dd>
              <Cantidad monto={c.pagado} />
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">{textos.pendiente}</dt>
            <dd>
              <Cantidad monto={c.pendiente} pendiente />
            </dd>
          </div>
        </dl>
      </div>

      {abierta && (
        <DetalleContraparte
          c={c}
          movimientos={movimientos}
          textos={textos}
          puedeRegistrar={puedeRegistrar}
          cambiando={cambiando}
          acciones={acciones}
        />
      )}
    </li>
  )
}

/**
 * Un apartado de Finanzas con contrapartes, con la misma vista que Nómina general: totales arriba, una lista con
 * buscador y el total al pie.
 * - Nómina externa y Proveedores (modo nómina): el pago fijo semanal y mensual de cada uno. Cambiarlo requiere
 *   "editar Finanzas" (como los sueldos); dar de alta, editar datos y registrar pagos, "registrar Finanzas".
 * - Clientes (modo saldo): lo cobrado y lo que falta por cobrar.
 * Al abrir una fila se ven sus datos y sus pagos (o cobros) del último año.
 */
function ApartadoContrapartes({ tipo, categoria, textos, modo = 'saldo', semanas }: Props) {
  const puedeRegistrar = usePuede('registrar', 'Finanzas')
  const puedeEditar = usePuede('editar', 'Finanzas')
  const desdeMovimientos = clave(subYears(new Date(), 1))
  const consultaContrapartes = useDatos(['contrapartes', tipo], () => getContrapartes(tipo))
  const consultaMovimientos = useDatos(['movimientos', categoria, desdeMovimientos], () =>
    getMovimientos({ desde: desdeMovimientos, hasta: clave(new Date(2100, 0, 1)), categoria }),
  )
  const contrapartes = consultaContrapartes.datos ?? null
  const movimientos = consultaMovimientos.datos ?? null
  const falla = (!contrapartes && consultaContrapartes.error) || (!movimientos && consultaMovimientos.error) || null
  const error = falla ? falla.message : null
  const setContrapartes = conNulos(consultaContrapartes.setDatos)
  const setMovimientos = conNulos(consultaMovimientos.setDatos)
  const [abierta, setAbierta] = useState<number | null>(null)
  const [editando, setEditando] = useState<number | null>(null)
  const [busqueda, setBusqueda] = useState('')
  const [verInactivos, setVerInactivos] = useState(false)
  const [cambiando, setCambiando] = useState<number | null>(null)
  const [dialogoContraparte, setDialogoContraparte] = useState<{ actual: Contraparte | null } | null>(null)
  const [dialogoMovimiento, setDialogoMovimiento] = useState<{ elegida: number | null } | null>(null)
  const estilo = CATEGORIAS[categoria]
  const nomina = modo === 'nomina'
  const [verSemanas, setVerSemanas] = useState(false)

  function cargar() {
    consultaContrapartes.recargar()
    consultaMovimientos.recargar()
  }

  const todos = contrapartes ?? []
  const activos = todos.filter((c) => c.Activo)
  const inactivos = todos.length - activos.length
  const texto = busqueda.trim().toLowerCase()
  const visibles = todos.filter(
    (c) =>
      (verInactivos || c.Activo) &&
      (!texto || c.Nombre.toLowerCase().includes(texto) || (c.Oficio ?? '').toLowerCase().includes(texto)),
  )
  const porContraparte = useMemo(() => {
    const mapa = new Map<number, Movimiento[]>()
    for (const m of movimientos ?? [])
      if (m.id_contrapartes !== null) mapa.set(m.id_contrapartes, [...(mapa.get(m.id_contrapartes) ?? []), m])
    return mapa
  }, [movimientos])

  // Modo nómina: totales del pago fijo de los activos (como en Nómina general).
  const conPago = activos.filter((c) => c.PagoSemanal !== null && c.PagoMensual !== null)
  const totalSemanal = conPago.reduce((s, c) => s + (c.PagoSemanal ?? 0), 0)
  const totalMensual = conPago.reduce((s, c) => s + (c.PagoMensual ?? 0), 0)
  const sinPago = activos.length - conPago.length
  // Modo saldo: lo pagado y lo pendiente.
  const totalPagado = todos.reduce((s, c) => s + c.pagado, 0)
  const totalPendiente = todos.reduce((s, c) => s + c.pendiente, 0)
  const conPendiente = todos.filter((c) => c.pendiente > 0).length
  const pagadoMes = (movimientos ?? [])
    .filter((m) => m.Estado === 'pagado' && m.Fecha.slice(0, 7) === hoyClave().slice(0, 7))
    .reduce((s, m) => s + m.Monto, 0)

  /** Vuelve a pedir la lista para que sus totales cuadren. */
  function cargarTotales() {
    consultaContrapartes.recargar()
  }

  function actualizar(c: Contraparte) {
    setContrapartes(
      (lista) =>
        lista?.map((x) => (x.id === c.id ? { ...x, ...c, pagado: x.pagado, pendiente: x.pendiente, ultimo: x.ultimo } : x)) ??
        null,
    )
    setEditando(null)
  }

  async function cambiarEstado(m: Movimiento) {
    setCambiando(m.id)
    try {
      const nuevo = await cambiarEstadoMovimiento(m.id, m.Estado === 'pagado' ? 'pendiente' : 'pagado')
      setMovimientos((l) => l?.map((x) => (x.id === m.id ? nuevo : x)) ?? null)
      cargarTotales()
    } catch (err) {
      avisar.error(err instanceof Error ? err.message : 'No se pudo cambiar')
    } finally {
      setCambiando(null)
    }
  }

  async function quitarMov(m: Movimiento) {
    if (!(await confirmar(`¿Quitar el movimiento de ${dinero(m.Monto)} del ${fechaCorta(m.Fecha)}?`))) return
    try {
      await quitarMovimiento(m.id)
      setMovimientos((l) => l?.filter((x) => x.id !== m.id) ?? null)
      cargarTotales()
    } catch (err) {
      avisar.error(err instanceof Error ? err.message : 'No se pudo quitar')
    }
  }

  async function quitar(c: Contraparte) {
    if (!(await confirmar(`¿Quitar a ${c.Nombre}?`))) return
    try {
      await quitarContraparte(c.id)
      setAbierta(null)
      cargarTotales()
    } catch (err) {
      avisar.error(err instanceof Error ? err.message : 'No se pudo quitar')
    }
  }

  const accionesDe = (c: Contraparte): AccionesFila => ({
    onAbrir: () => setAbierta(abierta === c.id ? null : c.id),
    onRegistrar: () => setDialogoMovimiento({ elegida: c.id }),
    onEditar: () => setDialogoContraparte({ actual: c }),
    onQuitar: () => quitar(c),
    onCambiarEstado: cambiarEstado,
    onQuitarMovimiento: quitarMov,
  })

  if (error) return <ErrorDeCarga mensaje={error} que={textos.plural.toLowerCase()} onRecargar={cargar} />
  if (!contrapartes || !movimientos) {
    return (
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-80 rounded-xl" />
      </div>
    )
  }

  const plural = textos.plural.toLowerCase()

  return (
    <div className="flex flex-col gap-5">
      <MetricasDesplegables
        // En modo nómina comparte el estado (abierto o cerrado) con Nómina general, para que se vean igual.
        id={nomina ? 'finanzas' : `finanzas-${tipo}`}
        titulo={`Totales de ${plural}`}
        resumen={
          nomina
            ? [
                { valor: dinero(totalSemanal / 7), etiqueta: 'al día' },
                { valor: dinero(totalSemanal), etiqueta: 'a la semana' },
                { valor: dinero(totalMensual), etiqueta: 'al mes' },
                { valor: sinPago, etiqueta: 'sin pago' },
              ]
            : [
                { valor: dinero(totalPagado), etiqueta: textos.pagado.toLowerCase() },
                { valor: dinero(totalPendiente), etiqueta: textos.pendiente.toLowerCase() },
                { valor: activos.length, etiqueta: plural },
              ]
        }
      >
        <section
          className={cn(
            'grid divide-y overflow-hidden rounded-lg border bg-card',
            nomina ? 'grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-y-0' : 'sm:grid-cols-3 sm:divide-x sm:divide-y-0',
          )}
          aria-label={`Totales de ${plural}`}
        >
          {nomina ? (
            <>
              <TarjetaTotal
                icono={SunIcon}
                titulo="Pago por día"
                valor={dinero(totalSemanal / 7)}
                detalle="Pago semanal ÷ 7 de los activos"
                posicion={0}
              />
              <TarjetaTotal
                icono={CalendarRangeIcon}
                titulo="Pago semanal"
                valor={dinero(totalSemanal)}
                detalle={`${conPago.length} ${conPago.length === 1 ? textos.singular : plural} con pago fijo`}
                destacada
                posicion={1}
              />
              <TarjetaTotal
                icono={CalendarDaysIcon}
                titulo="Pago mensual"
                valor={dinero(totalMensual)}
                detalle="Suma del pago mensual de los activos"
                posicion={2}
              />
              <TarjetaTotal
                icono={UserRoundXIcon}
                titulo="Sin pago registrado"
                valor={String(sinPago)}
                detalle={sinPago ? 'Activos que no se cuentan en los totales' : 'Todos los activos tienen pago'}
                posicion={3}
              />
            </>
          ) : (
            <>
              <TarjetaTotal
                icono={CheckIcon}
                titulo={textos.pagado}
                valor={dinero(totalPagado)}
                detalle={`${dinero(pagadoMes)} en este mes`}
                destacada
                posicion={1}
              />
              <TarjetaTotal
                icono={CircleDashedIcon}
                titulo={textos.pendiente}
                valor={dinero(totalPendiente)}
                detalle={conPendiente ? `${conPendiente} con saldo pendiente` : 'Nada pendiente'}
                posicion={2}
              />
              <TarjetaTotal
                icono={UsersIcon}
                titulo={textos.plural}
                valor={String(activos.length)}
                detalle={inactivos ? `${inactivos} inactivos` : 'Registrados'}
                posicion={3}
              />
            </>
          )}
        </section>
      </MetricasDesplegables>

      {verSemanas && semanas ? (
        <ContrapartesSemanal
          titulo={semanas.titulo}
          archivo={semanas.archivo}
          contrapartes={todos}
          onCerrar={() => setVerSemanas(false)}
        />
      ) : (
        <section
          style={retrasoEscalonado(4)}
          className={cn('overflow-hidden rounded-lg border bg-card', ENTRADA)}
          aria-label={textos.plural}
        >
          <div className="flex flex-wrap items-center gap-2 border-b px-3 py-2">
            <h2 className="mr-auto flex items-center gap-1.5 text-[0.8125rem] font-semibold">
              <estilo.icono className="size-3.5 text-muted-foreground" />
              {nomina ? `Pagos por ${textos.singular}` : textos.plural}
            </h2>
            {nomina && semanas && (
              <Button size="sm" variant="outline" onClick={() => setVerSemanas(true)}>
                <CalendarRangeIcon data-icon="inline-start" />
                Ver por semana
              </Button>
            )}
            <div className="relative w-full sm:w-64">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Buscar por nombre u oficio"
                aria-label={`Buscar ${textos.singular}`}
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="h-8 pl-8 text-[0.8125rem]"
              />
            </div>
            {inactivos > 0 && (
              <label className="flex items-center gap-2 text-[0.8125rem] text-muted-foreground">
                <input
                  type="checkbox"
                  checked={verInactivos}
                  onChange={(e) => setVerInactivos(e.target.checked)}
                  className="size-4 accent-primary"
                />
                Ver inactivos ({inactivos})
              </label>
            )}
            {puedeRegistrar && (
              <div className={cn('grid w-full gap-2 sm:flex sm:w-auto', nomina ? 'grid-cols-1' : 'grid-cols-2')}>
                <Button size="sm" variant="outline" onClick={() => setDialogoContraparte({ actual: null })}>
                  <UserPlusIcon data-icon="inline-start" />
                  Nuevo
                </Button>
                {!nomina && (
                  <Button size="sm" disabled={activos.length === 0} onClick={() => setDialogoMovimiento({ elegida: null })}>
                    <PlusIcon data-icon="inline-start" />
                    {textos.registrar}
                  </Button>
                )}
              </div>
            )}
          </div>

          {/* Encabezados de columna (solo en pantallas grandes). */}
          {nomina ? (
            <div
              className={cn(
                'hidden gap-x-3 border-b bg-muted/40 px-3 py-2 text-xs text-muted-foreground sm:grid',
                COLUMNAS_NOMINA,
              )}
            >
              <span>{textos.columna}</span>
              <span className="text-right">Por día</span>
              <span className="text-right">Semanal</span>
              <span className="text-right">Mensual</span>
              <span />
            </div>
          ) : (
            <div className={cn('hidden gap-x-3 border-b bg-muted/40 px-3 py-2 text-xs text-muted-foreground sm:grid', COLUMNAS)}>
              <span>{textos.columna}</span>
              <span className="flex items-center justify-end gap-1">
                <CalendarClockIcon className="size-3" />
                Último
              </span>
              <span className="text-right">{textos.pagado}</span>
              <span className="text-right">{textos.pendiente}</span>
              <span />
            </div>
          )}

          {visibles.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted-foreground">
              {contrapartes.length === 0 ? textos.vacio : `Ningún ${textos.singular} coincide con la búsqueda.`}
            </p>
          ) : (
            <ul className="divide-y">
              {visibles.map((c, i) =>
                nomina ? (
                  <FilaNomina
                    key={c.id}
                    c={c}
                    posicion={Math.min(i + 5, 15)}
                    editando={editando === c.id}
                    puedeEditar={puedeEditar}
                    puedeRegistrar={puedeRegistrar}
                    acciones={accionesDe(c)}
                    onEditar={() => setEditando(c.id)}
                    onCerrar={() => setEditando(null)}
                    onPagoGuardado={actualizar}
                  />
                ) : (
                  <FilaSaldo
                    key={c.id}
                    c={c}
                    posicion={Math.min(i + 5, 15)}
                    abierta={abierta === c.id}
                    movimientos={porContraparte.get(c.id) ?? []}
                    textos={textos}
                    puedeRegistrar={puedeRegistrar}
                    cambiando={cambiando}
                    acciones={accionesDe(c)}
                  />
                ),
              )}
            </ul>
          )}

          {/* Totales al pie, como en una tabla. */}
          {nomina ? (
            <div className={cn('grid grid-cols-3 gap-x-3 border-t bg-muted/40 px-3 py-2.5 text-[0.8125rem]', COLUMNAS_NOMINA)}>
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
          ) : (
            <div className={cn('grid grid-cols-2 gap-x-3 border-t bg-muted/40 px-3 py-2.5 text-[0.8125rem]', COLUMNAS)}>
              <span className="col-span-2 font-medium sm:col-span-2">Total</span>
              <span className="tabular-nums sm:text-right">
                <span className="text-xs text-muted-foreground sm:hidden">{textos.pagado} </span>
                <span className="font-semibold">{dinero(totalPagado)}</span>
              </span>
              <span className="tabular-nums sm:text-right">
                <span className="text-xs text-muted-foreground sm:hidden">{textos.pendiente} </span>
                <span className={cn('font-semibold', totalPendiente > 0 && 'text-amber-600 dark:text-amber-400')}>
                  {dinero(totalPendiente)}
                </span>
              </span>
            </div>
          )}
        </section>
      )}

      {dialogoContraparte && (
        <DialogoContraparte
          abierto
          onCerrar={() => setDialogoContraparte(null)}
          tipo={tipo}
          textos={textos}
          actual={dialogoContraparte.actual}
          onGuardado={(c) => {
            setDialogoContraparte(null)
            // Uno nuevo en modo nómina: se abre su pago para registrarlo de una vez.
            if (nomina && !dialogoContraparte.actual && puedeEditar) setEditando(c.id)
            cargarTotales()
          }}
        />
      )}
      {dialogoMovimiento && (
        <DialogoMovimiento
          abierto
          onCerrar={() => setDialogoMovimiento(null)}
          categoria={categoria}
          textos={textos}
          contrapartes={contrapartes}
          elegida={dialogoMovimiento.elegida}
          onRegistrado={(m) => {
            setDialogoMovimiento(null)
            setMovimientos((l) => [m, ...(l ?? [])].sort((a, b) => b.Fecha.localeCompare(a.Fecha) || b.id - a.id))
            if (m.id_contrapartes !== null) setAbierta(m.id_contrapartes)
            cargarTotales()
          }}
        />
      )}
    </div>
  )
}

export default ApartadoContrapartes
