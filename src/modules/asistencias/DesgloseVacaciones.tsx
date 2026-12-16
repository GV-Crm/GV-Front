import { useState } from 'react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { CalendarCheckIcon, CheckIcon, CopyIcon, MailIcon, MoonIcon, PartyPopperIcon, type LucideIcon } from 'lucide-react'
import { cn } from 'cn'
import { diaDeRegreso, rachaMasLarga, type DiaDelRango } from './conteo-vacaciones'
import { describirFechas, fechaDesdeClave } from './formatHora'
import type { HorarioDia } from './types'
import Ayuda from '@/components/Ayuda'
import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'

const pesos = (monto: number) => monto.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' })
const largo = (clave: string) => format(fechaDesdeClave(clave), "d 'de' MMMM 'de' yyyy", { locale: es })

function Cifra({ icono: Icono, valor, etiqueta, clase }: { icono: LucideIcon; valor: number; etiqueta: string; clase: string }) {
  return (
    <span className={cn('flex items-center gap-1.5', valor === 0 && 'opacity-50')} title={etiqueta}>
      <span className={cn('flex size-6 items-center justify-center rounded-md', clase)}>
        <Icono className="size-3.5" />
      </span>
      <span className="font-semibold tabular-nums">{valor}</span>
      <span className="text-xs text-muted-foreground">{etiqueta}</span>
    </span>
  )
}

type Props = {
  /** Los días que se van a pedir (ya sin descansos ni festivos). */
  fechas: string[]
  /** Todos los días del rango (solo en días seguidos), para explicar cuáles no cuentan. */
  rango?: DiaDelRango[]
  horarioSemanal?: HorarioDia[]
  /** null si no tiene salario capturado o no se puede ver. */
  salarioDiario: number | null
  porcentajePrima: number
  nombre: string
  ingreso: string
  anioDeServicio: number | null
}

/**
 * Debajo del formulario de vacaciones: qué días cuentan y cuáles no (descanso semanal o festivo, arts. 74 y 76),
 * si incluye 12 días continuos (art. 78), cuánto se le paga con su prima (art. 80) y la solicitud para Recursos Humanos.
 */
