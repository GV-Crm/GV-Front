import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import {
    ArrowLeftIcon,
    BandageIcon,
    CalendarCheckIcon,
    CalendarDaysIcon,
    ChartPieIcon,
    ChevronDownIcon,
    ChevronLeftIcon,
    ChevronRightIcon,
    ClockIcon,
    PaletteIcon,
    PalmtreeIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { SiPuede } from '@/auth/SiPuede'
import Desplegable from '@/components/Desplegable'
import ErrorDeCarga from '@/components/ErrorDeCarga'
import { ErrorApi } from '@/lib/api'
import Segmentos from '@/components/Segmentos'
import { useMediaQuery } from '@/hooks/use-media-query'
import { ENTRADA, retrasoEscalonado } from '@/lib/animaciones'
import EncabezadoPagina from '@/components/EncabezadoPagina'
import { getCalendario, getDetalles } from './api'
import type { DiaCalendario, EmpleadoDetalle, HorarioDia, PeriodoIncapacidad, PeriodoVacaciones } from './types'
import CalendarioMensual from './CalendarioMensual'
import DetalleDia from './DetalleDia'
import DescargarReporte from './DescargarReporte'
import ChecadasManuales from './ChecadasManuales'
import HorasTrabajadas from './HorasTrabajadas'
import HorarioTrabajador from './HorarioTrabajador'
import IncapacidadEmpleado from './IncapacidadEmpleado'
import JustificarFalta from './JustificarFalta'
import PermisoSalida from './PermisoSalida'
import ResumenEmpleado from './ResumenEmpleado'
import VacacionesEmpleado from './VacacionesEmpleado'
import { EstatusBadge } from './componentes'
import Avatar from '@/components/Avatar'
import Ayuda from '@/components/Ayuda'
import { ESTADOS, ESTADOS_JUSTIFICABLES, ORDEN_ESTADOS } from './estados'
import { claveFecha, fechaDesdeClave, vacacionProgramada } from './formatHora'
import { Button } from '@/components/ui/button'
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from '@/components/ui/drawer'
import { Skeleton } from '@/components/ui/skeleton'

type Vista = 'calendario' | 'horas' | 'resumen' | 'vacaciones' | 'incapacidad'

const VISTAS = [
    { id: 'calendario', nombre: 'Calendario', icono: CalendarDaysIcon },
    { id: 'horas', nombre: 'Horas', icono: ClockIcon },
    { id: 'resumen', nombre: 'Resumen', icono: ChartPieIcon },
    { id: 'vacaciones', nombre: 'Vacaciones', icono: PalmtreeIcon },
    { id: 'incapacidad', nombre: 'Incapacidad', icono: BandageIcon },
] as const

/** Las pestañas que no dependen del mes: ahí no se muestra el selector de mes. */
const VISTAS_SIN_MES: Vista[] = ['vacaciones', 'incapacidad']

/** Sin fecha de ingreso, el selector de mes muestra hasta este número de meses atrás. */
const MESES_ATRAS_SIN_INGRESO = 24

/** Los meses que se pueden elegir, del más reciente al más antiguo: "Octubre 2026", "Septiembre 2026"… */
function mesesParaElegir(desde: Date, hasta: Date) {
    const meses: { clave: string; nombre: string }[] = []
    for (let m = hasta; m >= desde; m = sumarMeses(m, -1)) {
        const nombre = format(m, 'LLLL yyyy', { locale: es })
        meses.push({ clave: claveFecha(m), nombre: nombre.charAt(0).toUpperCase() + nombre.slice(1) })
    }
    return meses
}

function inicioDeMes(fecha: Date) {
    return new Date(fecha.getFullYear(), fecha.getMonth(), 1)
}

function sumarMeses(mes: Date, meses: number) {
    return new Date(mes.getFullYear(), mes.getMonth() + meses, 1)
}

/** Qué significa cada color del calendario, con cuántos días hubo de cada uno en el mes. */
function Leyenda({ dias, className }: { dias: DiaCalendario[]; className?: string }) {
    return (
        <Desplegable
            titulo="¿Qué significa cada color?"
            icono={PaletteIcon}
            resumen={
                <span className="flex gap-1.5 pt-1">
                    {ORDEN_ESTADOS.map((estado) => {
                        const { icono: Icono, texto } = ESTADOS[estado]
                        return <Icono key={estado} className={cn('size-3.5', texto)} />
                    })}
                </span>
            }
            className={className}
        >
            <ul className="space-y-2.5">
                {ORDEN_ESTADOS.map((estado) => {
                    const estilo = ESTADOS[estado]
                    return (
                        <li key={estado} className="flex items-start gap-2.5 text-sm">
                            <span className={cn('flex size-6 shrink-0 items-center justify-center rounded-md', estilo.badge)}>
                                <estilo.icono className="size-3.5" />
                            </span>
                            <span className="min-w-0 flex-1">
                                <span className="flex items-center justify-between gap-2 font-medium">
                                    {estilo.etiqueta}
                                    <span className="text-xs font-normal text-muted-foreground tabular-nums">
                                        {dias.filter((d) => d.estado === estado).length} días
                                    </span>
                                </span>
                                <span className="block text-xs text-muted-foreground">{estilo.descripcion}</span>
                            </span>
                        </li>
                    )
                })}
            </ul>
        </Desplegable>
    )
}

type MesCargado =
    | {
          mes: string
          hoy: string
          dias: Map<string, DiaCalendario>
          vacaciones: PeriodoVacaciones[]
          incapacidades: PeriodoIncapacidad[]
      }
    | { mes: string; error: true }

/** Hasta cuántos meses adelante se puede ver el calendario (para las vacaciones programadas). */
const MESES_A_FUTURO = 12

function AsistenciaDetalle() {
    const { uuid } = useParams()
    const esEscritorio = useMediaQuery('(min-width: 1024px)')

    const [empleado, setEmpleado] = useState<EmpleadoDetalle | null>(null)
    const [loading, setLoading] = useState(true)
    // Mensaje si el empleado no cargó por una falla (no porque no exista).
    const [errorEmpleado, setErrorEmpleado] = useState<string | null>(null)
    const [vista, setVista] = useState<Vista>('calendario')
    const [mes, setMes] = useState(() => inicioDeMes(new Date()))
    // Hacia dónde se movió el último cambio de mes (null = recién abierto).
    const [direccion, setDireccion] = useState<'derecha' | 'izquierda' | null>(null)
    const [mesCargado, setMesCargado] = useState<MesCargado | null>(null)
    const [seleccionado, setSeleccionado] = useState<string | null>(() => claveFecha(new Date()))
    const [detalleAbierto, setDetalleAbierto] = useState(false)
    // Se incrementa tras justificar una falta o registrar vacaciones para volver a pedir los datos.
    const [version, setVersion] = useState(0)
    // Solo vuelve a pedir el calendario (permiso de salida, actualización automática): no reinicia las otras pestañas.
    const [refresco, setRefresco] = useState(0)
    // Su horario de hoy (viene con el calendario), para el resumen del encabezado.
    const [horarioSemanal, setHorarioSemanal] = useState<HorarioDia[] | undefined>(undefined)

    useEffect(() => {
        if (!uuid) return
        getDetalles(uuid)
            .then((data) => {
                setEmpleado(data)
                setErrorEmpleado(null)
            })
            .catch((err) => {
                console.error('Error al obtener el empleado:', err)
                // Un 404 es "no existe"; cualquier otra falla se puede reintentar.
                if (!(err instanceof ErrorApi && err.status === 404)) setErrorEmpleado(err instanceof Error ? err.message : String(err))
            })
            .finally(() => setLoading(false))
    }, [uuid, version])

    const claveMes = claveFecha(mes)

    useEffect(() => {
        if (!uuid) return
        let vigente = true
        const hasta = claveFecha(new Date(mes.getFullYear(), mes.getMonth() + 1, 0))

        getCalendario({ uuid, desde: claveMes, hasta })
            .then((c) => {
                if (!vigente) return
                setHorarioSemanal(c.empleados[0]?.horarioSemanal)
                const dias = new Map((c.empleados[0]?.dias ?? []).map((d) => [d.fecha, d]))
                setMesCargado({
                    mes: claveMes,
                    hoy: c.hoy,
                    dias,
                    vacaciones: c.empleados[0]?.vacaciones ?? [],
                    incapacidades: c.empleados[0]?.incapacidades ?? [],
                })
            })
            .catch((err) => {
                console.error('Error al obtener el calendario:', err)
                if (vigente) setMesCargado({ mes: claveMes, error: true })
            })
        return () => {
            vigente = false
        }
    }, [uuid, mes, claveMes, version, refresco])

    // Al recargar el mismo mes (tras justificar) se siguen mostrando los datos anteriores, sin parpadeo.
    const cargandoMes = mesCargado?.mes !== claveMes
    const datosMes = !cargandoMes && mesCargado && !('error' in mesCargado) ? mesCargado : null
    const dias = useMemo(() => datosMes?.dias ?? new Map<string, DiaCalendario>(), [datosMes])
    const listaDias = useMemo(() => [...dias.values()], [dias])

    const mesActual = inicioDeMes(new Date())
    const mesIngreso = empleado?.Ingreso ? inicioDeMes(fechaDesdeClave(empleado.Ingreso)) : null
    const puedeRetroceder = !mesIngreso || mes > mesIngreso
    // Los meses futuros solo muestran las vacaciones programadas.
    const puedeAvanzar = mes < sumarMeses(mesActual, MESES_A_FUTURO)
    const vacacionesDelMes = datosMes?.vacaciones ?? []
    const incapacidadesDelMes = datosMes?.incapacidades ?? []
    const hoyClave = datosMes?.hoy ?? claveFecha(new Date())

    // Con un permiso de salida abierto hoy, se vuelve a pedir cada 15 s para que su checada aparezca sola.
    const permisoActivo = dias.get(hoyClave)?.permisoSalida?.situacion === 'activo'
    useEffect(() => {
        if (!permisoActivo) return
        const intervalo = setInterval(() => setRefresco((v) => v + 1), 15_000)
        return () => clearInterval(intervalo)
    }, [permisoActivo])

    const irAMes = (nuevo: Date) => {
        // El calendario entra desde el lado hacia el que se navega.
        setDireccion(nuevo > mes ? 'derecha' : 'izquierda')
        setMes(nuevo)
        setSeleccionado(null)
    }

    const seleccionar = (fecha: string) => {
        setSeleccionado(fecha)
        if (!esEscritorio) setDetalleAbierto(true)
    }

    if (loading)
        return (
            <div className="space-y-3">
                <Skeleton className="h-16 w-full rounded-xl" />
                <Skeleton className="h-9 w-64" />
                <Skeleton className="h-96 w-full rounded-xl" />
            </div>
        )
    if (!empleado && errorEmpleado)
        return (
            <div className="space-y-4">
                <Button variant="ghost" size="sm" nativeButton={false} render={<Link to="/asistencias" />}>
                    <ArrowLeftIcon data-icon="inline-start" />
                    Regresar
                </Button>
                <ErrorDeCarga mensaje={errorEmpleado} que="los datos del empleado" />
            </div>
        )
    if (!empleado || !uuid)
        return (
            <div className="space-y-4">
                <Button variant="ghost" size="sm" nativeButton={false} render={<Link to="/asistencias" />}>
                    <ArrowLeftIcon data-icon="inline-start" />
                    Regresar
                </Button>
                <div className="rounded-lg border border-dashed px-6 py-16 text-center">
                    <p className="font-medium">No encontramos a este empleado</p>
                    <p className="text-muted-foreground mt-1 text-sm">Regresa a la lista y elige otro empleado.</p>
                </div>
            </div>
        )

    const diaSeleccionado = seleccionado ? dias.get(seleccionado) : undefined
    const detalle = (
        <DetalleDia
            // La clave hace que la animación de entrada se repita al elegir otro día.
            key={seleccionado ?? 'ninguno'}
            fecha={seleccionado}
            dia={diaSeleccionado}
            programada={seleccionado && !diaSeleccionado ? vacacionProgramada(vacacionesDelMes, seleccionado, hoyClave) : null}
            checadasManuales={
                diaSeleccionado && (
                    <ChecadasManuales
                        key={diaSeleccionado.fecha}
                        uuid={uuid}
                        dia={diaSeleccionado}
                        hoy={hoyClave}
                        onCambio={() => setRefresco((v) => v + 1)}
                    />
                )
            }
            incapacidadProgramada={
                seleccionado && !diaSeleccionado ? vacacionProgramada(incapacidadesDelMes, seleccionado, hoyClave) : null
            }
            accion={
                diaSeleccionado && ESTADOS_JUSTIFICABLES.includes(diaSeleccionado.estado) ? (
                    <SiPuede accion="justificar" recurso="Falta">
                        <JustificarFalta
                            key={diaSeleccionado.fecha}
                            uuid={uuid}
                            dia={diaSeleccionado}
                            onCambio={() => setVersion((v) => v + 1)}
                        />
                    </SiPuede>
                ) : diaSeleccionado?.fecha === hoyClave ? (
                    // Solo hoy, si ya llegó y no ha salido (o si tiene un permiso abierto).
                    <PermisoSalida uuid={uuid} dia={diaSeleccionado} onCambio={() => setRefresco((v) => v + 1)} />
                ) : undefined
            }
        />
    )

    return (
        <div className="flex flex-col gap-5">
            <EncabezadoPagina
                icono={CalendarCheckIcon}
                padre={{ titulo: 'Asistencias', ruta: '/asistencias' }}
                titulo={empleado.Nombre}
                acciones={
                    <DescargarReporte
                        titulo={`Reporte mensual de asistencias · ${empleado.Nombre}`}
                        archivo={`asistencias-${empleado.Nombre}`}
                        uuid={empleado.Uuid}
                    />
                }
            />

            {/* Ficha del trabajador: sin caja, como el encabezado de un contacto en un CRM. */}
            <section className={cn('flex flex-wrap items-center gap-x-4 gap-y-3', ENTRADA)}>
                <Avatar nombre={empleado.Nombre} foto={empleado.Foto} className="size-11 text-base" />
                <div className="min-w-0 flex-1">
                    {/* Solo el nombre; el área y la fecha de ingreso quedan en el (i). */}
                    <div className="flex items-center gap-1.5">
                        <h2 className="truncate text-lg font-semibold">{empleado.Nombre}</h2>
                        <Ayuda etiqueta="Área e ingreso">
                            {empleado.Area?.trim() || 'Sin área'}
                            {empleado.Ingreso &&
                                ` · Ingresó el ${format(fechaDesdeClave(empleado.Ingreso), "d 'de' MMMM 'de' yyyy", { locale: es })}`}
                        </Ayuda>
                        {!empleado.Activo && <EstatusBadge activo={false} />}
                    </div>
                </div>
                <div className="min-w-0">
                    <HorarioTrabajador
                        uuid={empleado.Uuid}
                        nombre={empleado.Nombre}
                        ingreso={empleado.Ingreso}
                        horarioSemanal={horarioSemanal}
                        variante="icono"
                        onCambio={() => setVersion((v) => v + 1)}
                    />
                </div>
            </section>

            {/* En el celular: las pestañas ocupan todo el ancho y el mes va en su propia fila. */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <Segmentos
                    etiqueta="Vista"
                    opciones={VISTAS}
                    valor={vista}
                    onCambio={setVista}
                    compactoEnMovil
                    className="w-full sm:w-fit"
                />

                {/* Las vacaciones y las incapacidades no dependen del mes: ahí no se muestra el selector. */}
                <div
                    className={cn(
                        'flex items-center gap-1 rounded-lg border bg-card p-0.5 sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none',
                        VISTAS_SIN_MES.includes(vista) && 'hidden',
                    )}
                >
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Mes anterior"
                        title="Mes anterior"
                        disabled={!puedeRetroceder}
                        onClick={() => irAMes(sumarMeses(mes, -1))}
                    >
                        <ChevronLeftIcon />
                    </Button>
                    {/* El nombre del mes es un selector: se puede saltar directo a cualquier mes. */}
                    <label className="relative flex flex-1 items-center sm:min-w-40">
                        <span className="sr-only">Elegir mes</span>
                        <select
                            key={claveMes}
                            title="Elegir mes"
                            value={claveMes}
                            onChange={(e) => irAMes(fechaDesdeClave(e.target.value))}
                            className={cn(
                                'h-8 w-full cursor-pointer appearance-none rounded-md bg-transparent px-6 text-center text-sm font-semibold outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50',
                                ENTRADA,
                            )}
                        >
                            {mesesParaElegir(
                                mesIngreso ?? sumarMeses(mesActual, -MESES_ATRAS_SIN_INGRESO),
                                sumarMeses(mesActual, MESES_A_FUTURO),
                            ).map((m) => (
                                <option key={m.clave} value={m.clave}>
                                    {m.nombre}
                                </option>
                            ))}
                        </select>
                        <ChevronDownIcon className="pointer-events-none absolute right-1.5 size-3.5 text-muted-foreground" />
                    </label>
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Mes siguiente"
                        title="Mes siguiente"
                        disabled={!puedeAvanzar}
                        onClick={() => irAMes(sumarMeses(mes, 1))}
                    >
                        <ChevronRightIcon />
                    </Button>
                    <Button
                        variant="outline"
                        size="sm"
                        title="Ir al mes actual"
                        disabled={claveMes === claveFecha(mesActual)}
                        onClick={() => {
                            setDireccion(mesActual > mes ? 'derecha' : 'izquierda')
                            setMes(mesActual)
                            setSeleccionado(claveFecha(new Date()))
                        }}
                    >
                        <CalendarCheckIcon data-icon="inline-start" />
                        Hoy
                    </Button>
                </div>
            </div>

            {vista === 'vacaciones' ? (
                <VacacionesEmpleado key={version} uuid={uuid} onCambio={() => setVersion((v) => v + 1)} />
            ) : vista === 'incapacidad' ? (
                <IncapacidadEmpleado uuid={uuid} onCambio={() => setRefresco((v) => v + 1)} />
            ) : mesCargado && 'error' in mesCargado && !cargandoMes ? (
                <ErrorDeCarga
                    mensaje="Revisa tu conexión e inténtalo de nuevo."
                    que="este mes"
                    onRecargar={() => setRefresco((v) => v + 1)}
                />
            ) : vista === 'horas' ? (
                <HorasTrabajadas mes={mes} dias={listaDias} cargando={cargandoMes} />
            ) : vista === 'resumen' ? (
                <ResumenEmpleado mes={mes} dias={listaDias} cargando={cargandoMes} asistencias={empleado.Asistencias} />
            ) : (
                <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_18rem] xl:grid-cols-[minmax(0,1fr)_20rem]">
                    <div className="space-y-3">
                        <section className={cn('rounded-lg border bg-card p-2 sm:p-3', ENTRADA)}>
                            <CalendarioMensual
                                key={claveMes}
                                direccion={direccion}
                                mes={mes}
                                dias={dias}
                                hoy={hoyClave}
                                vacaciones={vacacionesDelMes}
                                incapacidades={incapacidadesDelMes}
                                seleccionado={seleccionado}
                                onSeleccionar={seleccionar}
                                cargando={cargandoMes}
                            />
                        </section>
                        {!esEscritorio && <Leyenda dias={listaDias} />}
                    </div>

                    {esEscritorio && (
                        <aside
                            style={retrasoEscalonado(2)}
                            className={cn('sticky top-15 space-y-4 rounded-lg border bg-card p-4', ENTRADA)}
                        >
                            <h2 className="text-[0.8125rem] font-medium text-muted-foreground">Detalle del día</h2>
                            {detalle}
                            <Leyenda dias={listaDias} className="shadow-none" />
                        </aside>
                    )}
                </div>
            )}

            {!esEscritorio && (
                <Drawer open={detalleAbierto} onOpenChange={setDetalleAbierto}>
                    <DrawerContent>
                        <DrawerHeader>
                            <DrawerTitle>Detalle del día</DrawerTitle>
                        </DrawerHeader>
                        <div className="overflow-y-auto px-4 pb-6">{detalle}</div>
                    </DrawerContent>
                </Drawer>
            )}
        </div>
    )
}

export default AsistenciaDetalle
