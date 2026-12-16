import { useMemo, useState, type FormEvent } from 'react'
import { format } from 'date-fns'
import { CalculatorIcon, DownloadIcon, HandCoinsIcon, InfoIcon, Loader2Icon, UserMinusIcon } from 'lucide-react'
import { cn } from 'cn'
import {
  getEmpresaFinanzas,
  getFiniquito,
  getPtu,
  type CalculoFiniquito,
  type CalculoPtu,
  type MotivoBaja,
  type PtuTrabajador,
} from './api'
import { descargarFiniquitoPdf, MOTIVOS } from './finiquitoPdf'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ENTRADA } from '@/lib/animaciones'
import { useSueldos } from './consultas'

const pesos = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' })
const dinero = (n: number) => pesos.format(n)
const CLASE_SELECT =
  'h-8 w-full min-w-0 rounded-md border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-[0.8125rem] dark:bg-input/30'

/**
 * Finanzas → Prestaciones: reparto de utilidades (PTU) y cálculo de finiquito o liquidación.
 * El aguinaldo y la prima vacacional ya se calculan en Apartados y en Asistencias → Vacaciones.
 * Todo es de referencia (montos brutos): el contador revisa y timbra.
 */
function Prestaciones() {
  return (
    <div className="flex flex-col gap-5">
      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <InfoIcon className="mt-px size-3.5 shrink-0" />
        Cálculos de referencia con la Ley Federal del Trabajo, en montos brutos (antes de ISR). Revísalos con el contador antes de
        pagar. El aguinaldo se ve en Apartados y las vacaciones en Asistencias.
      </p>
      <Ptu />
      <Finiquito />
    </div>
  )
}

function Seccion({
  icono: Icono,
  titulo,
  descripcion,
  children,
}: {
  icono: typeof HandCoinsIcon
  titulo: string
  descripcion: string
  children: React.ReactNode
}) {
  return (
    <section className={cn('flex flex-col gap-4 rounded-lg border bg-card p-4 sm:p-5', ENTRADA)}>
      <div className="flex items-start gap-3">
        <Icono className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
        <div>
          <h2 className="font-medium">{titulo}</h2>
          <p className="text-sm text-muted-foreground">{descripcion}</p>
        </div>
      </div>
      {children}
    </section>
  )
}

function MensajeError({ mensaje }: { mensaje: string | null }) {
  if (!mensaje) return null
  return (
    <p role="alert" className="text-sm text-destructive">
      {mensaje}
    </p>
  )
}

// ----------------------------------------------------------------------------------------------------------
// PTU
// ----------------------------------------------------------------------------------------------------------

const MOTIVO_EXCLUIDO: Record<NonNullable<PtuTrabajador['excluido']>, string> = {
  menos_de_60_dias: 'Trabajó menos de 60 días',
  sin_salario: 'Sin salario registrado',
  excluido: 'Quitado a mano (director o gerente general)',
}

