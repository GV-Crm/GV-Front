import { Fragment, useState } from 'react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import {
  CalendarCheckIcon,
  CalendarDaysIcon,
  CalendarRangeIcon,
  ClockIcon,
  GaugeIcon,
  TimerIcon,
  type LucideIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { EstadoBadge } from './componentes'
import { fechaDesdeClave, formatDuracion, formatHora, formatHorasMinutos } from './formatHora'
import ResumenSemanal from './ResumenSemanal'
import { agruparPorSemana, rangoCorto, semanaInicial } from './semanas'
import type { DiaCalendario } from './types'
import { ENTRADA, retrasoEscalonado } from '@/lib/animaciones'
import { COLOR_SECCION } from '@/lib/colores-seccion'
import MetricasDesplegables from '@/components/MetricasDesplegables'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'

function Tarjeta({
  titulo,
  valor,
  detalle,
  icono: Icono,
  posicion,
}: {
  titulo: string
  valor: string
  detalle: string
  icono: LucideIcon
  posicion: number
}) {
  return (
    <div style={retrasoEscalonado(posicion)} className={cn('flex items-center gap-3 bg-card px-4 py-3', ENTRADA)} title={detalle}>
      <Icono className="size-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0">
        <p className="text-xl font-semibold tabular-nums">{valor}</p>
        <p className="truncate text-xs text-muted-foreground">{titulo}</p>
      </div>
    </div>
  )
}

/** Una hora o un guion si no hay. */
const hora = (valor: string | null) => (valor ? formatHora(valor) : '—')

function Titulo({ icono: Icono, children }: { icono: LucideIcon; children: React.ReactNode }) {
  return (
    <h3 className="flex items-center gap-2 text-sm font-semibold first-letter:uppercase">
      <Icono className={cn('size-4', COLOR_SECCION.indicadores.texto)} />
      {children}
    </h3>
  )
}

/**
 * Pestaña "Horas" del trabajador, para el mes elegido arriba (flechas o selector de mes):
 *  1. Por semana (lo más visible): la semana elegida en grande, con su gráfica por día, y un botón por semana.
 *  2. Todo el mes: totales del mes y la tabla de cada día (entrada, comida, salida, jornada, extra y total),
 *     con un subtotal al final de cada semana. Los domingos sin checadas no se listan.
 */
