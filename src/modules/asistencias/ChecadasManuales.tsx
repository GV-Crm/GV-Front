import { useState, type FormEvent } from 'react'
import {
  ClockPlusIcon,
  HandIcon,
  Loader2Icon,
  LogInIcon,
  LogOutIcon,
  TimerIcon,
  TimerOffIcon,
  Trash2Icon,
  type LucideIcon,
} from 'lucide-react'
import { quitarChecadaManual, registrarChecadasManuales, type HorasManuales } from './api'
import { formatHora } from './formatHora'
import type { ChecadaManual, DiaCalendario, TipoChecadaManual } from './types'
import { usePuede } from '@/auth/permisos'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import Ayuda from '@/components/Ayuda'
import { confirmar } from '@/lib/confirmar'

const MAX_MOTIVO = 200

const TIPOS: { tipo: TipoChecadaManual; campo: keyof HorasManuales; nombre: string; icono: LucideIcon }[] = [
  { tipo: 'entrada', campo: 'entrada', nombre: 'Entrada', icono: LogInIcon },
  { tipo: 'salida', campo: 'salida', nombre: 'Salida', icono: LogOutIcon },
  { tipo: 'inicio_extra', campo: 'inicioExtra', nombre: 'Inicio de tiempo extra', icono: TimerIcon },
  { tipo: 'fin_extra', campo: 'finExtra', nombre: 'Fin de tiempo extra', icono: TimerOffIcon },
]
const nombreTipo = (tipo: TipoChecadaManual) => TIPOS.find((t) => t.tipo === tipo)?.nombre ?? tipo

/** La entrada se registra desde 1 h antes de su hora de entrada (igual que en el backend, jornada.ts). */
function minimoDeEntrada(dia: DiaCalendario) {
  const entrada = dia.horario?.entrada
  if (!entrada) return null
  const [h, m] = entrada.split(':').map(Number)
  const minutos = Math.max(h * 60 + m - 60, 0)
  return `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`
}

/** El tiempo extra se abre a partir de su hora de salida de ese día y se cuenta desde ahí (igual que en el backend, jornada.ts). */
function limiteExtra(dia: DiaCalendario) {
  if (dia.horario === null) return null
  const salida = dia.horario?.salida
  if (salida) return salida.padStart(5, '0')
  // Respuesta sin horario (backend anterior): horario general.
  const [a, m, d] = dia.fecha.split('-').map(Number)
  const semana = new Date(a, m - 1, d).getDay()
  if (semana === 0) return null
  return semana === 6 ? '14:00' : '18:00'
}

