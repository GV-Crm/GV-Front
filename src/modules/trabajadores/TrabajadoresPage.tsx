import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import {
  ArrowDownUpIcon,
  CalendarDaysIcon,
  SearchIcon,
  UserCogIcon,
  Loader2Icon,
  TriangleAlertIcon,
  UserMinusIcon,
  UserRoundCheckIcon,
  UsersIcon,
  FileSignatureIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { getAreas, cambiarActivo, type Area } from './api'
import AsistenciaHoy from './AsistenciaHoy'
import DatosPersonalesTrabajador from './DatosPersonalesTrabajador'
import EditarTrabajador from './EditarTrabajador'
import ContratoBadge from './ContratoBadge'
import { useDatos } from '@/lib/consultas'
import FormularioTrabajador from './FormularioTrabajador'
import GestionAreas from './GestionAreas'
import { CONTRATOS, type TipoContrato } from './contratos'
import { usePuede } from '@/auth/permisos'
import { SiPuede } from '@/auth/SiPuede'
import { EstatusBadge } from '@/modules/asistencias/componentes'
import { fechaDesdeClave } from '@/modules/asistencias/formatHora'
import { useCalendarioHoy, useEmpleados } from '@/modules/asistencias/consultas'
import type { DiaCalendario, Empleado } from '@/modules/asistencias/types'
import HorarioTrabajador from '@/modules/asistencias/HorarioTrabajador'
import Avatar from '@/components/Avatar'
import EncabezadoPagina from '@/components/EncabezadoPagina'
import Segmentos from '@/components/Segmentos'
import { ENTRADA, retrasoEscalonado } from '@/lib/animaciones'
import { conTransicion } from '@/lib/transicion'
import { sinAcentos } from '@/lib/texto'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import ErrorDeCarga from '@/components/ErrorDeCarga'

type Filtro = 'activos' | 'bajas' | 'todos'

const FILTROS: { id: Filtro; nombre: string; icono: typeof UsersIcon }[] = [
  { id: 'activos', nombre: 'Activos', icono: UserRoundCheckIcon },
  { id: 'bajas', nombre: 'Bajas', icono: UserMinusIcon },
  { id: 'todos', nombre: 'Todos', icono: UsersIcon },
]

type Orden = 'nombre' | 'id' | 'ingreso_reciente' | 'ingreso_antiguo'

const ORDENES: { id: Orden; nombre: string }[] = [
  { id: 'nombre', nombre: 'Nombre (A–Z)' },
  { id: 'id', nombre: 'PIN del checador' },
  { id: 'ingreso_reciente', nombre: 'Ingreso: más recientes' },
  { id: 'ingreso_antiguo', nombre: 'Ingreso: más antiguos' },
]

/** '' = cualquier fecha · 'mes' = este mes · 'sin' = sin fecha de ingreso · '2025' = ese año. */
type FiltroIngreso = string

const CLASES_SELECT =
  'h-8 min-w-0 rounded-md border border-input bg-card px-2 text-[0.8125rem] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30'

/** Ordena por `orden`; los que no tienen fecha de ingreso van al final, y los empates por nombre. */
function comparar(orden: Orden) {
  return (a: Empleado, b: Empleado) => {
    const porNombre = a.Nombre.localeCompare(b.Nombre, 'es')
    if (orden === 'id') return a.PinChecador - b.PinChecador
    if (orden === 'nombre') return porNombre
    if (!a.Ingreso || !b.Ingreso) return Number(!a.Ingreso) - Number(!b.Ingreso) || porNombre
    const porFecha = a.Ingreso.localeCompare(b.Ingreso)
    return (orden === 'ingreso_reciente' ? -porFecha : porFecha) || porNombre
  }
}

function cumpleIngreso(ingreso: string | null, filtro: FiltroIngreso, mesActual: string) {
  if (!filtro) return true
  if (filtro === 'sin') return !ingreso
  if (!ingreso) return false
  return filtro === 'mes' ? ingreso.startsWith(mesActual) : ingreso.startsWith(`${filtro}-`)
}

function fechaIngreso(ingreso: string | null) {
  return ingreso ? format(fechaDesdeClave(ingreso), 'd MMM yyyy', { locale: es }) : 'Sin fecha'
}

type PropsFila = {
  empleado: Empleado
  posicion: number
  areas: Area[]
  onAreaCreada: (area: Area) => void
  onCambio: (e: Empleado) => void
  /** Su asistencia de hoy (solo trabajadores activos y con el permiso "ver Asistencia"). */
  hoy?: DiaCalendario
}

/**
 * Un trabajador de la lista. A la derecha:
 * - Lápiz para editar su perfil (permiso "editar Empleado").
 * - Botón para dar de baja o reactivar (permiso "gestionar Empleado"); antes de guardar
 *   se despliega abajo una confirmación (sin ventanas emergentes).
 */
function FilaTrabajador({ empleado, posicion, areas, onAreaCreada, onCambio, hoy }: PropsFila) {
  const puedeDarDeBaja = usePuede('gestionar', 'Empleado')
  const [confirmando, setConfirmando] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const darDeBaja = empleado.Activo

  async function confirmar() {
    setEnviando(true)
    setError(null)
    try {
      onCambio(await cambiarActivo(empleado.Uuid, !darDeBaja))
      setConfirmando(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el cambio')
    } finally {
      setEnviando(false)
    }
  }

  const textoAccion = darDeBaja ? 'Dar de baja' : 'Reactivar'
  const IconoAccion = darDeBaja ? UserMinusIcon : UserRoundCheckIcon

  return (
    <li
      // Nombre único por fila: con él, la fila se desliza a su nuevo lugar al filtrar (ver src/lib/transicion.ts).
      style={{ ...retrasoEscalonado(posicion), viewTransitionName: `trabajador-${empleado.Uuid}` }}
      className={cn(ENTRADA, !empleado.Activo && 'bg-muted/20')}
    >
      <div className="group flex min-h-11 items-center gap-3 px-3 py-1.5">
        <Avatar
          nombre={empleado.Nombre}
          foto={empleado.Foto}
          className={cn('size-6 text-[0.625rem]', !empleado.Activo && 'grayscale')}
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-[0.8125rem] font-medium">{empleado.Nombre}</p>
            {!empleado.Activo && <EstatusBadge activo={false} />}
            <ContratoBadge tipo={empleado.TipoContrato} />
          </div>
          {/* En el celular el área y el estado de hoy van debajo del nombre. */}
          <p className="truncate text-xs text-muted-foreground md:hidden">{empleado.Area?.trim() || 'Sin área'}</p>
          {hoy && <AsistenciaHoy dia={hoy} className="md:hidden" />}
        </div>
        <span className="hidden w-36 truncate text-[0.8125rem] text-muted-foreground md:block">
          {empleado.Area?.trim() || 'Sin área'}
        </span>
        <span className="hidden w-28 text-[0.8125rem] text-muted-foreground tabular-nums lg:block">
          {fechaIngreso(empleado.Ingreso)}
        </span>
        <span className="hidden w-16 text-[0.8125rem] text-muted-foreground tabular-nums lg:block" title="PIN del checador">
          {empleado.PinChecador}
        </span>
        <span className="hidden w-40 md:block">{hoy && <AsistenciaHoy dia={hoy} compacto />}</span>
        {/* Acciones siempre a la vista: datos personales, horario, editar y dar de baja. */}
        <div className="flex shrink-0 items-center gap-0.5">
          <SiPuede accion="gestionar" recurso="DatosPersonales">
            <DatosPersonalesTrabajador empleado={empleado} />
          </SiPuede>
          <SiPuede accion="editar" recurso="Horario">
            <HorarioTrabajador uuid={empleado.Uuid} nombre={empleado.Nombre} ingreso={empleado.Ingreso} variante="icono" />
          </SiPuede>
          <SiPuede accion="editar" recurso="Empleado">
            <EditarTrabajador empleado={empleado} areas={areas} onAreaCreada={onAreaCreada} onCambio={onCambio} hoy={hoy} />
          </SiPuede>
          {puedeDarDeBaja && (
            <Button
              variant="ghost"
              size="icon-sm"
              className={cn('text-muted-foreground', darDeBaja && 'hover:bg-destructive/10 hover:text-destructive')}
              aria-label={`${textoAccion} a ${empleado.Nombre}`}
              data-ayuda={textoAccion}
              aria-expanded={confirmando}
              onClick={() => setConfirmando((v) => !v)}
            >
              <IconoAccion />
            </Button>
          )}
        </div>
      </div>

      {confirmando && (
        <div className={cn('mx-3 mb-3 rounded-lg border bg-muted/40 p-3 sm:ml-12', ENTRADA)}>
          <p className="flex items-center gap-2 text-sm font-medium">
            <TriangleAlertIcon className={cn('size-4', darDeBaja ? 'text-destructive' : 'text-muted-foreground')} />¿{textoAccion}{' '}
            a {empleado.Nombre}?
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {darDeBaja
              ? 'Dejará de generar faltas y ya no aparecerá en el resumen de hoy. Su historial se conserva.'
              : 'Volverá a contar en asistencias. Los días laborales sin registro mientras estuvo de baja contarán como faltas.'}
          </p>
          <div className="mt-3 flex justify-end gap-2">
            <Button variant="ghost" size="sm" disabled={enviando} onClick={() => setConfirmando(false)}>
              Cancelar
            </Button>
            <Button
              size="sm"
              disabled={enviando}
              className={darDeBaja ? 'bg-destructive text-white hover:bg-destructive/90' : undefined}
              onClick={confirmar}
            >
              {enviando ? (
                <Loader2Icon data-icon="inline-start" className="animate-spin" />
              ) : (
                <IconoAccion data-icon="inline-start" />
              )}
              Sí, {textoAccion.toLowerCase()}
            </Button>
          </div>
          {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
        </div>
      )}
    </li>
  )
}

function TrabajadoresPage() {
  const { empleados, cambiar: setEmpleados, cargando, error: errorCarga } = useEmpleados()
  const error = errorCarga?.message ?? null
  const [filtro, setFiltro] = useState<Filtro>('activos')
  const [busqueda, setBusqueda] = useState('')
  const [orden, setOrden] = useState<Orden>('nombre')
  const [filtroIngreso, setFiltroIngreso] = useState<FiltroIngreso>('')
  const [filtroContrato, setFiltroContrato] = useState<TipoContrato | 'sin' | ''>('')
  const puedeVerAsistencia = usePuede('ver', 'Asistencia')
  const puedeGestionar = usePuede('gestionar', 'Empleado')
  const puedeEditar = usePuede('editar', 'Empleado')
  // Asistencia de hoy de cada trabajador activo, por Uuid.
  // Es complementario: si falla, la lista se muestra igual, sin la asistencia de hoy.
  const { datos: calendarioHoy } = useCalendarioHoy({ activo: puedeVerAsistencia })
  const hoyPorEmpleado = useMemo(
    () =>
      new Map<string, DiaCalendario>(
        calendarioHoy?.empleados.flatMap((e) => (e.dias[0] ? [[e.Uuid, e.dias[0]] as const] : [])) ?? [],
      ),
    [calendarioHoy],
  )

  // Catálogo de áreas. El conteo de trabajadores se recalcula aquí para que siga al día al dar altas, bajas o cambios.
  const { datos: catalogoGuardado, setDatos: setAreas } = useDatos(['areas'], getAreas)
  const catalogoAreas = useMemo(() => catalogoGuardado ?? [], [catalogoGuardado])
  const setCatalogoAreas = (cambio: (lista: Area[]) => Area[]) => setAreas((l) => cambio(l ?? []))
  const areas = useMemo(() => {
    const clave = (nombre: string | null) => (nombre ?? '').replace(/\s+/g, ' ').trim().toLowerCase()
    return catalogoAreas.map((a) => ({
      ...a,
      trabajadores: empleados.filter((e) => e.Activo && clave(e.Area) === clave(a.Nombre)).length,
    }))
  }, [catalogoAreas, empleados])
  const agregarArea = (area: Area) =>
    setCatalogoAreas((lista) => [...lista, area].sort((a, b) => a.Nombre.localeCompare(b.Nombre, 'es')))
  const activos = empleados.filter((e) => e.Activo).length

  const visibles = useMemo(() => {
    const texto = sinAcentos(busqueda.trim())
    // Un número (con o sin "#") es el PIN del checador y se busca exacto; si no, por nombre o área.
    const id = /^#?\d+$/.test(texto) ? Number(texto.replace('#', '')) : null
    return empleados
      .filter((e) => (filtro === 'todos' ? true : filtro === 'activos' ? e.Activo : !e.Activo))
      .filter((e) =>
        !texto ? true : id !== null ? e.PinChecador === id : sinAcentos(`${e.Nombre} ${e.Area ?? ''}`).includes(texto),
      )
      .filter((e) => cumpleIngreso(e.Ingreso, filtroIngreso, format(new Date(), 'yyyy-MM')))
      .filter((e) => (!filtroContrato ? true : filtroContrato === 'sin' ? !e.TipoContrato : e.TipoContrato === filtroContrato))
      .sort(comparar(orden))
  }, [empleados, filtro, busqueda, filtroIngreso, filtroContrato, orden])
  // Catálogo de contratos: cuántos activos hay de cada tipo.
  const porContrato = (tipo: TipoContrato | 'sin') =>
    empleados.filter((e) => e.Activo && (tipo === 'sin' ? !e.TipoContrato : e.TipoContrato === tipo)).length

  // Años en los que ingresó alguien (del más reciente al más antiguo), para el filtro "Ingresó".
  const aniosDeIngreso = useMemo(
    () => [...new Set(empleados.flatMap((e) => (e.Ingreso ? [e.Ingreso.slice(0, 4)] : [])))].sort().reverse(),
    [empleados],
  )
  const haySinFecha = empleados.some((e) => !e.Ingreso)

  // Con transición: si al darlo de baja sale del filtro actual, las demás filas suben suavemente.
  const reemplazar = (actualizado: Empleado) =>
    conTransicion(() => setEmpleados((lista) => lista.map((e) => (e.Uuid === actualizado.Uuid ? actualizado : e))))

  return (
    <div className="flex flex-col gap-4">
      <EncabezadoPagina
        icono={UserCogIcon}
        titulo="Trabajadores"
        acciones={
          <>
            {(puedeGestionar || puedeEditar) && (
              <GestionAreas
                areas={areas}
                onAgregada={agregarArea}
                onQuitada={(id) => setCatalogoAreas((lista) => lista.filter((a) => a.id !== id))}
                onRenombrada={({ id, Nombre, anterior }) => {
                  const clave = (nombre: string | null) => (nombre ?? '').replace(/\s+/g, ' ').trim().toLowerCase()
                  setCatalogoAreas((lista) =>
                    lista.map((a) => (a.id === id ? { ...a, Nombre } : a)).sort((a, b) => a.Nombre.localeCompare(b.Nombre, 'es')),
                  )
                  setEmpleados((lista) => lista.map((e) => (clave(e.Area) === clave(anterior) ? { ...e, Area: Nombre } : e)))
                }}
              />
            )}
            <SiPuede accion="gestionar" recurso="Empleado">
              <FormularioTrabajador
                areas={areas}
                onAreaCreada={agregarArea}
                onCreado={(nuevo) => setEmpleados((lista) => [...lista, nuevo])}
              />
            </SiPuede>
          </>
        }
      />

      <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative sm:w-64">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Buscar por nombre o PIN"
              className="h-8 pl-8 text-[0.8125rem]"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <label className="relative flex items-center">
              <span className="sr-only">Ordenar por</span>
              <ArrowDownUpIcon className="pointer-events-none absolute left-2.5 size-3.5 text-muted-foreground" />
              <select
                title="Ordenar por"
                className={cn(CLASES_SELECT, 'w-full pl-8')}
                value={orden}
                onChange={(e) => {
                  // Se lee ya: dentro de la transición (que corre después) el selector ya volvió a su valor anterior.
                  const valor = e.target.value as Orden
                  conTransicion(() => setOrden(valor))
                }}
              >
                {ORDENES.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.nombre}
                  </option>
                ))}
              </select>
            </label>
            <label className="relative flex items-center">
              <span className="sr-only">Fecha de ingreso</span>
              <CalendarDaysIcon className="pointer-events-none absolute left-2.5 size-3.5 text-muted-foreground" />
              <select
                title="Cuándo ingresó"
                className={cn(CLASES_SELECT, 'w-full pl-8', filtroIngreso && 'border-primary/50 text-primary')}
                value={filtroIngreso}
                onChange={(e) => {
                  const valor = e.target.value
                  conTransicion(() => setFiltroIngreso(valor))
                }}
              >
                <option value="">Ingresó: cualquier fecha</option>
                <option value="mes">Ingresó este mes</option>
                {aniosDeIngreso.map((anio) => (
                  <option key={anio} value={anio}>
                    Ingresó en {anio}
                  </option>
                ))}
                {haySinFecha && <option value="sin">Sin fecha de ingreso</option>}
              </select>
            </label>
            <label className="relative col-span-2 flex items-center sm:col-span-1">
              <span className="sr-only">Tipo de contrato</span>
              <FileSignatureIcon className="pointer-events-none absolute left-2.5 size-3.5 text-muted-foreground" />
              <select
                title="Tipo de contrato"
                className={cn(CLASES_SELECT, 'w-full pl-8', filtroContrato && 'border-primary/50 text-primary')}
                value={filtroContrato}
                onChange={(e) => {
                  const valor = e.target.value as TipoContrato | 'sin' | ''
                  conTransicion(() => setFiltroContrato(valor))
                }}
              >
                <option value="">Contrato: todos</option>
                {CONTRATOS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre} ({porContrato(c.id)})
                  </option>
                ))}
                <option value="sin">Sin registrar ({porContrato('sin')})</option>
              </select>
            </label>
          </div>
        </div>
        <Segmentos
          etiqueta="Filtrar"
          opciones={FILTROS.map((f) => ({
            ...f,
            nombre: cargando
              ? f.nombre
              : `${f.nombre} ${f.id === 'activos' ? activos : f.id === 'bajas' ? empleados.length - activos : empleados.length}`,
          }))}
          valor={filtro}
          onCambio={(valor) => conTransicion(() => setFiltro(valor))}
          className="w-full sm:w-fit"
        />
      </div>

      {cargando ? (
        <div className="space-y-2 rounded-lg border bg-card p-3">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : error ? (
        <ErrorDeCarga mensaje={error} que="la lista de trabajadores" />
      ) : visibles.length === 0 ? (
        <div className={cn('flex flex-col items-center gap-2 rounded-lg border border-dashed px-6 py-12 text-center', ENTRADA)}>
          <UsersIcon className="size-5 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">No hay trabajadores con ese filtro.</p>
          {(busqueda || filtroIngreso) && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setBusqueda('')
                setFiltroIngreso('')
              }}
            >
              Quitar filtros
            </Button>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border bg-card">
          <div className="hidden h-8 items-center gap-3 border-b bg-muted/40 px-3 text-xs text-muted-foreground md:flex">
            <span className="flex-1 pl-9">Nombre</span>
            <span className="w-36">Área</span>
            <span className="hidden w-28 lg:block">Ingreso</span>
            <span className="hidden w-16 lg:block">PIN</span>
            <span className="w-40">Hoy</span>
            <span className="w-[7.5rem]" />
          </div>
          <ul className="divide-y">
            {visibles.map((e, i) => (
              <FilaTrabajador
                key={e.Uuid}
                empleado={e}
                posicion={i}
                areas={areas}
                onAreaCreada={agregarArea}
                onCambio={reemplazar}
                hoy={hoyPorEmpleado.get(e.Uuid)}
              />
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

export default TrabajadoresPage