function DesgloseVacaciones({ fechas, rango = [], horarioSemanal, salarioDiario, porcentajePrima, nombre, ingreso, anioDeServicio }: Props) {
  const [abierta, setAbierta] = useState(false)
  const [copiada, setCopiada] = useState(false)
  if (fechas.length === 0) return null

  const descansos = rango.filter((d) => d.tipo === 'descanso').length
  const festivos = rango.filter((d) => d.tipo === 'festivo')
  const continuos = rachaMasLarga(fechas, horarioSemanal)
  const pago = salarioDiario ? salarioDiario * fechas.length : null
  const prima = pago !== null ? pago * (porcentajePrima / 100) : null
  const regreso = diaDeRegreso(fechas[fechas.length - 1], horarioSemanal)
  // Días seguidos: "del 29 de enero al 3 de febrero de 2027". Salteados: cada fecha.
  const periodo =
    fechas.length === 1
      ? `el ${largo(fechas[0])}`
      : rango.length > 0
        ? `del ${largo(fechas[0])} al ${largo(fechas[fechas.length - 1])}`
        : `los días ${describirFechas(fechas)} de ${fechaDesdeClave(fechas[fechas.length - 1]).getFullYear()}`

  const solicitud = [
    `Asunto: Solicitud de vacaciones – ${nombre}`,
    '',
    'Estimado equipo de Recursos Humanos:',
    '',
    `Por medio del presente solicito disfrutar ${fechas.length} ${fechas.length === 1 ? 'día' : 'días'} de vacaciones, ${periodo}, ` +
      `${anioDeServicio ? `correspondientes a mi ${anioDeServicio}.º año de servicios` : 'a cuenta de los días que me corresponden'} (fecha de ingreso: ${largo(ingreso)}), ` +
      'conforme a los artículos 76, 78 y 81 de la Ley Federal del Trabajo. Solo se cuentan días laborables; mis días de descanso y los festivos oficiales del artículo 74 no se descuentan.',
    '',
    `Me reincorporaré el ${largo(regreso)}.`,
    '',
    `Asimismo, solicito el pago de la prima vacacional correspondiente, de al menos el ${porcentajePrima}% sobre los salarios de dicho periodo (artículo 80).`,
    '',
    'Quedo en espera de su confirmación.',
    '',
    'Atentamente,',
    nombre,
  ].join('\n')

  async function copiar() {
    await navigator.clipboard.writeText(solicitud)
    setCopiada(true)
    setTimeout(() => setCopiada(false), 2000)
  }

  return (
    <div className="space-y-3 rounded-lg border bg-muted/30 p-3 text-sm">
      {/* Qué cuenta y qué no, en cifras con ícono. */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Cifra icono={CalendarCheckIcon} valor={fechas.length} etiqueta="cuentan" clase="bg-primary/10 text-primary" />
        {rango.length > 0 && (
          <>
            <Cifra icono={MoonIcon} valor={descansos} etiqueta="descanso" clase="bg-muted text-muted-foreground" />
            <Cifra
              icono={PartyPopperIcon}
              valor={festivos.length}
              etiqueta={festivos.length === 1 ? 'festivo' : 'festivos'}
              clase="bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300"
            />
          </>
        )}
        <Ayuda etiqueta="Qué días cuentan">
          Solo cuentan los días que le toca trabajar (art. 76). No se descuentan sus días de descanso semanal ni los festivos oficiales
          del art. 74.
        </Ayuda>
      </div>

      {festivos.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {festivos.map((f) => (
            <li key={f.fecha} className="rounded-md bg-amber-50 px-2 py-0.5 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
              {format(fechaDesdeClave(f.fecha), "EEE d 'de' MMM", { locale: es })} · {f.motivo}
            </li>
          ))}
        </ul>
      )}

      {/* Art. 78: al menos 12 días continuos si así lo quiere; también los puede repartir. */}
      {fechas.length >= 12 && (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          {continuos >= 12 ? <CheckIcon className="size-3.5 text-emerald-600" /> : <CalendarCheckIcon className="size-3.5" />}
          {continuos >= 12 ? 'Incluye 12 días continuos' : `Repartidas: ${continuos} días seguidos como máximo`}
          <Ayuda etiqueta="Días continuos">
            Art. 78: tiene derecho a disfrutar al menos 12 días continuos, o a repartirlos como lo pida.
          </Ayuda>
        </p>
      )}

      {pago !== null && prima !== null && (
        <dl className="grid grid-cols-2 gap-2 border-t pt-3">
          <div>
            <dt className="text-xs text-muted-foreground">Salario de esos días</dt>
            <dd className="font-semibold tabular-nums">{pesos(pago)}</dd>
          </div>
          <div>
            <dt className="flex items-center gap-1 text-xs text-muted-foreground">
              Prima vacacional ({porcentajePrima}%)
              <Ayuda>Art. 80: al menos 25% sobre el salario de los días de vacaciones. Montos brutos, antes de impuestos.</Ayuda>
            </dt>
            <dd className="font-semibold tabular-nums">{pesos(prima)}</dd>
          </div>
        </dl>
      )}

      <Button type="button" variant="outline" size="sm" className="w-full bg-card" onClick={() => setAbierta(true)}>
        <MailIcon data-icon="inline-start" />
        Solicitud para Recursos Humanos
      </Button>

      <Dialog open={abierta} onOpenChange={setAbierta}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Solicitud de vacaciones</DialogTitle>
            <DialogDescription>Cópiala y envíala por correo o imprímela para que la firme.</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <pre className="rounded-lg border bg-muted/30 p-4 font-sans text-[0.8125rem] leading-relaxed whitespace-pre-wrap">{solicitud}</pre>
          </DialogBody>
          <DialogFooter>
            <Button type="button" onClick={copiar}>
              {copiada ? <CheckIcon data-icon="inline-start" /> : <CopyIcon data-icon="inline-start" />}
              {copiada ? 'Copiada' : 'Copiar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default DesgloseVacaciones
