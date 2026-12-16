import { useState, type FormEvent } from 'react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { CalendarClockIcon, CheckIcon, Loader2Icon, Trash2Icon, CopyIcon, RotateCcwIcon } from 'lucide-react'
import { getHorario, guardarHorario, quitarHorario, type HorarioEmpleado } from './api'
import { fechaDesdeClave } from './formatHora'
import type { HorarioDia } from './types'
import { cn } from 'cn'
import { usePuede } from '@/auth/permisos'
import Ayuda from '@/components/Ayuda'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { confirmar } from '@/lib/confirmar'
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'

/** Índices de la semana (0 = domingo) en el orden en que se muestran: de lunes a domingo. */
const ORDEN = [1, 2, 3, 4, 5, 6, 0]
const NOMBRE = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
const CORTO = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']

/** "08:00" → "8:00" */
const hora = (h: string) => h.replace(/^0(\d)/, '$1')
const minutos = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5))
const mismoDia = (a: HorarioDia, b: HorarioDia) =>
  a === null || b === null ? a === b : a.entrada === b.entrada && a.salida === b.salida

/** "Lun–Vie 8:00–18:00 · Sáb 8:00–14:00 · Dom descanso": junta los días seguidos con el mismo horario. */
function resumenHorario(dias: HorarioDia[]): string {
  const grupos: { desde: number; hasta: number; dia: HorarioDia }[] = []
  for (const i of ORDEN) {
    const ultimo = grupos.at(-1)
    if (ultimo && mismoDia(ultimo.dia, dias[i] ?? null)) ultimo.hasta = i
    else grupos.push({ desde: i, hasta: i, dia: dias[i] ?? null })
  }
  return grupos
    .map(({ desde, hasta, dia }) => {
      const nombre = desde === hasta ? CORTO[desde] : `${CORTO[desde]}–${CORTO[hasta]}`
      return `${nombre} ${dia ? `${hora(dia.entrada)}–${hora(dia.salida)}` : 'descanso'}`
    })
    .join(' · ')
}

/** Horas de trabajo a la semana. */
function horasSemana(dias: HorarioDia[]) {
  const total = dias.reduce((s, d) => s + (d ? Math.max(0, minutos(d.salida) - minutos(d.entrada)) : 0), 0)
  const h = Math.floor(total / 60)
  const m = total % 60
  return m ? `${h} h ${m} min` : `${h} h`
}

const fechaLarga = (clave: string) => format(fechaDesdeClave(clave), "d 'de' MMMM yyyy", { locale: es })

/** Los 7 días en una lista de lunes a domingo (solo lectura). */
function TablaHorario({ dias }: { dias: HorarioDia[] }) {
  return (
    <ul className="divide-y rounded-lg border bg-card text-[0.8125rem]">
      {ORDEN.map((i) => {
        const dia = dias[i]
        return (
          <li key={i} className="flex h-9 items-center justify-between gap-3 px-3">
            <span className="font-medium">{NOMBRE[i]}</span>
            {dia ? (
              <span className="tabular-nums">
                {hora(dia.entrada)} a {hora(dia.salida)}
              </span>
            ) : (
              <span className="text-muted-foreground">Descanso</span>
            )}
          </li>
        )
      })}
    </ul>
  )
}

type DiaForm = { trabaja: boolean; entrada: string; salida: string }

const aForm = (dias: HorarioDia[]): DiaForm[] =>
  dias.map((d) => ({ trabaja: d !== null, entrada: d?.entrada ?? '08:00', salida: d?.salida ?? '18:00' }))

