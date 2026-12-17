import { cn } from 'cn'
import { ESTADOS } from './estados'
import { claveFecha, formatHora, horasDelDia, vacacionProgramada } from './formatHora'
import type { DiaCalendario, PeriodoIncapacidad, PeriodoVacaciones } from './types'
import { Skeleton } from '@/components/ui/skeleton'

const DIAS_SEMANA = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

/** Claves `YYYY-MM-DD` del mes en una cuadrícula que empieza en lunes; `null` rellena antes y después. */
function celdasDelMes(mes: Date): (string | null)[] {
  const anio = mes.getFullYear()
  const numMes = mes.getMonth()
  const totalDias = new Date(anio, numMes + 1, 0).getDate()
  const huecosIniciales = (new Date(anio, numMes, 1).getDay() + 6) % 7

  const celdas: (string | null)[] = Array(huecosIniciales).fill(null)
  for (let dia = 1; dia <= totalDias; dia++) celdas.push(claveFecha(new Date(anio, numMes, dia)))
  while (celdas.length % 7 !== 0) celdas.push(null)
  return celdas
}

type Props = {
  mes: Date
  dias: Map<string, DiaCalendario>
  hoy: string
  seleccionado: string | null
  onSeleccionar: (fecha: string) => void
  cargando: boolean
  /** Hacia dónde se cambió de mes: el calendario entra desde ese lado. null = recién abierto. */
  direccion?: 'derecha' | 'izquierda' | null
  /** Periodos de vacaciones del mes: los días futuros que caen en uno se muestran como programados. */
  vacaciones?: PeriodoVacaciones[]
  /** Incapacidades del mes: los días futuros que caen en una se muestran como programados. */
  incapacidades?: PeriodoIncapacidad[]
}

function CalendarioMensual({
  mes,
  dias,
  hoy,
  seleccionado,
  onSeleccionar,
  cargando,
  direccion = null,
  vacaciones = [],
  incapacidades = [],
}: Props) {
  const celdas = celdasDelMes(mes)

  return (
    // @container: qué se muestra en cada celda depende del ancho del calendario, no de la pantalla
    // (en escritorio el menú y el detalle del día le quitan espacio). En rem: si la letra se agranda, se ajusta solo.
    //   menos de 39rem → número e ícono · desde 39rem → también el estado · desde 43rem → también el horario.
    <div
      className={cn(
        '@container',
        direccion === 'derecha' ? 'mes-desde-derecha' : direccion === 'izquierda' ? 'mes-desde-izquierda' : undefined,
      )}
    >
      <div className="grid grid-cols-7 gap-1 pb-1.5 sm:gap-1.5">
        {DIAS_SEMANA.map((nombre, i) => (
          <div
            key={nombre}
            className={cn(
              'text-center text-xs font-medium',
              // Se trabaja de lunes a sábado: solo el domingo va más tenue.
              i === 6 ? 'text-muted-foreground/70' : 'text-muted-foreground',
            )}
          >
            {nombre}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
        {celdas.map((fecha, i) => {
          if (!fecha) return <div key={`vacio-${i}`} />
          if (cargando)
            return <Skeleton key={fecha} className="h-12 rounded-lg @[28rem]:h-14 @[39rem]:h-[4.5rem] @[43rem]:h-[5.5rem]" />

          const dia = dias.get(fecha)
          const incapacidad = !dia && vacacionProgramada(incapacidades, fecha, hoy)
          const programada = !dia && vacacionProgramada(vacaciones, fecha, hoy)
          const estilo = dia
            ? ESTADOS[dia.estado]
            : incapacidad
              ? { ...ESTADOS.incapacidad, etiqueta: 'Incapacidad (programada)' }
              : programada
                ? { ...ESTADOS.vacaciones, etiqueta: 'Vacaciones (programadas)' }
                : null
          // Lo programado (días que todavía no llegan) se distingue por el borde punteado.
          const esProgramado = Boolean(incapacidad || programada)
          const { entrada, salida } = horasDelDia(dia)
          const horario = entrada || salida ? `${formatHora(entrada)} – ${formatHora(salida)}` : null
          const justificacion = dia?.registros.find((r) => r.Justificacion)?.Justificacion
          const esHoy = fecha === hoy

          return (
            <button
              key={fecha}
              type="button"
              title={estilo ? `${estilo.etiqueta}${justificacion ? `: ${justificacion}` : ''}` : undefined}
              aria-label={`${Number(fecha.slice(8))}${estilo ? `, ${estilo.etiqueta}` : ''}${justificacion ? `: ${justificacion}` : ''}`}
              onClick={() => onSeleccionar(fecha)}
              // Al abrir, los días brotan en diagonal (columna + fila); al cambiar de mes se desliza todo junto.
              style={direccion ? undefined : { animationDelay: `${((i % 7) + Math.floor(i / 7)) * 30}ms` }}
              className={cn(
                'group flex h-12 min-w-0 flex-col rounded-lg border p-1 text-left transition-colors outline-none hover:border-foreground/30 focus-visible:ring-3 focus-visible:ring-ring/50 @[28rem]:h-14 @[28rem]:p-1.5 @[39rem]:h-[4.5rem] @[43rem]:h-[5.5rem]',
                estilo ? estilo.celda : 'border-dashed bg-muted/20 text-muted-foreground/60',
                esProgramado && 'border-dashed border-primary/40',
                !direccion && 'celda-brota',
                seleccionado === fecha && 'z-10 scale-[1.04] shadow-md ring-2 ring-primary ring-offset-1 ring-offset-card',
              )}
            >
              <span
                className={cn(
                  'flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums @[28rem]:size-6 @[28rem]:text-sm',
                  esHoy && 'bg-primary text-primary-foreground',
                )}
              >
                {Number(fecha.slice(8))}
              </span>

              {/* El ícono va en medio del espacio que queda bajo el número; abajo, su nombre corto y el horario. */}
              <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-center gap-0.5">
                {estilo && <estilo.icono className={cn('size-4 shrink-0 @[39rem]:size-[1.125rem]', estilo.texto)} />}
                {estilo && (
                  <span
                    className={cn('hidden max-w-full truncate text-xs leading-tight font-medium @[39rem]:block', estilo.texto)}
                  >
                    {estilo.corta}
                  </span>
                )}
                {horario && (
                  <span className="hidden max-w-full truncate text-xs leading-tight text-muted-foreground tabular-nums @[43rem]:block">
                    {horario}
                  </span>
                )}
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}

export default CalendarioMensual
