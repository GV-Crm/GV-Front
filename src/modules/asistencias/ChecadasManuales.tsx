import { useState, type FormEvent } from 'react'
import { ClockPlusIcon, HandIcon, Loader2Icon, LogInIcon, LogOutIcon, TimerIcon, TimerOffIcon, Trash2Icon, type LucideIcon } from 'lucide-react'
import { quitarChecadaManual, registrarChecadasManuales, type HorasManuales } from './api'
import { formatHora, horaMas } from './formatHora'
import type { ChecadaManual, DiaCalendario, TipoChecadaManual } from './types'
import { usePuede } from '@/auth/permisos'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

const MAX_MOTIVO = 200

const TIPOS: { tipo: TipoChecadaManual; campo: keyof HorasManuales; nombre: string; icono: LucideIcon }[] = [
  { tipo: 'entrada', campo: 'entrada', nombre: 'Entrada', icono: LogInIcon },
  { tipo: 'salida', campo: 'salida', nombre: 'Salida', icono: LogOutIcon },
  { tipo: 'inicio_extra', campo: 'inicioExtra', nombre: 'Inicio de tiempo extra', icono: TimerIcon },
  { tipo: 'fin_extra', campo: 'finExtra', nombre: 'Fin de tiempo extra', icono: TimerOffIcon },
]
const nombreTipo = (tipo: TipoChecadaManual) => TIPOS.find((t) => t.tipo === tipo)?.nombre ?? tipo

/** El tiempo extra cuenta 10 min después de su hora de salida de ese día (igual que en el backend, jornada.ts). */
function limiteExtra(dia: DiaCalendario) {
  if (dia.horario === null) return null
  const salida = dia.horario?.salida
  if (salida) return horaMas(salida, 10).padStart(5, '0')
  // Respuesta sin horario (backend anterior): horario general.
  const [a, m, d] = dia.fecha.split('-').map(Number)
  const semana = new Date(a, m - 1, d).getDay()
  if (semana === 0) return null
  return semana === 6 ? '14:10' : '18:10'
}

function FilaChecada({ checada, puedeQuitar, onQuitada }: { checada: ChecadaManual; puedeQuitar: boolean; onQuitada: () => void }) {
  const [quitando, setQuitando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const Icono = TIPOS.find((t) => t.tipo === checada.Tipo)?.icono ?? HandIcon

  async function quitar() {
    if (!window.confirm(`¿Quitar la ${nombreTipo(checada.Tipo).toLowerCase()} de las ${formatHora(checada.FechaHora)} registrada a mano?`)) return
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
      <Icono className="mt-0.5 size-4 shrink-0 text-sky-700 dark:text-sky-300" />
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
        <Button variant="ghost" size="icon-sm" aria-label="Quitar esta checada" title="Quitar" disabled={quitando} onClick={quitar}>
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
    <div className="space-y-2 rounded-lg border border-sky-200 bg-sky-50/60 px-3 py-2 dark:border-sky-500/30 dark:bg-sky-500/10">
      <p className="flex items-center gap-2 text-xs font-semibold text-sky-800 dark:text-sky-300">
        <HandIcon className="size-4" />
        Checadas registradas a mano
      </p>

      {registradas.length > 0 ? (
        <ul className="divide-y divide-sky-200/70 dark:divide-sky-500/20">
          {registradas.map((c) => (
            <FilaChecada key={c.id} checada={c} puedeQuitar={puede} onQuitada={onCambio} />
          ))}
        </ul>
      ) : (
        <p className="text-xs text-muted-foreground">Si el checador falló, registra aquí las horas que faltan.</p>
      )}

      {puede && disponibles.length > 0 && !abierto && (
        <Button variant="outline" size="sm" className="w-full bg-card" onClick={() => setAbierto(true)}>
          <ClockPlusIcon data-icon="inline-start" />
          Registrar checada a mano
        </Button>
      )}

      {puede && abierto && (
        <form onSubmit={registrar} className="space-y-3 border-t border-sky-200 pt-3 dark:border-sky-500/30">
          <p className="text-xs text-muted-foreground">
            Llena solo las horas que el checador no registró (hora de México). El día se vuelve a calcular con ellas: asistencia,
            retardo, falta y tiempo extra.
            {limite && ` El tiempo extra cuenta después de las ${limite}.`}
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
                  min={t.tipo === 'inicio_extra' && limite ? limite : undefined}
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
              {enviando ? <Loader2Icon data-icon="inline-start" className="animate-spin" /> : <ClockPlusIcon data-icon="inline-start" />}
              Registrar
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}

export default ChecadasManuales
