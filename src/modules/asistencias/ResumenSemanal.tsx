import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { CalendarRangeIcon, ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { cn } from 'cn'
import { ESTADOS } from './estados'
import { formatHorasMinutos } from './formatHora'
import { ESTADOS_SEMANA, esSemanaActual, rangoCorto, rangoSemana, type Semana } from './semanas'
import { ENTRADA, retrasoEscalonado } from '@/lib/animaciones'
import { COLOR_SECCION } from '@/lib/colores-seccion'
import { Button } from '@/components/ui/button'

/** La escala de la gráfica llega al menos a 10 horas, para que un día normal no se vea "lleno". */
const ESCALA_MINIMA = 10 * 60

/** Barras de lunes a sábado: jornada (verde) y tiempo extra (morado) encima. */
function GraficaDias({ semana }: { semana: Semana }) {
  const maximo = Math.max(ESCALA_MINIMA, ...semana.laborables.map((d) => d.fila?.horas?.total ?? 0))
  return (
    <div className="flex h-40 items-end gap-2 sm:gap-3" role="img" aria-label="Horas trabajadas por día de la semana">
      {semana.laborables.map(({ clave, fecha, fila }) => {
        const horas = fila?.horas
        const estilo = fila ? ESTADOS[fila.dia.estado] : null
        return (
          <div key={clave} className="flex h-full min-w-0 flex-1 flex-col items-center gap-1.5">
            <span className="text-[11px] font-medium tabular-nums text-muted-foreground">
              {horas ? formatHorasMinutos(horas.total) : '—'}
            </span>
            <div
              className="flex w-full max-w-12 flex-1 flex-col justify-end overflow-hidden rounded-md bg-muted/60"
              title={
                horas
                  ? `Jornada ${formatHorasMinutos(horas.jornada)}${horas.extra ? ` · Extra +${formatHorasMinutos(horas.extra)}` : ''}`
                  : (estilo?.etiqueta ?? 'Sin registro')
              }
            >
              {horas && horas.extra > 0 && (
                <div className="w-full bg-violet-500" style={{ height: `${(horas.extra / maximo) * 100}%` }} />
              )}
              {horas && <div className="w-full bg-emerald-600" style={{ height: `${(horas.jornada / maximo) * 100}%` }} />}
            </div>
            <span className="flex items-center gap-1 text-xs capitalize">
              {estilo && <span className={cn('size-1.5 rounded-full', estilo.punto)} title={estilo.etiqueta} />}
              {format(fecha, 'EEE d', { locale: es }).replace('.', '')}
            </span>
          </div>
        )
      })}
    </div>
  )
}

function Dato({ titulo, valor, className }: { titulo: string; valor: string; className?: string }) {
  return (
    <div>
      <p className={cn('text-lg font-semibold tabular-nums', className)}>{valor}</p>
      <p className="text-xs text-muted-foreground">{titulo}</p>
    </div>
  )
}

/**
 * Vista semanal de la pestaña "Horas": la semana elegida en grande (horas, extra, asistencias y una gráfica
 * por día) y, debajo, un botón por cada semana del mes para cambiar de semana.
 */
function ResumenSemanal({
  semanas,
  seleccionada,
  onSeleccionar,
}: {
  semanas: Semana[]
  seleccionada: string | undefined
  onSeleccionar: (clave: string) => void
}) {
  const indice = Math.max(0, semanas.findIndex((s) => s.clave === seleccionada))
  const semana = semanas[indice]
  if (!semana) return null
  const maximoMes = Math.max(1, ...semanas.map((s) => s.total))
  const promedio = semana.diasConHoras ? Math.round(semana.total / semana.diasConHoras) : 0
  const estados = ESTADOS_SEMANA.filter((e) => semana.estados[e])

  return (
    <section className="space-y-3">
      <div
        style={retrasoEscalonado(0)}
        className={cn('rounded-xl border-2 bg-card p-4 shadow-sm sm:p-5', COLOR_SECCION.indicadores.marcado, ENTRADA)}
      >
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className={cn('flex size-9 items-center justify-center rounded-lg', COLOR_SECCION.indicadores.fuerte)}>
            <CalendarRangeIcon className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Semana {semana.numero}
              {esSemanaActual(semana) && (
                <span className={cn('ml-2 rounded-full px-2 py-0.5 normal-case', COLOR_SECCION.indicadores.fuerte)}>Esta semana</span>
              )}
            </p>
            <h3 className="text-base font-semibold sm:text-lg">Del {rangoSemana(semana)}</h3>
          </div>
          <div className="flex gap-1">
            <Button
              variant="outline"
              size="icon"
              aria-label="Semana anterior"
              title="Semana anterior"
              disabled={indice === 0}
              onClick={() => onSeleccionar(semanas[indice - 1].clave)}
            >
              <ChevronLeftIcon />
            </Button>
            <Button
              variant="outline"
              size="icon"
              aria-label="Semana siguiente"
              title="Semana siguiente"
              disabled={indice === semanas.length - 1}
              onClick={() => onSeleccionar(semanas[indice + 1].clave)}
            >
              <ChevronRightIcon />
            </Button>
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] md:gap-8">
          <div className="space-y-4">
            <div>
              <p className={cn('text-5xl font-bold tracking-tight tabular-nums', COLOR_SECCION.indicadores.texto)}>
                {formatHorasMinutos(semana.total)}
              </p>
              <p className="text-sm text-muted-foreground">horas trabajadas en la semana</p>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <Dato titulo="Jornada" valor={formatHorasMinutos(semana.jornada)} />
              <Dato
                titulo="Extra"
                valor={semana.extra ? `+${formatHorasMinutos(semana.extra)}` : '—'}
                className={semana.extra ? 'text-violet-700 dark:text-violet-300' : 'text-muted-foreground'}
              />
              <Dato titulo="Por día" valor={formatHorasMinutos(promedio)} />
            </div>
            {estados.length > 0 ? (
              <ul className="flex flex-wrap gap-1.5">
                {estados.map((e) => (
                  <li key={e} className={cn('flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium', ESTADOS[e].badge)}>
                    <span className="tabular-nums">{semana.estados[e]}</span>
                    {ESTADOS[e].etiqueta}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground">Sin asistencias registradas esta semana.</p>
            )}
            {semana.incompletos > 0 && (
              <p className="text-xs text-muted-foreground">
                {semana.incompletos === 1 ? '1 día no se cuenta' : `${semana.incompletos} días no se cuentan`}: le falta la entrada o la salida.
              </p>
            )}
          </div>

          <div className="space-y-2">
            <GraficaDias semana={semana} />
            <p className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-emerald-600" /> Jornada
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-violet-500" /> Tiempo extra
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* Todas las semanas del mes: se elige una para verla arriba. */}
      {/* En el celular se deslizan de lado; en pantallas grandes van en cuadrícula. */}
      <div
        className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-6"
        role="tablist"
        aria-label="Semanas del mes"
      >
        {semanas.map((s, i) => {
          const activa = s.clave === semana.clave
          return (
            <button
              key={s.clave}
              type="button"
              role="tab"
              aria-selected={activa}
              onClick={() => onSeleccionar(s.clave)}
              style={retrasoEscalonado(i + 1)}
              className={cn(
                'flex w-36 shrink-0 snap-start flex-col gap-1.5 rounded-lg border bg-card p-2.5 text-left sm:w-auto transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                activa && COLOR_SECCION.indicadores.marcado,
                ENTRADA,
              )}
            >
              <span className="flex items-baseline justify-between gap-1 text-xs">
                <span className="font-medium">Sem. {s.numero}</span>
                <span className="text-muted-foreground">{rangoCorto(s)}</span>
              </span>
              <span className="text-base font-semibold tabular-nums">
                {s.diasConHoras ? formatHorasMinutos(s.total) : '—'}
                {s.extra > 0 && (
                  <span className="ml-1 text-xs font-medium text-violet-700 dark:text-violet-300">+{formatHorasMinutos(s.extra)}</span>
                )}
              </span>
              <span className="h-1 overflow-hidden rounded-full bg-muted">
                <span
                  className={cn('block h-full rounded-full', activa ? 'bg-emerald-700' : 'bg-emerald-600/50')}
                  style={{ width: `${(s.total / maximoMes) * 100}%` }}
                />
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

export default ResumenSemanal
