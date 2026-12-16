import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowDownAZIcon,
  ArrowUpZAIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  LayersIcon,
  SearchIcon,
  TagIcon,
  UserXIcon,
  UsersIcon,
  XIcon,
  type LucideIcon,
} from 'lucide-react'
import { cn } from 'cn'
import type { DiaCalendario, Empleado, EstadoDia } from './types'
import { formatHora } from './formatHora'
import { EstadoBadge, EstatusBadge } from './componentes'
import { ESTADOS, ORDEN_ESTADOS } from './estados'
import Avatar from '@/components/Avatar'
import ErrorDeCarga from '@/components/ErrorDeCarga'
import { ENTRADA, retrasoEscalonado } from '@/lib/animaciones'
import { sinAcentos } from '@/lib/texto'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

const TODOS = '__todos'
const SIN_AREA = '__sin_area'

type OpcionFiltro = { id: string; nombre: string; cantidad: number; icono?: LucideIcon; color?: string }

/** Botón con menú para elegir una opción de filtro. Cuando hay algo elegido se resalta y muestra qué. */
function Filtro({
  etiqueta,
  icono: Icono,
  valor,
  onCambio,
  opciones,
  todos,
}: {
  etiqueta: string
  icono: LucideIcon
  valor: string
  onCambio: (v: string) => void
  opciones: OpcionFiltro[]
  /** Nombre de la opción "sin filtro", p. ej. "Todas las áreas". */
  todos: string
}) {
  const elegida = opciones.find((o) => o.id === valor)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            className={cn(
              'h-8 max-w-56 text-[0.8125rem]',
              elegida && 'border-primary/30 bg-primary/[0.06] text-primary hover:bg-primary/10',
            )}
          />
        }
      >
        <Icono data-icon="inline-start" />
        <span className="truncate">
          {elegida ? (
            elegida.nombre
          ) : (
            <>
              {etiqueta}
              <span className="ml-1 hidden text-muted-foreground sm:inline">· Todos</span>
            </>
          )}
        </span>
        <ChevronDownIcon data-icon="inline-end" className="opacity-60" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-60">
        <DropdownMenuRadioGroup value={valor} onValueChange={(v) => onCambio(String(v))}>
          <DropdownMenuRadioItem value={TODOS} className="text-[0.8125rem]">
            {todos}
          </DropdownMenuRadioItem>
          <DropdownMenuSeparator />
          {opciones.map((o) => (
            <DropdownMenuRadioItem key={o.id} value={o.id} className="text-[0.8125rem]">
              {o.icono && <o.icono className={cn('size-3.5', o.color)} />}
              <span className="min-w-0 flex-1 truncate">{o.nombre}</span>
              <span className="text-xs text-muted-foreground tabular-nums">{o.cantidad}</span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

type Props = {
  empleados: Empleado[]
  /** El día de hoy de cada trabajador activo (por Uuid): estado, entrada y salida. null si todavía no carga o falló. */
  diaDeHoy: Map<string, DiaCalendario> | null
  loading: boolean
  error: boolean
  onReintentar: () => void
}

const areaDe = (e: Empleado) => e.Area?.trim() || ''

/**
 * Tabla de empleados con su estado de hoy y sus horas de entrada y salida. Se puede buscar por nombre,
 * filtrar por área y por estado de hoy, y ordenar de la A a la Z o al revés.
 * Los dados de baja no se muestran hasta tocar «Ver bajas» (y entonces van al final).
 */
function TablaEmpleados({ empleados: todos, diaDeHoy, loading, error, onReintentar }: Props) {
  const [verBajas, setVerBajas] = useState(false)
  const bajas = todos.filter((e) => !e.Activo).length
  const empleados = useMemo(() => (verBajas ? todos : todos.filter((e) => e.Activo)), [todos, verBajas])
  const estadoHoy = useMemo(
    () => (diaDeHoy ? new Map<string, EstadoDia>([...diaDeHoy].map(([uuid, dia]) => [uuid, dia.estado])) : null),
    [diaDeHoy],
  )
  const [busqueda, setBusqueda] = useState('')
  const [area, setArea] = useState(TODOS)
  const [estado, setEstado] = useState(TODOS)
  const [orden, setOrden] = useState<'az' | 'za'>('az')

  const opcionesArea = useMemo(() => {
    const cuenta = new Map<string, number>()
    for (const e of empleados) cuenta.set(areaDe(e), (cuenta.get(areaDe(e)) ?? 0) + 1)
    return [...cuenta]
      .sort(([a], [b]) => (a ? (b ? a.localeCompare(b, 'es') : -1) : 1))
      .map(([nombre, cantidad]) => ({ id: nombre || SIN_AREA, nombre: nombre || 'Sin área', cantidad }))
  }, [empleados])

  const opcionesEstado = useMemo(() => {
    const cuenta = new Map<EstadoDia, number>()
    for (const e of empleados) {
      const est = estadoHoy?.get(e.Uuid)
      if (est) cuenta.set(est, (cuenta.get(est) ?? 0) + 1)
    }
    // Solo los estados que alguien tiene hoy, en el orden de la leyenda.
    return ORDEN_ESTADOS.filter((est) => cuenta.has(est)).map((est) => ({
      id: est,
      nombre: ESTADOS[est].etiqueta,
      cantidad: cuenta.get(est) ?? 0,
      icono: ESTADOS[est].icono,
      color: ESTADOS[est].texto,
    }))
  }, [empleados, estadoHoy])

  const visibles = useMemo(() => {
    const texto = sinAcentos(busqueda.trim())
    const sentido = orden === 'az' ? 1 : -1
    return empleados
      .filter((e) => !texto || sinAcentos(`${e.Nombre} ${e.Area ?? ''}`).includes(texto))
      .filter((e) => area === TODOS || (areaDe(e) || SIN_AREA) === area)
      .filter((e) => estado === TODOS || estadoHoy?.get(e.Uuid) === estado)
      .sort((a, b) => Number(b.Activo) - Number(a.Activo) || sentido * a.Nombre.localeCompare(b.Nombre, 'es'))
  }, [empleados, busqueda, area, estado, orden, estadoHoy])

  const hayFiltros = Boolean(busqueda.trim()) || area !== TODOS || estado !== TODOS
  const quitarFiltros = () => {
    setBusqueda('')
    setArea(TODOS)
    setEstado(TODOS)
  }

  return (
    <div className="space-y-3">
      {/* Barra de filtros: búsqueda a la izquierda; área, estado y orden junto a ella. */}
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <div className="relative lg:w-72">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar por nombre o área"
            aria-label="Buscar empleado"
            className="h-8 pl-8 text-[0.8125rem]"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Filtro
            etiqueta="Área"
            icono={LayersIcon}
            valor={area}
            onCambio={setArea}
            opciones={opcionesArea}
            todos="Todas las áreas"
          />
          <Filtro
            etiqueta="Estado de hoy"
            icono={TagIcon}
            valor={estado}
            onCambio={setEstado}
            opciones={opcionesEstado}
            todos="Todos los estados"
          />
          <Button
            variant="outline"
            size="sm"
            className="h-8 text-[0.8125rem]"
            title={
              orden === 'az' ? 'Ordenado de la A a la Z. Toca para invertir.' : 'Ordenado de la Z a la A. Toca para invertir.'
            }
            onClick={() => setOrden((o) => (o === 'az' ? 'za' : 'az'))}
          >
            {orden === 'az' ? <ArrowDownAZIcon data-icon="inline-start" /> : <ArrowUpZAIcon data-icon="inline-start" />}
            {orden === 'az' ? 'A – Z' : 'Z – A'}
          </Button>
          {bajas > 0 && (
            <Button
              variant="outline"
              size="sm"
              aria-pressed={verBajas}
              className={cn(
                'h-8 text-[0.8125rem]',
                verBajas && 'border-primary/30 bg-primary/[0.06] text-primary hover:bg-primary/10',
              )}
              onClick={() => setVerBajas((v) => !v)}
            >
              <UserXIcon data-icon="inline-start" />
              {verBajas ? 'Ocultar bajas' : 'Ver bajas'}
              <span className="text-muted-foreground tabular-nums">{bajas}</span>
            </Button>
          )}
          {hayFiltros && (
            <Button variant="ghost" size="sm" className="h-8 text-[0.8125rem] text-muted-foreground" onClick={quitarFiltros}>
              <XIcon data-icon="inline-start" />
              Quitar filtros
            </Button>
          )}
        </div>
        {!loading && !error && (
          <p className="text-xs text-muted-foreground tabular-nums lg:ml-auto">
            {hayFiltros ? `${visibles.length} de ${empleados.length}` : `${empleados.length}`}{' '}
            {verBajas ? 'empleados' : 'activos'}
          </p>
        )}
      </div>

      {loading ? (
        <div className="space-y-2 rounded-lg border bg-card p-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : error ? (
        <ErrorDeCarga
          mensaje="Revisa tu conexión o que el servidor esté encendido, y vuelve a intentarlo."
          que="la lista de empleados"
          onRecargar={onReintentar}
        />
      ) : visibles.length === 0 ? (
        <div className={cn('flex flex-col items-center gap-2 rounded-lg border border-dashed px-6 py-12 text-center', ENTRADA)}>
          <UsersIcon className="size-5 text-muted-foreground" />
          <p className="text-sm font-medium">
            {hayFiltros
              ? 'Nadie coincide con los filtros'
              : todos.length > 0
                ? 'No hay trabajadores activos'
                : 'Todavía no hay empleados registrados'}
          </p>
          {hayFiltros && (
            <Button variant="outline" size="sm" onClick={quitarFiltros}>
              Quitar filtros
            </Button>
          )}
        </div>
      ) : (
        // Toda la fila abre el calendario del trabajador.
        <div className="overflow-hidden rounded-lg border bg-card">
          <div className="hidden h-8 items-center gap-3 border-b bg-muted/40 px-3 text-xs text-muted-foreground sm:flex">
            <span className="flex-1 pl-9">Nombre</span>
            <span className="w-48">Área</span>
            <span className="w-44">Hoy</span>
            <span className="hidden w-14 md:block">Entrada</span>
            <span className="hidden w-14 md:block">Salida</span>
            <span className="w-4" />
          </div>
          <ul className="divide-y">
            {visibles.map((e, i) => {
              const dia = diaDeHoy?.get(e.Uuid)
              const estadoDeHoy = dia?.estado
              return (
                <li key={e.Uuid} style={retrasoEscalonado(Math.min(i, 12))} className={ENTRADA}>
                  <Link
                    to={`/asistencias/${e.Uuid}`}
                    className={cn(
                      'group flex h-11 items-center gap-3 px-3 transition-colors hover:bg-muted/50',
                      !e.Activo && 'opacity-60',
                    )}
                  >
                    <Avatar nombre={e.Nombre} foto={e.Foto} className={cn('size-6 text-[0.625rem]', !e.Activo && 'grayscale')} />
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <p className="truncate text-[0.8125rem] font-medium">{e.Nombre}</p>
                      {!e.Activo && <EstatusBadge activo={false} />}
                      <span className="truncate text-xs text-muted-foreground sm:hidden">{areaDe(e)}</span>
                    </div>
                    <span className="hidden w-48 truncate text-[0.8125rem] text-muted-foreground sm:block">
                      {areaDe(e) || 'Sin área'}
                    </span>
                    <span className="flex w-auto justify-end sm:w-44 sm:justify-start">
                      {estadoDeHoy && <EstadoBadge estado={estadoDeHoy} soloIconoEnMovil />}
                    </span>
                    {/* Horas de hoy; en el celular se ven al abrir su calendario. */}
                    <span className="hidden w-14 text-[0.8125rem] tabular-nums md:block">
                      {dia?.entrada ? formatHora(dia.entrada) : <span className="text-muted-foreground/60">—</span>}
                    </span>
                    <span className="hidden w-14 text-[0.8125rem] tabular-nums md:block">
                      {dia?.salida ? formatHora(dia.salida) : <span className="text-muted-foreground/60">—</span>}
                    </span>
                    <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground/60 group-hover:text-foreground" />
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}

export default TablaEmpleados