function FilaChecada({
  checada,
  puedeQuitar,
  onQuitada,
}: {
  checada: ChecadaManual
  puedeQuitar: boolean
  onQuitada: () => void
}) {
  const [quitando, setQuitando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const Icono = TIPOS.find((t) => t.tipo === checada.Tipo)?.icono ?? HandIcon

  async function quitar() {
    if (
      !(await confirmar(
        `¿Quitar la ${nombreTipo(checada.Tipo).toLowerCase()} de las ${formatHora(checada.FechaHora)} registrada a mano?`,
      ))
    )
      return
    setQuitando(true)
    setError(null)
    try {
      await quitarChecadaManual(checada.id)
      onQuitada()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo quitar')
      setQuitando(false)
    }
  }

  return (
    <li className="flex items-start gap-2 py-2">
      <Icono className="mt-0.5 size-4 shrink-0 text-foreground" />
      <div className="min-w-0 flex-1 text-sm">
        <p className="flex items-baseline justify-between gap-2">
          <span>{nombreTipo(checada.Tipo)}</span>
          <span className="font-semibold tabular-nums">{formatHora(checada.FechaHora)}</span>
        </p>
        <p className="text-xs break-words text-muted-foreground">
          {checada.Motivo}
          {checada.RegistradoPor && ` · registró ${checada.RegistradoPor}`}
        </p>
        {error && <p className="text-xs text-destructive">{error}</p>}
      </div>
      {puedeQuitar && (
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Quitar esta checada"
          data-ayuda="Quitar"
          disabled={quitando}
          onClick={quitar}
        >
          {quitando ? <Loader2Icon className="animate-spin" /> : <Trash2Icon />}
        </Button>
      )}
    </li>
  )
}

/**
 * Checadas a mano de un día: las que ya se registraron (con motivo y quién) y, con el permiso
 * "registrar Checada", el formulario para registrar la entrada, la salida o el tiempo extra cuando el checador falló.
 */
function ChecadasManuales({ uuid, dia, hoy, onCambio }: { uuid: string; dia: DiaCalendario; hoy: string; onCambio: () => void }) {
  const puede = usePuede('registrar', 'Checada')
  const registradas = dia.checadasManuales ?? []
  const [abierto, setAbierto] = useState(false)
  const [horas, setHoras] = useState<HorasManuales>({})
  const [motivo, setMotivo] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const limite = limiteExtra(dia)
  const minimoEntrada = minimoDeEntrada(dia)
  // Solo se ofrecen los tipos que no tiene ya a mano ese día (y en su día de descanso no hay tiempo extra).
  const disponibles = TIPOS.filter(
    (t) => !registradas.some((r) => r.Tipo === t.tipo) && (limite || (t.tipo !== 'inicio_extra' && t.tipo !== 'fin_extra')),
  )
  const llenas = Object.values(horas).filter(Boolean).length
  const futuro = dia.fecha > hoy

  if (futuro || (registradas.length === 0 && !puede)) return null

  async function registrar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setEnviando(true)
    setError(null)
    try {
      await registrarChecadasManuales(uuid, dia.fecha, horas, motivo.trim())
      setHoras({})
      setMotivo('')
      setAbierto(false)
      onCambio()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="space-y-2 rounded-lg border border-border bg-muted/40 px-3 py-2 dark:bg-muted/400/10">
      <p className="flex items-center gap-2 text-xs font-semibold text-foreground">
        <HandIcon className="size-4" />
        Checadas registradas a mano
      </p>

      {registradas.length > 0 ? (
        <ul className="divide-y divide-border">
          {registradas.map((c) => (
            <FilaChecada key={c.id} checada={c} puedeQuitar={puede} onQuitada={onCambio} />
          ))}
        </ul>
      ) : null}

      {puede && disponibles.length > 0 && !abierto && (
        <Button variant="outline" size="sm" className="w-full bg-card" onClick={() => setAbierto(true)}>
          <ClockPlusIcon data-icon="inline-start" />
          Registrar checada a mano
        </Button>
      )}

      {puede && abierto && (
        <form onSubmit={registrar} className="space-y-3 border-t border-border pt-3">
          <p className="flex items-center gap-1 text-xs font-medium">
            Horas que faltan
            <Ayuda>
              Llena solo las horas que el checador no registró (hora de México). El día se vuelve a calcular con ellas:
              asistencia, retardo, falta y tiempo extra.
              {limite && ` El tiempo extra se cuenta desde su hora de salida (${limite}) y se registra hasta las 23:59.`}
              {minimoEntrada && ` La entrada, desde las ${minimoEntrada}.`}
            </Ayuda>
          </p>
          <div className="grid grid-cols-2 gap-2">
            {disponibles.map((t) => (
              <label key={t.tipo} className="flex flex-col gap-1 text-xs font-medium">
                <span className="flex items-center gap-1">
                  <t.icono className="size-3.5" />
                  {t.nombre}
                </span>
                <Input
                  type="time"
                  value={horas[t.campo] ?? ''}
                  min={
                    t.tipo === 'inicio_extra' && limite
                      ? limite
                      : t.tipo === 'entrada' && minimoEntrada
                        ? minimoEntrada
                        : undefined
                  }
                  onChange={(e) => setHoras({ ...horas, [t.campo]: e.target.value || undefined })}
                  className="bg-card"
                />
              </label>
            ))}
          </div>
          <label className="flex flex-col gap-1 text-xs font-medium">
            Motivo (obligatorio)
            <Input
              required
              maxLength={MAX_MOTIVO}
              placeholder="Ej. el checador no reconoció su huella"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              className="bg-card"
            />
          </label>
          {error && (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" disabled={enviando} onClick={() => setAbierto(false)}>
              Cancelar
            </Button>
            <Button type="submit" size="sm" disabled={enviando || llenas === 0 || !motivo.trim()}>
              {enviando ? (
                <Loader2Icon data-icon="inline-start" className="animate-spin" />
              ) : (
                <ClockPlusIcon data-icon="inline-start" />
              )}
              Registrar
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}

export default ChecadasManuales