function Ptu() {
  const anioActual = new Date().getFullYear()
  const [anio, setAnio] = useState(anioActual - 1)
  const [monto, setMonto] = useState('')
  const [excluir, setExcluir] = useState<string[]>([])
  const [calculo, setCalculo] = useState<CalculoPtu | null>(null)
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function calcular(lista = excluir) {
    setCargando(true)
    setError(null)
    try {
      setCalculo(await getPtu(anio, Number(monto.replace(/[$,\s]/g, '')), lista))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo calcular la PTU')
    } finally {
      setCargando(false)
    }
  }

  function alternar(uuid: string) {
    const lista = excluir.includes(uuid) ? excluir.filter((u) => u !== uuid) : [...excluir, uuid]
    setExcluir(lista)
    void calcular(lista)
  }

  return (
    <Seccion
      icono={HandCoinsIcon}
      titulo="Reparto de utilidades (PTU)"
      descripcion="Se reparte el 10% de la utilidad fiscal del año: la mitad según los días trabajados y la mitad según el salario. Se paga a más tardar el 30 de mayo (empresa) o el 29 de junio (persona física) del año siguiente."
    >
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e: FormEvent) => {
          e.preventDefault()
          void calcular()
        }}
      >
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Año
          <select value={anio} onChange={(e) => setAnio(Number(e.target.value))} className={cn(CLASE_SELECT, 'w-28')}>
            {[anioActual, anioActual - 1, anioActual - 2].map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Monto a repartir
          <Input
            inputMode="decimal"
            placeholder="$0.00"
            value={monto}
            onChange={(e) => setMonto(e.target.value)}
            className="w-44"
            aria-describedby="ayuda-ptu"
          />
        </label>
        <Button type="submit" disabled={cargando || !monto.trim()}>
          {cargando ? (
            <Loader2Icon data-icon="inline-start" className="animate-spin" />
          ) : (
            <CalculatorIcon data-icon="inline-start" />
          )}
          Calcular
        </Button>
        <p id="ayuda-ptu" className="basis-full text-xs text-muted-foreground">
          El monto lo da el contador con la declaración anual (10% de la utilidad fiscal).
        </p>
      </form>

      <MensajeError mensaje={error} />

      {calculo && (
        <>
          <dl className="grid grid-cols-2 gap-3 rounded-lg bg-muted/40 p-3 sm:grid-cols-4">
            <Dato etiqueta="A repartir" valor={dinero(calculo.montoTotal)} />
            <Dato etiqueta="Repartido" valor={dinero(calculo.repartido)} />
            <Dato etiqueta="Sobrante por tope" valor={dinero(calculo.sobrantePorTope)} />
            <Dato etiqueta="Participan" valor={String(calculo.participantes)} />
          </dl>
          {calculo.sobrantePorTope > 0 && (
            <p className="text-xs text-muted-foreground">
              El tope es de 3 meses de salario por trabajador (o el promedio de su PTU de los últimos 3 años, si le conviene más).
              Pregunta al contador qué hacer con el sobrante.
            </p>
          )}

          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full min-w-[42rem] text-sm">
              <thead className="bg-muted/50 text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 text-left font-medium">Participa</th>
                  <th className="px-3 py-2 text-left font-medium">Trabajador</th>
                  <th className="px-3 py-2 text-right font-medium">Días</th>
                  <th className="px-3 py-2 text-right font-medium">Salario diario</th>
                  <th className="px-3 py-2 text-right font-medium">Por días</th>
                  <th className="px-3 py-2 text-right font-medium">Por salario</th>
                  <th className="px-3 py-2 text-right font-medium">PTU</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {calculo.detalle.map((d) => (
                  <tr key={d.Uuid} className={cn(d.excluido && 'text-muted-foreground')}>
                    <td className="px-3 py-2">
                      <input
                        type="checkbox"
                        className="size-4 accent-primary"
                        checked={d.excluido !== 'excluido'}
                        disabled={cargando}
                        onChange={() => alternar(d.Uuid)}
                        aria-label={`Incluir a ${d.Nombre} en el reparto`}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <p className="font-medium text-foreground">{d.Nombre}</p>
                      <p className="text-xs text-muted-foreground">
                        {d.excluido
                          ? MOTIVO_EXCLUIDO[d.excluido]
                          : d.faltas
                            ? `${d.faltas} faltas sin justificar no cuentan`
                            : d.Area}
                      </p>
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{d.diasTrabajados}</td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {d.salarioDiario === null ? '—' : dinero(d.salarioDiario)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{dinero(d.porDias)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{dinero(d.porSalario)}</td>
                    <td className="px-3 py-2 text-right font-semibold tabular-nums">
                      {dinero(d.monto)}
                      {d.monto < d.calculado && (
                        <p className="text-xs font-normal text-amber-700 dark:text-amber-400">Topado (3 meses)</p>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground">
            Días del {calculo.desde} al {calculo.hasta}, sin faltas injustificadas. Los trabajadores dados de baja no aparecen
            porque el sistema no guarda su fecha de baja: si trabajaron 60 días o más en el año, también tienen derecho.
          </p>
        </>
      )}
    </Seccion>
  )
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{etiqueta}</dt>
      <dd className="font-semibold tabular-nums">{valor}</dd>
    </div>
  )
}

// ----------------------------------------------------------------------------------------------------------
// Finiquito y liquidación
// ----------------------------------------------------------------------------------------------------------

function Finiquito() {
  const [uuid, setUuid] = useState('')
  const [fecha, setFecha] = useState(() => format(new Date(), 'yyyy-MM-dd'))
  const [motivo, setMotivo] = useState<MotivoBaja>('renuncia')
  const [pendientes, setPendientes] = useState('0')
  const [veinte, setVeinte] = useState(false)
  const [calculo, setCalculo] = useState<CalculoFiniquito | null>(null)
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const consultaSueldos = useSueldos()
  const empleados = useMemo(
    () =>
      [...(consultaSueldos.datos ?? [])].sort((a, b) => Number(b.Activo) - Number(a.Activo) || a.Nombre.localeCompare(b.Nombre)),
    [consultaSueldos.datos],
  )
  const errorLista = consultaSueldos.error && !consultaSueldos.datos ? consultaSueldos.error.message : null

  async function calcular(e: FormEvent) {
    e.preventDefault()
    setCargando(true)
    setError(null)
    try {
      setCalculo(
        await getFiniquito({
          uuid,
          fecha,
          motivo,
          pendientes: Number(pendientes) || 0,
          veinte: motivo === 'despido_injustificado' && veinte,
        }),
      )
    } catch (err) {
      setCalculo(null)
      setError(err instanceof Error ? err.message : 'No se pudo calcular el finiquito')
    } finally {
      setCargando(false)
    }
  }

  async function descargar() {
    if (!calculo) return
    const empresa = await getEmpresaFinanzas().catch(() => ({ nombre: null }))
    await descargarFiniquitoPdf(calculo, empresa.nombre)
  }

  return (
    <Seccion
      icono={UserMinusIcon}
      titulo="Finiquito y liquidación"
      descripcion="Calcula lo que se le debe a un trabajador que se va: partes proporcionales, vacaciones, prima de antigüedad y, si es despido injustificado, la indemnización. Solo calcula: no lo da de baja."
    >
      <form
        onSubmit={calcular}
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_10rem_minmax(0,1fr)_8rem_auto] lg:items-end"
      >
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Trabajador
          <select value={uuid} onChange={(e) => setUuid(e.target.value)} className={CLASE_SELECT} required>
            <option value="">Elige…</option>
            {empleados.map((e) => (
              <option key={e.Uuid} value={e.Uuid}>
                {e.Nombre}
                {!e.Activo ? ' (de baja)' : ''}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Fecha de baja
          <Input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Motivo
          <select value={motivo} onChange={(e) => setMotivo(e.target.value as MotivoBaja)} className={CLASE_SELECT}>
            {(Object.keys(MOTIVOS) as MotivoBaja[]).map((m) => (
              <option key={m} value={m}>
                {MOTIVOS[m]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Días sin pagar
          <Input type="number" min={0} max={31} value={pendientes} onChange={(e) => setPendientes(e.target.value)} />
        </label>
        <Button type="submit" disabled={cargando || !uuid}>
          {cargando ? (
            <Loader2Icon data-icon="inline-start" className="animate-spin" />
          ) : (
            <CalculatorIcon data-icon="inline-start" />
          )}
          Calcular
        </Button>
        {motivo === 'despido_injustificado' && (
          <label className="flex items-center gap-2 text-sm sm:col-span-2 lg:col-span-5">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={veinte}
              onChange={(e) => setVeinte(e.target.checked)}
            />
            Incluir 20 días por año (cuando la empresa no lo reinstala, art. 50 LFT)
          </label>
        )}
      </form>

      <MensajeError mensaje={error ?? errorLista} />

      {calculo && (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">
            {calculo.trabajador.Nombre} · {calculo.antiguedad.anios} años, {calculo.antiguedad.meses} meses y{' '}
            {calculo.antiguedad.dias} días · salario diario {dinero(calculo.salarioDiario)}
            {calculo.origenSalario === 'sueldo' && ' (sueldo mensual ÷ 30.4)'} · integrado {dinero(calculo.salarioIntegrado)}
          </p>
          <ul className="divide-y rounded-lg border">
            {calculo.conceptos.map((c) => (
              <li key={c.concepto} className="flex items-start gap-3 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">
                    {c.concepto}
                    {c.tipo === 'liquidacion' && (
                      <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                        Liquidación
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">{c.detalle}</p>
                </div>
                <span className="font-semibold tabular-nums">{dinero(c.monto)}</span>
              </li>
            ))}
          </ul>
          <dl className="grid gap-3 rounded-lg bg-muted/40 p-3 sm:grid-cols-3">
            <Dato etiqueta="Finiquito" valor={dinero(calculo.totalFiniquito)} />
            <Dato etiqueta="Liquidación" valor={dinero(calculo.totalLiquidacion)} />
            <Dato etiqueta="Total a pagar" valor={dinero(calculo.total)} />
          </dl>
          {!calculo.aplicaPrimaAntiguedad && (
            <p className="text-xs text-muted-foreground">
              Sin prima de antigüedad: en una renuncia solo se paga con 15 años o más de servicio.
            </p>
          )}
          <Button variant="outline" className="self-start" onClick={descargar}>
            <DownloadIcon data-icon="inline-start" />
            Descargar PDF para firma
          </Button>
        </div>
      )}
    </Seccion>
  )
}

export default Prestaciones
