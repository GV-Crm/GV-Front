import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { CalendarCheck, LayoutGridIcon, TableIcon } from 'lucide-react'
import { useCalendarioHoy, useEmpleados } from './consultas'
import DescargarReporte from './DescargarReporte'
import PanelDeHoy from './PanelDeHoy'
import TablaEmpleados from './TablaEmpleados'
import Ayuda from '@/components/Ayuda'
import EncabezadoPagina from '@/components/EncabezadoPagina'
import Segmentos from '@/components/Segmentos'

type FormaDeVer = 'grupos' | 'tabla'

const FORMAS_DE_VER = [
    { id: 'grupos', nombre: 'Por situación', icono: LayoutGridIcon },
    { id: 'tabla', nombre: 'Tabla de empleados', icono: TableIcon },
] as const

const CLAVE_VISTA = 'gv:asistencias:vista'

function AsistenciasHome() {
    const { empleados, cargando: loading, error: errorEmpleados, recargar: reintentar } = useEmpleados()
    const error = Boolean(errorEmpleados)
    // Calendario de hoy de los trabajadores activos (para el panel y el estado de cada uno en la lista).
    // Mientras alguien tenga un permiso de salida abierto, se vuelve a pedir cada 15 s
    // para que su checada aparezca sola como "Salió con permiso".
    // Es complementario: si falla, la lista se muestra igual, solo sin el panel de hoy.
    const [hayPermisoActivo, setHayPermisoActivo] = useState(false)
    const { datos: calendarioHoy, recargar: pedirHoy } = useCalendarioHoy({ refrescarCada: hayPermisoActivo ? 15_000 : false })
    const hoy = calendarioHoy?.empleados ?? null
    const conPermiso = Boolean(hoy?.some((e) => e.dias[0]?.permisoSalida?.situacion === 'activo'))
    if (conPermiso !== hayPermisoActivo) setHayPermisoActivo(conPermiso)
    const [vista, setVista] = useState<FormaDeVer>(() => (localStorage.getItem(CLAVE_VISTA) === 'tabla' ? 'tabla' : 'grupos'))
    const cambiarVista = (v: FormaDeVer) => {
        localStorage.setItem(CLAVE_VISTA, v)
        setVista(v)
    }

    const diaDeHoy = useMemo(() => (hoy ? new Map(hoy.flatMap((e) => (e.dias[0] ? [[e.Uuid, e.dias[0]] as const] : []))) : null), [hoy])

    // Sin el estado de hoy no hay tarjetas que mostrar: se ve la tabla.
    const verTabla = vista === 'tabla' || !hoy

    const tabla = (
        <TablaEmpleados empleados={empleados} diaDeHoy={diaDeHoy} loading={loading} error={error} onReintentar={reintentar} />
    )

    return (
        <div className="flex flex-1 flex-col gap-8">
            <EncabezadoPagina
                icono={CalendarCheck}
                titulo="Asistencias"
                acciones={<DescargarReporte titulo="Reporte mensual de asistencias" archivo="asistencias" />}
            />

            <section className="space-y-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <h2 className="flex items-center gap-1.5 text-sm font-semibold">
                        <span className="first-letter:uppercase">Hoy, {format(new Date(), "EEEE d 'de' MMMM", { locale: es })}</span>
                        <Ayuda>
                            Cómo va el día de los trabajadores activos: quién llegó, quién llegó tarde (más de 15 min después de su
                            hora de entrada), quién faltó (sin registros, o más de 30 min tarde) y quién no ha llegado. Se actualiza al abrir esta
                            pantalla. Toca a alguien para ver su calendario. Puedes verlo por situación o como tabla de empleados.
                        </Ayuda>
                    </h2>
                    {/* Cómo prefiere ver el día; se recuerda en este equipo. */}
                    <Segmentos etiqueta="Cómo ver el día" opciones={FORMAS_DE_VER} valor={vista} onCambio={cambiarVista} className="w-full sm:w-fit" />
                </div>

                {hoy ? (
                    <PanelDeHoy empleados={hoy} onCambio={pedirHoy} grupos={!verTabla}>
                        {tabla}
                    </PanelDeHoy>
                ) : (
                    tabla
                )}
            </section>
        </div>
    )
}

export default AsistenciasHome