/** Editor de los 7 días: si trabaja ese día, y su hora de entrada y de salida. */
function EditorDias({
  dias,
  onCambio,
  general,
  disabled,
}: {
  dias: DiaForm[]
  onCambio: (dias: DiaForm[]) => void
  general: HorarioDia[]
  disabled: boolean
}) {
  const cambiar = (i: number, cambio: Partial<DiaForm>) => onCambio(dias.map((d, j) => (j === i ? { ...d, ...cambio } : d)))
  // Copia el horario del lunes a martes, miércoles, jueves y viernes.
  const copiarLunes = () => onCambio(dias.map((d, j) => (j >= 2 && j <= 5 ? { ...dias[1] } : d)))

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1">
        <h3 className="mr-auto text-[0.8125rem] font-semibold">Semana</h3>
        <Button
          type="button"
          variant="ghost"
          size="xs"
          className="text-muted-foreground"
          disabled={disabled}
          onClick={copiarLunes}
          title="Copia el horario del lunes a martes, miércoles, jueves y viernes"
        >
          <CopyIcon data-icon="inline-start" />
          Lunes a Lun–Vie
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="xs"
          className="text-muted-foreground"
          disabled={disabled}
          onClick={() => onCambio(aForm(general))}
        >
          <RotateCcwIcon data-icon="inline-start" />
          Horario general
        </Button>
      </div>
      <ul className="divide-y rounded-lg border bg-card">
        {ORDEN.map((i) => {
          const dia = dias[i]
          return (
            <li
              key={i}
              className={cn(
                'grid min-h-10 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-3 py-1 sm:grid-cols-[8rem_minmax(0,1fr)]',
                !dia.trabaja && 'bg-muted/30',
              )}
            >
              <label
                className={cn('flex items-center gap-2 text-[0.8125rem] font-medium', !dia.trabaja && 'text-muted-foreground')}
              >
                <input
                  type="checkbox"
                  className="size-4 accent-primary"
                  checked={dia.trabaja}
                  disabled={disabled}
                  onChange={(e) => cambiar(i, { trabaja: e.target.checked })}
                />
                {NOMBRE[i]}
              </label>
              {dia.trabaja ? (
                <div className="col-span-2 flex items-center gap-2 sm:col-span-1 sm:justify-end">
                  <Input
                    type="time"
                    aria-label={`Entrada del ${NOMBRE[i].toLowerCase()}`}
                    value={dia.entrada}
                    disabled={disabled}
                    required
                    onChange={(e) => cambiar(i, { entrada: e.target.value })}
                    className="h-7 min-w-0 px-2 text-[0.8125rem] tabular-nums sm:w-32"
                  />
                  <span className="text-xs text-muted-foreground">a</span>
                  <Input
                    type="time"
                    aria-label={`Salida del ${NOMBRE[i].toLowerCase()}`}
                    value={dia.salida}
                    disabled={disabled}
                    required
                    onChange={(e) => cambiar(i, { salida: e.target.value })}
                    className="h-7 min-w-0 px-2 text-[0.8125rem] tabular-nums sm:w-32"
                  />
                </div>
              ) : (
                <span className="text-[0.8125rem] text-muted-foreground sm:text-right">Descanso</span>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

type Props = {
  uuid: string
  nombre: string
  /** Fecha de ingreso: el horario no puede empezar antes. */
  ingreso?: string | null
  /** Su horario de hoy, para el resumen del botón (variante "chip"). */
  horarioSemanal?: HorarioDia[]
  /** "chip": texto con el resumen del horario · "icono": botón con ícono (lista de trabajadores). */
  variante?: 'chip' | 'icono'
  onCambio?: () => void
}

/**
 * Horario de entrada y salida de un trabajador: lo muestra y, con el permiso "editar Horario", lo cambia.
 * Cada cambio aplica desde una fecha: los días anteriores se siguen calificando con el horario que tenían.
 * Todo se cuenta desde su hora: la entrada se registra desde 1 h antes, retardo a los 15 min, falta a los 30 min, y el
 * tiempo extra corre desde su hora de salida, sin tolerancia, hasta las 23:59 (si checa para abrirlo y para cerrarlo).
 */
function HorarioTrabajador({ uuid, nombre, ingreso, horarioSemanal, variante = 'chip', onCambio }: Props) {
  const puedeEditar = usePuede('editar', 'Horario')
  const [abierto, setAbierto] = useState(false)
  const [datos, setDatos] = useState<HorarioEmpleado | null>(null)
  const [dias, setDias] = useState<DiaForm[]>([])
  const [desde, setDesde] = useState('')
  const [cargando, setCargando] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function cargar() {
    setCargando(true)
    setError(null)
    try {
      const h = await getHorario(uuid)
      setDatos(h)
      setDias(aForm(h.actual))
      setDesde(ingreso && ingreso > h.hoy ? ingreso : h.hoy)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar el horario')
    } finally {
      setCargando(false)
    }
  }

  function cambiarAbierto(valor: boolean) {
    setAbierto(valor)
    if (valor) void cargar()
  }

  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const semana: HorarioDia[] = dias.map((d) => (d.trabaja ? { entrada: d.entrada, salida: d.salida } : null))
    const mal = ORDEN.find((i) => semana[i] && minutos(semana[i]!.salida) - minutos(semana[i]!.entrada) < 60)
    if (mal !== undefined) {
      setError(`El ${NOMBRE[mal].toLowerCase()}: la salida debe ser al menos 1 hora después de la entrada`)
      return
    }
    if (semana.every((d) => d === null)) {
      setError('Elige al menos un día de trabajo')
      return
    }
    setGuardando(true)
    setError(null)
    try {
      await guardarHorario(uuid, { vigenteDesde: desde, dias: semana })
      onCambio?.()
      setAbierto(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el horario')
    } finally {
      setGuardando(false)
    }
  }

  async function quitar(vigenteDesde: string) {
    if (
      !(await confirmar({
        titulo: `¿Quitar el horario que aplica desde el ${fechaLarga(vigenteDesde)}?`,
        detalle: 'Desde ese día vuelve a aplicar el horario anterior.',
      }))
    )
      return
    setGuardando(true)
    setError(null)
    try {
      await quitarHorario(uuid, vigenteDesde)
      onCambio?.()
      await cargar()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo quitar el horario')
    } finally {
      setGuardando(false)
    }
  }

  const hoy = datos?.hoy ?? ''
  const versiones = [...(datos?.versiones ?? [])].reverse()
  const vigente = datos?.versiones.filter((v) => v.vigenteDesde <= hoy).at(-1)?.vigenteDesde
  const retroactivo = !!desde && !!hoy && desde < hoy
  const semanaForm: HorarioDia[] = dias.map((d) => (d.trabaja ? { entrada: d.entrada, salida: d.salida } : null))

  const disparador =
    variante === 'icono' ? (
      <Button
        variant="ghost"
        size="icon-sm"
        className="text-muted-foreground"
        aria-label={`Horario de ${nombre}`}
        data-ayuda={horarioSemanal ? `Horario: ${resumenHorario(horarioSemanal)}` : 'Horario'}
      />
    ) : (
      <button
        type="button"
        className="inline-flex max-w-full items-center gap-1.5 rounded-full border bg-card px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        title={puedeEditar ? 'Ver o cambiar su horario' : 'Ver su horario'}
      />
    )

  return (
    <Dialog open={abierto} onOpenChange={cambiarAbierto}>
      <DialogTrigger render={disparador}>
        <CalendarClockIcon className={variante === 'chip' ? 'size-3.5 shrink-0' : undefined} />
        {variante === 'chip' && <span className="truncate">{horarioSemanal ? resumenHorario(horarioSemanal) : 'Horario'}</span>}
      </DialogTrigger>

      <DialogContent className="sm:max-w-xl">
        <form onSubmit={guardar} className="flex min-h-0 flex-1 flex-col">
          <DialogHeader>
            <DialogTitle>Horario de {nombre}</DialogTitle>
            <DialogDescription className="flex items-center gap-1">
              Retardo a los 15 min de su entrada, falta a los 30.
              <Ayuda etiqueta="Cómo se califica">
                La entrada se registra desde 1 h antes de su hora (lo de antes no cuenta). Retardo después de 15 min de su hora de
                entrada y falta después de 30 min. El tiempo extra se cuenta desde su hora de salida, sin tolerancia, si checa
                para abrirlo y para cerrarlo, hasta las 23:59. En la semana solo cuentan las horas extra completas de cada día.
              </Ayuda>
            </DialogDescription>
          </DialogHeader>

          <DialogBody className="flex flex-col gap-5">
            {cargando || !datos ? (
              error ? null : (
                <div className="space-y-2">
                  {Array.from({ length: 7 }, (_, i) => (
                    <Skeleton key={i} className="h-10 w-full" />
                  ))}
                </div>
              )
            ) : puedeEditar ? (
              <>
                <div className="space-y-1.5">
                  <EditorDias dias={dias} onCambio={setDias} general={datos.general} disabled={guardando} />
                  <p className="text-xs text-muted-foreground tabular-nums">{horasSemana(semanaForm)} a la semana</p>
                </div>
                {/* Desde cuándo aplica: en una fila, con la consecuencia justo debajo. */}
                <div className="flex flex-col gap-1.5 border-t pt-4">
                  <label className="flex items-center justify-between gap-3 text-[0.8125rem] font-semibold">
                    Aplica desde
                    <Input
                      type="date"
                      required
                      value={desde}
                      min={ingreso ?? undefined}
                      disabled={guardando}
                      onChange={(e) => setDesde(e.target.value)}
                      className="w-40 font-normal"
                    />
                  </label>
                  <p className={cn('text-xs', retroactivo ? 'text-amber-700 dark:text-amber-400' : 'text-muted-foreground')}>
                    {retroactivo
                      ? 'Fecha pasada: los días desde esa fecha se vuelven a calificar con este horario.'
                      : 'Los días anteriores conservan el horario que tenían.'}
                  </p>
                </div>
              </>
            ) : (
              <>
                <TablaHorario dias={datos.actual} />
                <p className="text-xs text-muted-foreground">{horasSemana(datos.actual)} a la semana</p>
              </>
            )}

            {datos && versiones.length > 0 && (
              <section className="space-y-2 border-t pt-4">
                <h3 className="text-[0.8125rem] font-semibold">Historial</h3>
                <ul className="divide-y rounded-lg border text-[0.8125rem]">
                  {versiones.map((v) => {
                    const programado = v.vigenteDesde > hoy
                    return (
                      <li key={v.vigenteDesde} className="group flex items-center gap-2 px-3 py-2">
                        <div className="min-w-0 flex-1">
                          <p className="flex flex-wrap items-center gap-2 font-medium">
                            Desde el {fechaLarga(v.vigenteDesde)}
                            {v.vigenteDesde === vigente && (
                              <span className="rounded-md bg-primary/10 px-1.5 py-0.5 text-xs font-medium text-primary">
                                Vigente
                              </span>
                            )}
                            {programado && (
                              <span className="rounded-md bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground">
                                Programado
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-muted-foreground">{resumenHorario(v.dias)}</p>
                        </div>
                        {puedeEditar && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            className="text-muted-foreground hover:text-destructive sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
                            aria-label={`Quitar el horario desde el ${fechaLarga(v.vigenteDesde)}`}
                            data-ayuda="Quitar este horario"
                            disabled={guardando}
                            onClick={() => quitar(v.vigenteDesde)}
                          >
                            <Trash2Icon />
                          </Button>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </section>
            )}

            {error && (
              <p role="alert" className="text-[0.8125rem] text-destructive">
                {error}
              </p>
            )}
          </DialogBody>

          <DialogFooter>
            <DialogClose render={<Button type="button" variant="ghost" />}>{puedeEditar ? 'Cancelar' : 'Cerrar'}</DialogClose>
            {puedeEditar && (
              <Button type="submit" disabled={guardando || cargando || !datos}>
                {guardando ? (
                  <Loader2Icon data-icon="inline-start" className="animate-spin" />
                ) : (
                  <CheckIcon data-icon="inline-start" />
                )}
                Guardar horario
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export default HorarioTrabajador