function HorasTrabajadas({ mes, dias, cargando }: { mes: Date; dias: DiaCalendario[]; cargando: boolean }) {
  // La semana que eligió la persona; si no eligió (o cambió de mes), se usa la de hoy o la última con horas.
  const [elegida, setElegida] = useState<string>()
  if (cargando) return <Skeleton className="h-96 rounded-xl" />
  const nombreMes = format(mes, "LLLL 'de' yyyy", { locale: es })

  const semanas = agruparPorSemana(mes, dias)
  const seleccionada = semanas.some((s) => s.clave === elegida) ? elegida : semanaInicial(semanas)
  const filas = semanas.flatMap((s) => s.filas)

  const trabajados = filas.flatMap((f) => (f.horas ? [f.horas] : []))
  const total = trabajados.reduce((suma, h) => suma + h.total, 0)
  const jornada = trabajados.reduce((suma, h) => suma + h.jornada, 0)
  const extra = trabajados.reduce((suma, h) => suma + h.extra, 0)
  const promedio = trabajados.length ? Math.round(total / trabajados.length) : 0
  // Días con entrada pero sin salida (o al revés): no se pueden contar.
  const incompletos = filas.filter((f) => !f.horas && (f.dia.entrada || f.dia.salida)).length

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Titulo icono={CalendarRangeIcon}>Por semana</Titulo>
        <ResumenSemanal semanas={semanas} seleccionada={seleccionada} onSeleccionar={setElegida} />
      </div>

      <div className="space-y-4">
        <Titulo icono={CalendarDaysIcon}>Todo {nombreMes}</Titulo>
        {/* Una sola caja dividida: el espacio de 1 px entre celdas deja ver el color de la línea. */}
        <MetricasDesplegables
          id="horas-mes"
          titulo="Métricas del mes"
          resumen={[
            { valor: formatHorasMinutos(total), etiqueta: 'trabajadas' },
            { valor: formatHorasMinutos(extra), etiqueta: 'de tiempo extra' },
            { valor: formatHorasMinutos(promedio), etiqueta: 'por día' },
          ]}
        >
          <section className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border lg:grid-cols-4">
            <Tarjeta
              posicion={0}
              icono={ClockIcon}
              titulo={`Horas trabajadas en ${nombreMes}`}
              valor={formatHorasMinutos(total)}
              detalle="Jornada + tiempo extra"
            />
            <Tarjeta
              posicion={1}
              icono={CalendarCheckIcon}
              titulo="Días con horas"
              valor={String(trabajados.length)}
              detalle="Días con entrada y salida"
            />
            <Tarjeta
              posicion={2}
              icono={GaugeIcon}
              titulo="Promedio por día"
              valor={formatHorasMinutos(promedio)}
              detalle="Total entre los días con horas"
            />
            <Tarjeta
              posicion={3}
              icono={TimerIcon}
              titulo="Tiempo extra"
              valor={formatHorasMinutos(extra)}
              detalle="Después de su hora de salida"
            />
          </section>
        </MetricasDesplegables>

        {incompletos > 0 && (
          <p className="text-xs text-muted-foreground">
            {incompletos === 1 ? '1 día no se cuenta' : `${incompletos} días no se cuentan`}: le falta registrar la entrada o la
            salida.
          </p>
        )}

        {/* En el celular: una tarjeta por semana con sus días en renglones cortos, en vez de la tabla ancha. */}
        {filas.length > 0 && (
          <div className="space-y-3 sm:hidden">
            {semanas
              .filter((s) => s.filas.length > 0)
              .map((semana) => {
                const activa = semana.clave === seleccionada
                return (
                  <section
                    key={semana.clave}
                    className={cn('overflow-hidden rounded-lg border bg-card', activa && 'border-primary/30', ENTRADA)}
                  >
                    <button
                      type="button"
                      onClick={() => setElegida(semana.clave)}
                      className={cn(
                        'flex w-full items-center justify-between gap-2 border-b bg-muted/40 px-3 py-2 text-left text-xs font-medium',
                        activa && 'bg-emerald-100/70 dark:bg-emerald-500/15',
                      )}
                    >
                      <span className={cn(activa && 'text-primary')}>
                        Semana {semana.numero} · {rangoCorto(semana)}
                      </span>
                      <span className="tabular-nums">
                        <span className="text-sm font-bold">{formatHorasMinutos(semana.total)}</span>
                        {semana.extra > 0 && <span className="ml-1 text-primary">+{formatHorasMinutos(semana.extra)}</span>}
                      </span>
                    </button>
                    <ul className="divide-y">
                      {semana.filas.map(({ dia, horas }) => (
                        <li key={dia.fecha} className="flex items-center gap-2 px-3 py-2">
                          <div className="w-14 shrink-0">
                            <p className="text-sm font-medium first-letter:uppercase">
                              {format(fechaDesdeClave(dia.fecha), 'EEE d', {
                                locale: es,
                              }).replace('.', '')}
                            </p>
                          </div>
                          <EstadoBadge estado={dia.estado} soloIconoEnMovil />
                          <p className="min-w-0 flex-1 truncate text-xs text-muted-foreground tabular-nums">
                            {dia.entrada || dia.salida ? `${hora(dia.entrada)} – ${hora(dia.salida)}` : ''}
                            {horas?.comida ? ` · comida ${formatDuracion(horas.comida)}` : ''}
                          </p>
                          <p className="shrink-0 text-right tabular-nums">
                            <span className="block text-sm font-semibold">{horas ? formatHorasMinutos(horas.total) : '—'}</span>
                            {horas?.extra ? (
                              <span className="block text-[0.6875rem] text-primary">
                                +{formatHorasMinutos(horas.extra)} extra
                              </span>
                            ) : null}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </section>
                )
              })}
            <div className="flex items-center justify-between rounded-lg border bg-card px-3 py-2.5 text-sm">
              <span className="font-semibold first-letter:uppercase">Total de {nombreMes}</span>
              <span className="tabular-nums">
                <span className="font-bold">{formatHorasMinutos(total)}</span>
                {extra > 0 && <span className="ml-1 text-xs text-primary">+{formatHorasMinutos(extra)}</span>}
              </span>
            </div>
          </div>
        )}

        <section className={cn('overflow-hidden rounded-lg border bg-card', filas.length > 0 && 'hidden sm:block', ENTRADA)}>
          {filas.length === 0 ? (
            <p className="px-4 py-12 text-center text-sm text-muted-foreground">Sin días registrados en {nombreMes}.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40">
                  <TableHead>Día</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Entrada</TableHead>
                  <TableHead className="text-right">Comida</TableHead>
                  <TableHead className="text-right">Salida</TableHead>
                  <TableHead className="text-right">Jornada</TableHead>
                  <TableHead className="text-right">Extra</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {semanas
                  .filter((s) => s.filas.length > 0)
                  .map((semana) => {
                    const activa = semana.clave === seleccionada
                    return (
                      <Fragment key={semana.clave}>
                        {semana.filas.map(({ dia, horas }) => (
                          <TableRow key={dia.fecha} className={cn(activa && 'bg-primary/[0.03]')}>
                            <TableCell className="font-medium whitespace-nowrap first-letter:uppercase">
                              {format(fechaDesdeClave(dia.fecha), 'EEE d', {
                                locale: es,
                              })}
                            </TableCell>
                            <TableCell>
                              <EstadoBadge estado={dia.estado} soloIconoEnMovil />
                            </TableCell>
                            <TableCell className="text-right tabular-nums">{hora(dia.entrada)}</TableCell>
                            <TableCell className="text-right text-muted-foreground tabular-nums">
                              {horas?.comida ? formatDuracion(horas.comida) : '—'}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">{hora(dia.salida)}</TableCell>
                            <TableCell className="text-right tabular-nums">
                              {horas ? formatHorasMinutos(horas.jornada) : '—'}
                            </TableCell>
                            <TableCell
                              className={cn('text-right tabular-nums', horas?.extra ? 'text-primary' : 'text-muted-foreground')}
                            >
                              {horas?.extra
                                ? `+${formatHorasMinutos(horas.extra)}`
                                : dia.extra && !dia.extra.fin
                                  ? 'Sin cerrar'
                                  : '—'}
                              {/* A qué hora checó para abrir y cerrar el tiempo extra. */}
                              {dia.extra && (
                                <span className="block text-[0.6875rem] whitespace-nowrap text-muted-foreground">
                                  {hora(dia.extra.inicio)}–{dia.extra.fin ? hora(dia.extra.fin) : '¿?'}
                                </span>
                              )}
                            </TableCell>
                            <TableCell className="text-right font-semibold tabular-nums">
                              {horas ? formatHorasMinutos(horas.total) : '—'}
                            </TableCell>
                          </TableRow>
                        ))}
                        {/* Subtotal de la semana: al hacer clic se ve arriba, en la vista semanal. */}
                        <TableRow
                          onClick={() => setElegida(semana.clave)}
                          title="Ver esta semana arriba"
                          className={cn(
                            'cursor-pointer border-b-2 bg-muted/40 text-xs font-medium',
                            activa && 'bg-emerald-100/70 dark:bg-emerald-500/15',
                          )}
                        >
                          <TableCell colSpan={5} className={cn(activa && 'text-primary')}>
                            Semana {semana.numero} · {rangoCorto(semana)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">{formatHorasMinutos(semana.jornada)}</TableCell>
                          <TableCell className="text-right tabular-nums">
                            {semana.extra ? `+${formatHorasMinutos(semana.extra)}` : '—'}
                          </TableCell>
                          <TableCell className="text-right font-bold tabular-nums">{formatHorasMinutos(semana.total)}</TableCell>
                        </TableRow>
                      </Fragment>
                    )
                  })}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell colSpan={5} className="font-semibold first-letter:uppercase">
                    Total de {nombreMes}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatHorasMinutos(jornada)}</TableCell>
                  <TableCell className="text-right tabular-nums">{extra ? `+${formatHorasMinutos(extra)}` : '—'}</TableCell>
                  <TableCell className="text-right font-bold tabular-nums">{formatHorasMinutos(total)}</TableCell>
                </TableRow>
              </TableFooter>
            </Table>
          )}
        </section>
        <p className="text-xs text-muted-foreground">
          Horas en formato horas:minutos. Jornada: de la entrada a la salida, sin la comida. Total: jornada más tiempo extra.
        </p>
      </div>
    </div>
  )
}

export default HorasTrabajadas
