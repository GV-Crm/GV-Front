import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { MoonIcon, TimerIcon, type LucideIcon } from 'lucide-react'
import { cn } from 'cn'
import { ESTADOS, puedePedirPermiso } from './estados'
import { formatDuracion, formatHora } from './formatHora'
import PermisoSalida from './PermisoSalida'
import { usePuede } from '@/auth/permisos'
import type { DiaCalendario, EmpleadoCalendario, EstadoDia } from './types'
import Avatar from '@/components/Avatar'
import MetricasDesplegables, { Contador } from '@/components/MetricasDesplegables'
import Cifra from '@/components/Cifra'
import { ENTRADA, retrasoEscalonado } from '@/lib/animaciones'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

type Persona = { empleado: EmpleadoCalendario; dia: DiaCalendario }

const PRESENTE = new Set(['asistio', 'retardo', 'permiso', 'sin_salida', 'sin_entrada'])

/** Reparte a los trabajadores activos en los grupos del panel según su día de hoy. */
function agrupar(empleados: EmpleadoCalendario[]) {
  const personas: Persona[] = empleados.flatMap((empleado) => (empleado.dias[0] ? [{ empleado, dia: empleado.dias[0] }] : []))
  const porNombre = (a: Persona, b: Persona) => a.empleado.Nombre.localeCompare(b.empleado.Nombre, 'es')
  const presentes = personas.filter((p) => PRESENTE.has(p.dia.estado)).sort(porNombre)
  return {
    total: personas.length,
    presentes,
    // Quien ya salió con permiso va en su propio grupo.
    aTiempo: presentes.filter((p) => !p.dia.retardo && p.dia.estado !== 'permiso').sort(porNombre),
    conPermiso: personas.filter((p) => p.dia.estado === 'permiso').sort(porNombre),
    // Los que llegaron más tarde, primero.
    retardos: presentes.filter((p) => p.dia.retardo).sort((a, b) => b.dia.minutosTarde - a.dia.minutosTarde),
    faltas: personas.filter((p) => p.dia.estado === 'falta').sort(porNombre),
    pendientes: personas.filter((p) => p.dia.estado === 'pendiente').sort(porNombre),
    ausencias: personas
      .filter((p) => p.dia.estado === 'vacaciones' || p.dia.estado === 'incapacidad' || p.dia.estado === 'justificada')
      .sort(porNombre),
    extra: personas
      .filter((p) => p.dia.minutosExtra > 0 || (p.dia.extra && !p.dia.extra.fin))
      .sort((a, b) => b.dia.minutosExtra - a.dia.minutosExtra),
    descanso: personas.length > 0 && personas.every((p) => p.dia.estado === 'descanso'),
  }
}

type Indicador = {
  titulo: string
  /** Quiénes están en esta situación: se muestran al pasar el mouse. */
  personas: Persona[]
  /** Estado del que toma su ícono y su color. */
  estado: EstadoDia
}

/** Cuántos nombres caben en la ventanita; si hay más, se dice cuántos faltan. */
const MAX_NOMBRES = 12

/** Una celda de la franja de cifras: nombre con su punto de color y el número. Al pasar el mouse muestra quiénes son. */
function TarjetaIndicador({ indicador }: { indicador: Indicador }) {
  const { titulo, personas, estado } = indicador
  const estilo = ESTADOS[estado]
  const hay = personas.length > 0
  const visibles = personas.slice(0, MAX_NOMBRES)
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <div
            tabIndex={0}
            className="flex cursor-default flex-col gap-1 px-4 py-3 outline-none transition-colors hover:bg-muted/40 focus-visible:bg-muted/40"
          />
        }
      >
        <span className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
          <estilo.icono className={cn('size-3.5 shrink-0', hay ? estilo.texto : 'text-muted-foreground/70')} />
          {titulo}
        </span>
        {/* El número toma el color del estado solo si hay alguien; en 0 queda tenue. */}
        <Cifra
          valor={personas.length}
          className={cn('text-2xl leading-none font-semibold', hay ? estilo.texto : 'text-muted-foreground/60')}
        />
      </TooltipTrigger>
      <TooltipContent side="bottom" className="flex-col items-start gap-1 py-2">
        <p className="font-semibold">{titulo}</p>
        {personas.length === 0 ? (
          <p className="opacity-80">Nadie por ahora</p>
        ) : (
          <ul className="space-y-0.5">
            {visibles.map((p) => (
              <li key={p.empleado.Uuid}>{p.empleado.Nombre}</li>
            ))}
            {personas.length > MAX_NOMBRES && <li className="opacity-80">y {personas.length - MAX_NOMBRES} más</li>}
          </ul>
        )}
      </TooltipContent>
    </Tooltip>
  )
}

