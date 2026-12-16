import type { ReactNode } from 'react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import {
  AlarmClockIcon,
  DoorOpenIcon,
  LogInIcon,
  LogOutIcon,
  MousePointerClickIcon,
  PalmtreeIcon,
  BandageIcon,
  ScanFaceIcon,
  TimerIcon,
  type LucideIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { EstadoBadge } from './componentes'
import { ESTADOS, MINUTOS_PARA_FALTA } from './estados'
import {
  describirFechas,
  esManual,
  fechaDesdeClave,
  formatDuracion,
  formatHora,
  horaMas,
  horasDelDia,
  horasExtraCompletas,
} from './formatHora'
import type { DiaCalendario, PeriodoIncapacidad, PeriodoVacaciones } from './types'
import { ENTRADA } from '@/lib/animaciones'
import ArchivoAdjunto from '@/components/ArchivoAdjunto'

type Paso = { titulo: string; hora: string | null; icono: LucideIcon; obligatorio: boolean; manual?: boolean }

/** Etiqueta para una hora que se registró a mano (falló el checador). */
function EtiquetaManual() {
  return (
    <span className="rounded-full bg-muted px-1.5 py-0.5 text-xs font-medium text-foreground dark:bg-muted/400/20">
      a mano
    </span>
  )
}

