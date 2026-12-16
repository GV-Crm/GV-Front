import { useState, type FormEvent } from 'react'
import { CheckIcon, Loader2Icon, Trash2Icon, XIcon } from 'lucide-react'
import { cn } from 'cn'
import { ENTRADA } from '@/lib/animaciones'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { confirmar } from '@/lib/confirmar'

/** Días promedio de un mes (365 / 12), como se usa en nómina: semanal = mensual ÷ 30.4 × 7. */
const DIAS_POR_MES = 30.4

const redondear = (monto: number) => Math.round(monto * 100) / 100
const semanalDe = (mensual: number) => redondear((mensual / DIAS_POR_MES) * 7)
const mensualDe = (semanal: number) => redondear((semanal / 7) * DIAS_POR_MES)
const aNumero = (texto: string) => {
  const limpio = texto.replace(/[$,\s]/g, '')
  return limpio === '' ? null : Number(limpio)
}

/**
 * Formulario del pago fijo (semanal y mensual) de un trabajador, una persona externa o un proveedor.
 * Al escribir uno de los dos montos, el otro se calcula solo (mensual ÷ 30.4 × 7) mientras no se haya cambiado a mano.
 */
function EditorPago({
  nombre,
  que = 'sueldo',
  actual,
  onGuardar,
  onQuitar,
  onCancelar,
}: {
  /** De quién es, para la confirmación al quitar. */
  nombre: string
  /** "sueldo" o "pago". */
  que?: string
  actual: { semanal: number; mensual: number } | null
  onGuardar: (pago: { semanal: number; mensual: number }) => Promise<void>
  onQuitar: () => Promise<void>
  onCancelar: () => void
}) {
  const [mensual, setMensual] = useState(actual ? String(actual.mensual) : '')
  const [semanal, setSemanal] = useState(actual ? String(actual.semanal) : '')
  // El monto que se calcula solo a partir del otro. Al escribirlo a mano, deja de calcularse.
  const [automatico, setAutomatico] = useState<'mensual' | 'semanal' | 'pendiente' | null>(actual ? null : 'pendiente')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function cambiar(campo: 'mensual' | 'semanal', texto: string) {
    const otro = campo === 'mensual' ? 'semanal' : 'mensual'
    ;(campo === 'mensual' ? setMensual : setSemanal)(texto)
    if (automatico === campo) {
      setAutomatico(null)
      return
    }
    // Sin monto previo, el primero que se escribe manda y el otro se calcula.
    if (automatico === 'pendiente') setAutomatico(otro)
    else if (automatico !== otro) return
    const n = aNumero(texto)
    const valor = n !== null && Number.isFinite(n) ? String(campo === 'mensual' ? semanalDe(n) : mensualDe(n)) : ''
    ;(otro === 'mensual' ? setMensual : setSemanal)(valor)
  }

  function recalcular() {
    const n = aNumero(mensual)
    if (n !== null && Number.isFinite(n)) setSemanal(String(semanalDe(n)))
  }

  async function correr(tarea: () => Promise<void>) {
    setEnviando(true)
    setError(null)
    try {
      await tarea()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar')
      setEnviando(false)
    }
  }

  function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const m = aNumero(mensual)
    const s = aNumero(semanal)
    if (m === null || s === null || !Number.isFinite(m) || !Number.isFinite(s) || m < 0 || s < 0) {
      setError('Escribe el pago mensual y el semanal (números de 0 en adelante)')
      return
    }
    correr(() => onGuardar({ semanal: s, mensual: m }))
  }

  async function quitar() {
    if (!(await confirmar(`¿Quitar el ${que} registrado de ${nombre}?`))) return
    correr(onQuitar)
  }

  return (
    <form onSubmit={guardar} className={cn('space-y-3 rounded-lg border bg-muted/30 p-3', ENTRADA)}>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-xs font-medium">
          Pago semanal
          <Input
            inputMode="decimal"
            placeholder="0.00"
            value={semanal}
            onChange={(e) => cambiar('semanal', e.target.value)}
            className="bg-card tabular-nums"
            autoFocus
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Pago mensual
          <Input
            inputMode="decimal"
            placeholder="0.00"
            value={mensual}
            onChange={(e) => cambiar('mensual', e.target.value)}
            className="bg-card tabular-nums"
          />
        </label>
      </div>
      <p className="text-xs text-muted-foreground">
        Semanal = mensual ÷ {DIAS_POR_MES} días × 7. Al registrar uno nuevo se calcula solo; puedes ajustarlo a mano.
        {automatico === null && aNumero(mensual) !== null && (
          <>
            {' '}
            <button type="button" className="font-medium text-primary underline-offset-2 hover:underline" onClick={recalcular}>
              Calcular el semanal desde el mensual
            </button>
          </>
        )}
      </p>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {actual && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="mr-auto text-destructive"
            disabled={enviando}
            onClick={quitar}
          >
            <Trash2Icon data-icon="inline-start" />
            Quitar {que}
          </Button>
        )}
        <Button type="button" variant="ghost" size="sm" disabled={enviando} onClick={onCancelar}>
          <XIcon data-icon="inline-start" />
          Cancelar
        </Button>
        <Button type="submit" size="sm" disabled={enviando}>
          {enviando ? <Loader2Icon data-icon="inline-start" className="animate-spin" /> : <CheckIcon data-icon="inline-start" />}
          Guardar
        </Button>
      </div>
    </form>
  )
}

export default EditorPago
