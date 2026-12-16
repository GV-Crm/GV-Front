import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import {
  AlarmClockIcon,
  ChartPieIcon,
  CircleCheckIcon,
  CircleXIcon,
  FileCheckIcon,
  HistoryIcon,
  TimerIcon,
  TrendingUpIcon,
  TriangleAlertIcon,
  type LucideIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { ESTADOS, ORDEN_ESTADOS } from './estados'
import { formatDuracion, horasExtraCompletas } from './formatHora'
import FaltasPorMes from './FaltasPorMes'
import type { DiaCalendario, EmpleadoDetalle } from './types'
import Ayuda from '@/components/Ayuda'
import Cifra from '@/components/Cifra'
import { COLOR_SECCION } from '@/lib/colores-seccion'
import Desplegable from '@/components/Desplegable'
import MetricasDesplegables from '@/components/MetricasDesplegables'
import { ENTRADA, retrasoEscalonado } from '@/lib/animaciones'
import { Skeleton } from '@/components/ui/skeleton'

type Kpi = { titulo: string; valor: string; detalle: string; icono: LucideIcon; color: string }

function TarjetaKpi({ titulo, valor, detalle, icono: Icono, color, posicion }: Kpi & { posicion: number }) {
  return (
    <div title={detalle} style={retrasoEscalonado(posicion)} className={cn('flex flex-col gap-1 bg-card px-4 py-3', ENTRADA)}>
      <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
        <Icono className={cn('size-3.5 shrink-0', color)} />
        {titulo}
      </p>
      <Cifra valor={valor} className="text-2xl font-semibold" />
    </div>
  )
}

function kpisDelMes(dias: DiaCalendario[]): Kpi[] {
  const cuenta = (estado: DiaCalendario['estado']) => dias.filter((d) => d.estado === estado).length
  const asistencias = cuenta('asistio') + cuenta('retardo') + cuenta('permiso')
  const incompletos = cuenta('sin_salida') + cuenta('sin_entrada')
  const faltas = cuenta('falta')
  const evaluados = asistencias + incompletos + faltas
  const porcentaje = evaluados ? Math.round(((asistencias + incompletos) / evaluados) * 100) : null
  // Un retardo que llegó a falta (después de las 8:30) ya se cuenta como falta.
  const retardos = dias.filter((d) => d.retardo && d.estado !== 'falta' && d.estado !== 'justificada').length
  // Solo cuentan las horas extra completas de cada día.
  const minutosExtra = dias.reduce((total, d) => total + horasExtraCompletas(d.minutosExtra) * 60, 0)
  const diasConExtra = dias.filter((d) => horasExtraCompletas(d.minutosExtra) > 0).length

  return [
    {
      titulo: 'Asistencias',
      valor: String(asistencias),
      detalle: 'Con entrada y salida (incluye retardos)',
      icono: CircleCheckIcon,
      color: 'text-muted-foreground',
    },
    {
      titulo: 'Retardos',
      valor: String(retardos),
      detalle: 'Llegó más de 15 min tarde (y menos de 30)',
      icono: AlarmClockIcon,
      color: 'text-muted-foreground',
    },
    {
      titulo: 'Horas extra',
      valor: formatDuracion(minutosExtra),
      detalle: `Horas completas · ${diasConExtra} ${diasConExtra === 1 ? 'día' : 'días'} con 1 h o más`,
      icono: TimerIcon,
      color: 'text-muted-foreground',
    },
    {
      titulo: 'Faltas',
      valor: String(faltas),
      detalle: 'Sin justificar',
      icono: CircleXIcon,
      color: 'text-muted-foreground',
    },
    {
      titulo: 'Justificadas',
      valor: String(cuenta('justificada')),
      detalle: 'Faltas con justificación',
      icono: FileCheckIcon,
      color: 'text-muted-foreground',
    },
    {
      titulo: 'Por completar',
      valor: String(incompletos),
      detalle: 'Falta entrada o salida',
      icono: TriangleAlertIcon,
      color: 'text-muted-foreground',
    },
    {
      titulo: 'Asistencia',
      valor: porcentaje === null ? '—' : `${porcentaje}%`,
      // Las faltas justificadas no cuentan en contra.
      detalle: `${asistencias + incompletos} de ${evaluados} días laborales`,
      icono: TrendingUpIcon,
      color: 'text-muted-foreground',
    },
  ]
}

function Distribucion({ dias }: { dias: DiaCalendario[] }) {
  const conteo = ORDEN_ESTADOS.map((estado) => ({ estado, total: dias.filter((d) => d.estado === estado).length }))
  const total = dias.length

  return (
    <div className="space-y-4">
      <div className="bandas-crecen flex h-3 overflow-hidden rounded-full bg-muted">
        {conteo
          .filter((c) => c.total > 0)
          .map((c) => (
            <div
              key={c.estado}
              // La barra completa crece de izquierda a derecha (clase bandas-crecen).
              className={ESTADOS[c.estado].punto}
              style={{ width: `${(c.total / total) * 100}%` }}
              title={`${ESTADOS[c.estado].etiqueta}: ${c.total}`}
            />
          ))}
      </div>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        {conteo.map(({ estado, total: n }) => (
          <li key={estado} className={cn('flex items-center gap-2', n === 0 && 'text-muted-foreground')}>
            {(() => {
              const { icono: Icono, texto } = ESTADOS[estado]
              return <Icono className={cn('size-3.5 shrink-0', n === 0 ? 'text-muted-foreground/60' : texto)} />
            })()}
            <span className="truncate">{ESTADOS[estado].etiqueta}</span>
            <span className="ml-auto font-medium tabular-nums">{n}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

type Props = { mes: Date; dias: DiaCalendario[]; cargando: boolean; asistencias: EmpleadoDetalle['Asistencias'] }

function ResumenEmpleado({ mes, dias, cargando, asistencias }: Props) {
  const kpis = kpisDelMes(dias)
  const nombreMes = format(mes, 'LLLL yyyy', { locale: es })

  return (
    <div className="space-y-4">
      <MetricasDesplegables
        id="resumen-empleado"
        titulo="Métricas del mes"
        resumen={[
          { titulo: 'Asistencia', etiqueta: 'de asistencia' },
          { titulo: 'Faltas', etiqueta: 'faltas', estado: 'falta' as const },
          { titulo: 'Retardos', etiqueta: 'retardos', estado: 'retardo' as const },
          { titulo: 'Horas extra', etiqueta: 'de tiempo extra', estado: 'permiso' as const },
        ].map(({ titulo, etiqueta, estado }) => {
          const kpi = kpis.find((k) => k.titulo === titulo)!
          // Sin minutos extra el valor es "0 min": se trata como cero para dejarlo gris.
          const valor = cargando ? '—' : kpi.valor === '0 min' ? 0 : kpi.valor
          return estado ? { valor, etiqueta, icono: kpi.icono, tono: ESTADOS[estado].badge } : { valor, etiqueta }
        })}
      >
        <section className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-4 lg:grid-cols-7">
          {kpis.map((kpi, i) =>
            cargando ? (
              <Skeleton key={kpi.titulo} className="h-16 rounded-none" />
            ) : (
              <TarjetaKpi key={kpi.titulo} posicion={i} {...kpi} />
            ),
          )}
        </section>
      </MetricasDesplegables>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section style={retrasoEscalonado(3)} className={cn('rounded-lg border bg-card p-4', ENTRADA)}>
          <h2 className="mb-4 flex items-center gap-2 text-base font-semibold">
            <ChartPieIcon className={cn('size-4', COLOR_SECCION.indicadores.texto)} />
            <span className="first-letter:uppercase">Distribución de {nombreMes}</span>
            <Ayuda>Cuántos días del mes fueron de cada tipo. La barra de colores muestra la proporción.</Ayuda>
          </h2>
          {cargando ? <Skeleton className="h-24" /> : <Distribucion dias={dias} />}
        </section>

        {/* En el celular el historial queda plegado para no hacer la página tan larga. */}
        <Desplegable titulo="Historial de faltas por mes" icono={HistoryIcon} resumen="Toca para ver mes por mes" soloEnMovil>
          <section style={retrasoEscalonado(4)} className={cn('rounded-xl border-0 bg-card sm:border sm:p-4', ENTRADA)}>
            <h2 className="mb-4 hidden items-center gap-2 text-base font-semibold sm:flex">
              <HistoryIcon className={cn('size-4', COLOR_SECCION.indicadores.texto)} />
              Historial de faltas por mes
              <Ayuda>Faltas sin justificar y justificadas de cada mes, desde su primer registro hasta hoy.</Ayuda>
            </h2>
            <FaltasPorMes asistencias={asistencias} />
          </section>
        </Desplegable>
      </div>
    </div>
  )
}

export default ResumenEmpleado