function LineaDeTiempo({ pasos }: { pasos: Paso[] }) {
  return (
    <ol className="relative space-y-4">
      {/* Línea vertical que se dibuja de arriba hacia abajo; cada paso aparece cuando la línea llega a él. */}
      <span aria-hidden className="linea-crece absolute top-2 bottom-2 left-4 w-px bg-border" />
      {pasos.map((paso, i) => {
        const faltante = paso.obligatorio && !paso.hora
        return (
          <li
            key={paso.titulo}
            style={{ animationDelay: `${150 + i * 200}ms` }}
            className={cn('relative flex items-center gap-3', ENTRADA)}
          >
            <span
              className={cn(
                'z-10 flex size-8 items-center justify-center rounded-full border bg-background',
                paso.hora && 'border-primary/30 bg-primary/10 text-primary',
                faltante && 'border-amber-300 bg-amber-50 text-amber-600 dark:border-amber-500/40 dark:bg-amber-500/10',
              )}
            >
              <paso.icono className="size-4" />
            </span>
            <div className="flex flex-1 items-baseline justify-between gap-2">
              <span className="text-sm">{paso.titulo}</span>
              {paso.hora ? (
                <span className="flex items-center gap-1.5">
                  {paso.manual && <EtiquetaManual />}
                  <span className="font-semibold tabular-nums">{formatHora(paso.hora)}</span>
                </span>
              ) : (
                <span
                  className={cn('text-sm', faltante ? 'font-medium text-amber-600 dark:text-amber-400' : 'text-muted-foreground')}
                >
                  {faltante ? 'Sin registrar' : '—'}
                </span>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

type Props = {
  fecha: string | null
  dia: DiaCalendario | undefined
  /** Botón u otra acción sobre el día (p. ej. justificar la falta), según los permisos del usuario. */
  accion?: ReactNode
  /** Si el día es futuro y cae en un periodo de vacaciones ya registrado. */
  programada?: PeriodoVacaciones | null
  /** Si el día es futuro y cae en una incapacidad ya registrada. */
  incapacidadProgramada?: PeriodoIncapacidad | null
  /** Las checadas a mano del día y, con permiso, el formulario para registrarlas. */
  checadasManuales?: ReactNode
  /** Trabajador del día: con él se ven (y, con permiso, se adjuntan) los archivos de respaldo. */
  uuid?: string
}

function PeriodoDeIncapacidad({ periodo, programada }: { periodo: PeriodoIncapacidad; programada: boolean }) {
  return (
    <div className="space-y-1 rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm dark:bg-muted/400/10">
      <p className="flex items-center gap-2 text-xs font-semibold text-foreground">
        <BandageIcon className="size-4" />
        {programada ? 'Incapacidad programada' : 'Con incapacidad'}
      </p>
      <p>
        <span className="text-muted-foreground">
          Incapacidad de {periodo.Dias} {periodo.Dias === 1 ? 'día' : 'días'}:{' '}
        </span>
        {describirFechas(periodo.Fechas)}
      </p>
      <ArchivoAdjunto
        referencia={{ tipo: 'incapacidad', id: periodo.id }}
        ruta={periodo.Documento}
        texto={periodo.Nota}
        mostrarTexto={(nota) => nota && <p className="text-sm break-words whitespace-pre-line">{nota}</p>}
        etiqueta="Comprobante"
        nombreArchivo={`Comprobante incapacidad ${periodo.Desde}`}
      />
    </div>
  )
}

function PeriodoDeVacaciones({ periodo, programada }: { periodo: PeriodoVacaciones; programada: boolean }) {
  return (
    <div className="space-y-1 rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm dark:bg-muted/400/10">
      <p className="flex items-center gap-2 text-xs font-semibold text-foreground">
        <PalmtreeIcon className="size-4" />
        {programada ? 'Vacaciones programadas' : 'De vacaciones'}
      </p>
      <p>
        <span className="text-muted-foreground">
          Solicitud de {periodo.Dias} {periodo.Dias === 1 ? 'día' : 'días'}:{' '}
        </span>
        {describirFechas(periodo.Fechas)}
      </p>
      <ArchivoAdjunto
        referencia={{ tipo: 'vacaciones', id: periodo.id }}
        ruta={periodo.Documento}
        texto={periodo.Nota}
        mostrarTexto={(nota) => nota && <p className="text-xs break-words text-muted-foreground">{nota}</p>}
        etiqueta="Oficio"
        nombreArchivo={`Oficio vacaciones ${periodo.Desde}`}
      />
    </div>
  )
}

function DetalleDia({ fecha, dia, accion, programada, incapacidadProgramada, checadasManuales, uuid }: Props) {
  if (!fecha) {
    return (
      <div className={cn('flex flex-col items-center gap-2 py-10 text-center text-sm text-muted-foreground', ENTRADA)}>
        <span className="flex size-10 items-center justify-center rounded-full bg-muted motion-safe:animate-bounce">
          <MousePointerClickIcon className="size-5" />
        </span>
        Elige un día del calendario para ver sus horarios.
      </div>
    )
  }

  const titulo = format(fechaDesdeClave(fecha), "EEEE d 'de' MMMM yyyy", { locale: es })
  const horas = horasDelDia(dia)
  const asistio =
    dia?.estado === 'asistio' ||
    dia?.estado === 'retardo' ||
    dia?.estado === 'permiso' ||
    dia?.estado === 'sin_salida' ||
    dia?.estado === 'sin_entrada'
  // El activo ya se ve con su cuenta regresiva en la acción del día.
  const permiso = dia?.permisoSalida?.situacion === 'activo' ? null : (dia?.permisoSalida ?? null)
  const periodoVacaciones = dia?.vacaciones ?? programada ?? null
  const periodoIncapacidad = dia?.incapacidad ?? incapacidadProgramada ?? null
  // De vacaciones o con incapacidad no se muestra el motivo de una falta guardada antes de registrarlas.
  const sinFalta = dia?.estado === 'vacaciones' || dia?.estado === 'incapacidad'
  const motivos = sinFalta ? [] : [...new Set(dia?.registros.map((r) => r.Estado?.Motivo.trim()).filter(Boolean))]
  // Solo las faltas justificadas tienen este texto.
  const justificacion = dia?.registros.find((r) => r.Justificacion)

  return (
    <div className={cn('space-y-5', ENTRADA)}>
      <div className="space-y-2">
        <p className="text-base font-semibold first-letter:uppercase">{titulo}</p>
        {dia ? (
          // Qué significa el estado sale al pasar el mouse por la etiqueta.
          <EstadoBadge estado={dia.estado} />
        ) : programada || incapacidadProgramada ? null : (
          <p className="text-sm text-muted-foreground">Sin registros</p>
        )}
      </div>

      {periodoIncapacidad && <PeriodoDeIncapacidad periodo={periodoIncapacidad} programada={!dia} />}
      {periodoVacaciones && <PeriodoDeVacaciones periodo={periodoVacaciones} programada={!dia} />}

      {justificacion && (
        <div className="space-y-1 rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm dark:bg-muted/400/10">
          <p className="text-xs font-semibold text-foreground">Motivo de la justificación</p>
          {justificacion.JustificadoPor && (
            <p className="text-xs text-muted-foreground">Justificó: {justificacion.JustificadoPor}</p>
          )}
          {uuid && fecha ? (
            <ArchivoAdjunto
              key={justificacion.Documento ?? 'sin'}
              referencia={{ tipo: 'falta', uuid, fecha }}
              ruta={dia?.registros.find((r) => r.Documento)?.Documento}
              texto={justificacion.Justificacion}
              mostrarTexto={(motivo) => <p className="break-words whitespace-pre-line">{motivo}</p>}
              etiqueta="Archivo"
              nombreArchivo={`Justificante falta ${fecha}`}
              className="pt-1"
            />
          ) : (
            <p className="break-words whitespace-pre-line">{justificacion.Justificacion}</p>
          )}
        </div>
      )}

      {/* En una falta justificada todas las horas están vacías: no hace falta mostrarlas. */}
      {dia && dia.estado !== 'justificada' && !sinFalta && (
        <LineaDeTiempo
          pasos={[
            {
              titulo: 'Entrada',
              hora: horas.entrada,
              icono: LogInIcon,
              obligatorio: asistio,
              manual: esManual(dia, horas.entrada),
            },
            {
              titulo: 'Salida',
              hora: horas.salida,
              icono: LogOutIcon,
              obligatorio: asistio,
              manual: esManual(dia, horas.salida),
            },
          ]}
        />
      )}

      {dia?.ignoradas && dia.ignoradas.length > 0 && dia.estado !== 'justificada' && !sinFalta && (
        <p
          className="flex items-center gap-2 text-xs text-muted-foreground"
          title="Checadas de más: no cuentan. Solo se toman su primera checada, la última de su jornada y las del tiempo extra."
        >
          <ScanFaceIcon className="size-3.5 shrink-0" />
          <span className="tabular-nums line-through">{dia.ignoradas.map(formatHora).join(', ')}</span>
        </p>
      )}

      {dia?.retardo && dia.entrada && (
        <p
          className="flex items-center gap-2 text-sm"
          title={
            dia.minutosTarde > MINUTOS_PARA_FALTA
              ? `Después de las ${horaMas(dia.horario?.entrada ?? '08:00', MINUTOS_PARA_FALTA)} cuenta como falta.`
              : `Después de las ${horaMas(dia.horario?.entrada ?? '08:00', 15)} es retardo.`
          }
        >
          <AlarmClockIcon className={cn('size-4 shrink-0', ESTADOS.retardo.texto)} />
          <span className="font-semibold tabular-nums">+{formatDuracion(dia.minutosTarde)}</span>
          <span className="text-muted-foreground">tarde</span>
        </p>
      )}

      {permiso && (
        <div className={cn('space-y-1 rounded-lg border px-3 py-2 text-sm', ESTADOS.permiso.celda)}>
          <p className={cn('flex items-center gap-2 text-xs font-semibold', ESTADOS.permiso.texto)}>
            <DoorOpenIcon className="size-4" />
            {permiso.situacion === 'usado' ? 'Salió con permiso' : 'Permiso de salida sin usar'}
          </p>
          <p className="tabular-nums">
            {permiso.situacion === 'usado' && dia?.salida ? (
              <span className="font-semibold">{formatHora(dia.salida)}</span>
            ) : (
              <span title="No checó en los 10 minutos">{formatHora(permiso.autorizadoEn)} · sin checar</span>
            )}
          </p>
          {permiso.motivo && <p className="break-words">{permiso.motivo}</p>}
          {permiso.autorizadoPor && <p className="text-xs text-muted-foreground">Autorizó: {permiso.autorizadoPor}</p>}
        </div>
      )}

      {dia?.extra && (
        <div className="space-y-1 rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm">
          <p className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-xs font-semibold text-foreground">
              <TimerIcon className="size-4" />
              Tiempo extra
            </span>
            <span className="text-right tabular-nums">
              <span className="block font-semibold">{formatDuracion(dia.minutosExtra)}</span>
              {dia.extra.fin && (
                <span
                  className={cn(
                    'block text-xs',
                    horasExtraCompletas(dia.minutosExtra) ? 'text-primary' : 'text-amber-600 dark:text-amber-400',
                  )}
                  title="En la semana solo cuentan las horas extra completas"
                >
                  {horasExtraCompletas(dia.minutosExtra)
                    ? `${horasExtraCompletas(dia.minutosExtra)} h ${horasExtraCompletas(dia.minutosExtra) === 1 ? 'cumplida' : 'cumplidas'}`
                    : 'No completa 1 h: no cuenta'}
                </span>
              )}
            </span>
          </p>
          <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
            {dia.extra.cuentaDesde ? (
              <span title={`Cuenta desde su hora de salida; abrió el extra a las ${formatHora(dia.extra.inicio)}`}>
                {formatHora(dia.extra.cuentaDesde)} – {dia.extra.fin ? formatHora(dia.extra.fin) : 'sin fin'}
              </span>
            ) : (
              <>
                {formatHora(dia.extra.inicio)} – {dia.extra.fin ? formatHora(dia.extra.fin) : 'sin checar su salida'}
              </>
            )}
            {(esManual(dia, dia.extra.inicio) || esManual(dia, dia.extra.fin)) && <EtiquetaManual />}
          </p>
          {!dia.extra.fin && <p className="text-xs font-medium text-amber-600 dark:text-amber-400">Falta checada de fin</p>}
        </div>
      )}

      {motivos.length > 0 && (
        <div className="rounded-lg bg-muted/50 px-3 py-2 text-sm">
          <span className="text-muted-foreground">Motivo: </span>
          <span className="font-medium">{motivos.join(', ')}</span>
        </div>
      )}

      {checadasManuales}

      {accion}
    </div>
  )
}

export default DetalleDia