type PropsGrupo = {
  titulo: string
  /** Ícono y color del encabezado. */
  icono: LucideIcon
  /** Clase de color del ícono (p. ej. ESTADOS.falta.texto). */
  texto: string
  /** Clases de la pastilla del conteo (p. ej. ESTADOS.falta.badge). */
  tono: string
  personas: Persona[]
  detalle: (p: Persona) => ReactNode
  /** Qué decir cuando nadie está en este grupo, p. ej. "Sin faltas". */
  vacio: string
  posicion: number
  /** Algo que se puede hacer con cada persona (p. ej. darle permiso de salida). Va a la derecha de su renglón. */
  accion?: (p: Persona) => ReactNode
  /** Para un grupo a lo ancho: lista en columnas y altura según su contenido. */
  ancho?: boolean
  className?: string
}

/**
 * Tarjeta de un grupo (p. ej. "Faltaron"). Siempre se muestra, aunque esté vacío, para que cada situación tenga
 * su lugar fijo. Desde tableta todas miden lo mismo (en celular, lo que ocupan) y, si hay muchas personas, la lista se desplaza por dentro.
 */
function Grupo({
  titulo,
  icono: Icono,
  texto,
  tono,
  personas,
  detalle,
  vacio,
  posicion,
  accion,
  ancho = false,
  className,
}: PropsGrupo) {
  const hay = personas.length > 0
  return (
    <section
      style={retrasoEscalonado(posicion)}
      className={cn('flex min-w-0 flex-col overflow-hidden rounded-lg border bg-card', ENTRADA, className)}
    >
      <h3 className="flex h-9 shrink-0 items-center gap-2 border-b bg-muted/40 px-3 text-[0.8125rem] font-medium">
        <Icono className={cn('size-3.5 shrink-0', hay ? texto : 'text-muted-foreground')} />
        <span className="truncate">{titulo}</span>
        <span className="ml-auto">
          <Contador valor={personas.length} tono={tono} />
        </span>
      </h3>

      {hay ? (
        <ul
          className={cn(
            'overflow-y-auto',
            ancho ? 'grid divide-y sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-3' : 'max-h-56 divide-y md:h-44 md:max-h-none',
          )}
        >
          {personas.map((p) => {
            const acc = accion?.(p)
            return (
              <li key={p.empleado.Uuid} className="group/fila flex flex-wrap items-center">
                <Link
                  to={`/asistencias/${p.empleado.Uuid}`}
                  className="flex h-11 min-w-0 flex-1 items-center gap-2.5 px-3 transition-colors hover:bg-muted/50"
                >
                  <Avatar nombre={p.empleado.Nombre} foto={p.empleado.Foto} className="size-6 text-[0.625rem]" />
                  <p className="min-w-0 flex-1 truncate text-[0.8125rem] font-medium">{p.empleado.Nombre}</p>
                  <span className="shrink-0 text-right text-xs text-muted-foreground tabular-nums">{detalle(p)}</span>
                </Link>
                {/* Fuera del enlace, para que el botón no abra el calendario. Si se despliega (formulario o
                    cuenta regresiva), baja a su propio renglón. */}
                {acc && (
                  <div className="flex shrink-0 items-center pr-2 has-[>div]:basis-full has-[>div]:px-3 has-[>div]:pb-2 has-[form]:basis-full has-[form]:px-3 has-[form]:pb-2">
                    {acc}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      ) : (
        <p
          className={cn(
            'flex items-center justify-center gap-2 px-3 text-[0.8125rem] text-muted-foreground',
            ancho ? 'h-11' : 'h-11 md:h-44',
          )}
        >
          {vacio}
        </p>
      )}
    </section>
  )
}

const horario = (d: DiaCalendario) =>
  d.entrada && d.salida
    ? `${formatHora(d.entrada)} – ${formatHora(d.salida)}`
    : d.entrada
      ? `entró ${formatHora(d.entrada)}`
      : '—'

/**
 * Panel del día: un conteo chico por situación (con el color de cada estado) y, sobre todo, la lista de quiénes son:
 * quién faltó, quién llegó tarde y por cuánto, quién no ha llegado, quién está de vacaciones o con incapacidad y quién hace tiempo extra.
 */
function PanelDeHoy({
  empleados,
  onCambio,
  grupos = true,
  children,
}: {
  empleados: EmpleadoCalendario[]
  onCambio: () => void
  /** false: solo el resumen del día; en lugar de las tarjetas por situación va `children` (p. ej. la tabla). */
  grupos?: boolean
  children?: ReactNode
}) {
  const g = agrupar(empleados)
  const puedeAutorizar = usePuede('autorizar', 'Salida')
  // Botón de permiso de salida (o la cuenta regresiva si ya tiene uno activo) para quien llegó y no ha salido.
  const permisoDeSalida = (p: Persona) =>
    puedePedirPermiso(p.dia) && (puedeAutorizar || p.dia.permisoSalida?.situacion === 'activo') ? (
      <PermisoSalida uuid={p.empleado.Uuid} dia={p.dia} onCambio={onCambio} compacto />
    ) : null

  if (g.descanso) {
    return (
      <div className="space-y-3">
        <div className={cn('flex items-center gap-3 rounded-lg border px-4 py-4', ENTRADA)}>
          <MoonIcon className="size-4 text-muted-foreground" />
          <p className="text-sm">Hoy es día de descanso para todos.</p>
        </div>
        {!grupos && children}
      </div>
    )
  }

  const indicadores: Indicador[] = [
    { titulo: 'Presentes', personas: g.presentes, estado: 'asistio' },
    { titulo: 'Retardos', personas: g.retardos, estado: 'retardo' },
    { titulo: 'Faltas', personas: g.faltas, estado: 'falta' },
    { titulo: 'Aún no llegan', personas: g.pendientes, estado: 'pendiente' },
    { titulo: 'Con permiso', personas: g.conPermiso, estado: 'permiso' },
    { titulo: 'Ausencias autorizadas', personas: g.ausencias, estado: 'vacaciones' },
  ]

  return (
    <div className="space-y-3">
      {/* Cifras del día detrás de un botón: cerrado muestra solo las que más importan. */}
      <MetricasDesplegables
        id="hoy"
        titulo="Resumen del día"
        resumen={[
          { valor: g.faltas.length, etiqueta: 'faltas', icono: ESTADOS.falta.icono, tono: ESTADOS.falta.badge },
          { valor: g.retardos.length, etiqueta: 'retardos', icono: ESTADOS.retardo.icono, tono: ESTADOS.retardo.badge },
          { valor: g.presentes.length, etiqueta: 'presentes', icono: ESTADOS.asistio.icono, tono: ESTADOS.asistio.badge },
          {
            valor: g.pendientes.length,
            etiqueta: 'aún no llegan',
            icono: ESTADOS.pendiente.icono,
            tono: ESTADOS.pendiente.badge,
          },
          {
            valor: g.conPermiso.length + g.ausencias.length,
            etiqueta: 'con permiso o ausencia',
            icono: ESTADOS.vacaciones.icono,
            tono: ESTADOS.vacaciones.badge,
          },
        ]}
      >
        <div className="grid grid-cols-2 divide-x divide-y overflow-hidden rounded-lg border bg-card sm:grid-cols-3 lg:grid-cols-6 lg:divide-y-0">
          {indicadores.map((indicador) => (
            <TarjetaIndicador key={indicador.titulo} indicador={indicador} />
          ))}
        </div>
      </MetricasDesplegables>

      {!grupos && children}

      {/* Cada situación en su lugar fijo: primero lo que requiere atención, luego lo que está en orden. */}
      {grupos && (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <Grupo
            posicion={0}
            titulo="Faltaron"
            icono={ESTADOS.falta.icono}
            texto={ESTADOS.falta.texto}
            tono={ESTADOS.falta.badge}
            personas={g.faltas}
            vacio="Sin faltas"
            detalle={(p) =>
              p.dia.entrada ? <span className={ESTADOS.falta.texto}>llegó {formatHora(p.dia.entrada)}</span> : 'sin registros'
            }
          />
          <Grupo
            posicion={1}
            titulo="Llegaron tarde"
            icono={ESTADOS.retardo.icono}
            texto={ESTADOS.retardo.texto}
            tono={ESTADOS.retardo.badge}
            personas={g.retardos}
            vacio="Nadie llegó tarde"
            detalle={(p) => (
              <>
                {formatHora(p.dia.entrada)} ·{' '}
                <span className={cn('font-medium', ESTADOS.retardo.texto)}>{formatDuracion(p.dia.minutosTarde)} tarde</span>
              </>
            )}
            accion={permisoDeSalida}
          />
          <Grupo
            posicion={2}
            titulo="Aún no llegan"
            icono={ESTADOS.pendiente.icono}
            texto={ESTADOS.pendiente.texto}
            tono={ESTADOS.pendiente.badge}
            personas={g.pendientes}
            vacio="Ya llegaron todos"
            detalle={() => 'sin entrada'}
          />
          <Grupo
            posicion={3}
            titulo="Llegaron a tiempo"
            icono={ESTADOS.asistio.icono}
            texto={ESTADOS.asistio.texto}
            tono={ESTADOS.asistio.badge}
            personas={g.aTiempo}
            vacio="Nadie ha llegado a tiempo"
            detalle={(p) => horario(p.dia)}
            accion={permisoDeSalida}
          />
          <Grupo
            posicion={4}
            titulo="Salieron con permiso"
            icono={ESTADOS.permiso.icono}
            texto={ESTADOS.permiso.texto}
            tono={ESTADOS.permiso.badge}
            personas={g.conPermiso}
            vacio="Nadie salió con permiso"
            detalle={(p) => <span title={p.dia.permisoSalida?.motivo ?? undefined}>salió {formatHora(p.dia.salida)}</span>}
          />
          <Grupo
            posicion={5}
            titulo="Ausencias autorizadas"
            icono={ESTADOS.vacaciones.icono}
            texto={ESTADOS.vacaciones.texto}
            tono={ESTADOS.vacaciones.badge}
            personas={g.ausencias}
            vacio="Sin vacaciones, incapacidades ni justificadas"
            detalle={(p) => ESTADOS[p.dia.estado].etiqueta}
          />
          {/* El tiempo extra va a lo ancho: suele ocurrir al final del día y casi siempre es corto. */}
          <Grupo
            posicion={6}
            titulo="Tiempo extra"
            icono={TimerIcon}
            texto="text-primary"
            tono="bg-primary/[0.07] text-primary ring-1 ring-inset ring-primary/15"
            personas={g.extra}
            vacio="Nadie en tiempo extra"
            ancho
            className="md:col-span-2 xl:col-span-3"
            detalle={(p) =>
              p.dia.extra && !p.dia.extra.fin
                ? `desde ${formatHora(p.dia.extra.cuentaDesde ?? p.dia.extra.inicio)}`
                : `+${formatDuracion(p.dia.minutosExtra)}`
            }
          />
        </div>
      )}
    </div>
  )
}

export default PanelDeHoy
