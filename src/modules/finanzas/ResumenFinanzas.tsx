import { useMemo, useState } from 'react'
import {
  ArrowDownLeftIcon,
  ArrowUpRightIcon,
  CalendarDaysIcon,
  CalendarRangeIcon,
  CircleDashedIcon,
  ScaleIcon,
  UsersIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { getMovimientos, type Categoria } from './api'
import { CATEGORIAS, dinero, dineroCorto, ultimosPeriodos, type Periodo } from './formato'
import ErrorDeCarga from '@/components/ErrorDeCarga'
import Segmentos from '@/components/Segmentos'
import { ENTRADA, retrasoEscalonado } from '@/lib/animaciones'
import { Skeleton } from '@/components/ui/skeleton'
import { useDatos } from '@/lib/consultas'
import { useSueldos } from './consultas'

const PERIODOS = [
  { id: 'semana', nombre: 'Por semana', icono: CalendarRangeIcon },
  { id: 'mes', nombre: 'Por mes', icono: CalendarDaysIcon },
] as const

/** Cuántas semanas o meses se ven en la gráfica. */
const CUANTOS: Record<Periodo, number> = { semana: 8, mes: 6 }
const CLAVE_PERIODO = 'gv:finanzas:periodo'

/** Salidas registradas (dinero que sí salió), en el orden de la barra apilada (de abajo hacia arriba). */
// 'nomina' aquí solo es lo que se registró a mano como pago de nómina; la estimada va aparte.
const ORDEN_SALIDAS: Categoria[] = ['nomina', 'nomina_externa', 'proveedor', 'apartado', 'otro']

/** Rayas para lo estimado (la nómina general): se distingue de lo pagado sin depender solo del color. */
const RAYAS =
  'repeating-linear-gradient(135deg, transparent 0 4px, color-mix(in oklab, var(--background) 55%, transparent) 4px 7px)'

type Columna = {
  clave: string
  corto: string
  largo: string
  entradas: number
  /** Lo que sí salió (movimientos pagados), por categoría. */
  salidas: Partial<Record<Categoria, number>>
  pagado: number
  /** Nómina general estimada: el sueldo fijo de los activos (no es un pago registrado). */
  nomina: number
  pendiente: number
}

/** Un tope "redondo" para el eje: 1, 2, 2.5 o 5 por una potencia de 10 (p. ej. 19,151 → 20,000). */
function topeRedondo(valor: number) {
  const potencia = 10 ** Math.floor(Math.log10(valor))
  const paso = [1, 2, 2.5, 5, 10].find((p) => p * potencia >= valor) ?? 10
  return paso * potencia
}

/**
 * Resumen de Finanzas: cuánto entra y sale por semana o por mes.
 * La nómina general sale del sueldo fijo de los trabajadores activos (no se registra a mano).
 */
function ResumenFinanzas() {
  const [periodo, setPeriodo] = useState<Periodo>(() => (localStorage.getItem(CLAVE_PERIODO) === 'mes' ? 'mes' : 'semana'))
  const [elegida, setElegida] = useState<string | null>(null)

  const periodos = useMemo(() => ultimosPeriodos(periodo, CUANTOS[periodo]), [periodo])

  const desde = periodos[0].desde
  const hasta = periodos[periodos.length - 1].hasta
  const consultaMovimientos = useDatos(['movimientos', desde, hasta], () => getMovimientos({ desde, hasta }))
  const consultaSueldos = useSueldos()
  const movimientos = consultaMovimientos.datos ?? null
  const sueldos = consultaSueldos.datos
  const nomina = useMemo(() => {
    if (!sueldos) return null
    const activos = sueldos.filter((e) => e.Activo && e.Sueldo)
    return {
      semanal: activos.reduce((s, e) => s + (e.Sueldo?.SueldoSemanal ?? 0), 0),
      mensual: activos.reduce((s, e) => s + (e.Sueldo?.SueldoMensual ?? 0), 0),
    }
  }, [sueldos])
  const falla = (!movimientos && consultaMovimientos.error) || (!sueldos && consultaSueldos.error) || null
  const error = falla ? falla.message : null

  function cargar() {
    consultaMovimientos.recargar()
    consultaSueldos.recargar()
  }

  function cambiarPeriodo(p: Periodo) {
    localStorage.setItem(CLAVE_PERIODO, p)
    setPeriodo(p)
    setElegida(null)
  }

  const columnas: Columna[] = useMemo(() => {
    if (!movimientos || !nomina) return []
    return periodos.map((p) => {
      const dePeriodo = movimientos.filter((m) => m.Fecha >= p.desde && m.Fecha <= p.hasta)
      const salidas: Partial<Record<Categoria, number>> = {}
      let entradas = 0
      let pendiente = 0
      for (const m of dePeriodo) {
        if (m.Estado === 'pendiente') {
          pendiente += m.Monto
          continue
        }
        if (m.Tipo === 'entrada') entradas += m.Monto
        else salidas[m.Categoria] = (salidas[m.Categoria] ?? 0) + m.Monto
      }
      // Si alguien registró a mano un movimiento de nómina general, cuenta como pagado (aparte de la estimada).
      const pagado = Object.values(salidas).reduce((s, v) => s + (v ?? 0), 0)
      const estimada = periodo === 'semana' ? nomina.semanal : nomina.mensual
      return { clave: p.clave, corto: p.corto, largo: p.largo, entradas, salidas, pagado, nomina: estimada, pendiente }
    })
  }, [movimientos, nomina, periodos, periodo])

  if (error) return <ErrorDeCarga mensaje={error} que="el resumen" onRecargar={cargar} />

  const actual = columnas.find((c) => c.clave === elegida) ?? columnas[columnas.length - 1]
  const tope = topeRedondo(Math.max(1, ...columnas.map((c) => Math.max(c.entradas, c.pagado + c.nomina))))
  const alto = (v: number) => `${(v / tope) * 100}%`
  const saldo = actual ? actual.entradas - actual.pagado : 0
  const saldoConNomina = actual ? saldo - actual.nomina : 0
  const rojo = 'text-rose-600 dark:text-rose-400'
  // Los pagos de nómina registrados a mano solo se listan si los hay (normalmente la nómina es la estimada).
  const hayNominaPagada = columnas.some((c) => c.salidas.nomina)
  const categoriasVisibles = ORDEN_SALIDAS.filter((c) => c !== 'nomina' || hayNominaPagada)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Segmentos etiqueta="Agrupar por" opciones={PERIODOS} valor={periodo} onCambio={cambiarPeriodo} />
        {actual && <p className="text-[0.8125rem] font-medium first-letter:uppercase sm:ml-auto">{actual.largo}</p>}
      </div>

      {!actual ? (
        <div className="space-y-4">
          <Skeleton className="h-24 rounded-lg" />
          <Skeleton className="h-72 rounded-lg" />
        </div>
      ) : (
        <>
          {/* Totales del periodo elegido. Lo pagado y lo estimado van separados: el saldo es dinero real. */}
          <section
            aria-label="Totales del periodo"
            className="grid grid-cols-2 divide-x divide-y overflow-hidden rounded-lg border bg-card sm:grid-cols-5 sm:divide-y-0"
          >
            {[
              {
                icono: ArrowDownLeftIcon,
                titulo: 'Entró',
                valor: actual.entradas,
                color: 'text-emerald-600 dark:text-emerald-400',
              },
              { icono: ArrowUpRightIcon, titulo: 'Salió', valor: actual.pagado, color: rojo, nota: 'pagos registrados' },
              {
                icono: ScaleIcon,
                titulo: 'Saldo',
                valor: saldo,
                color: saldo < 0 ? rojo : 'text-primary',
                resaltar: true,
                nota: `${dinero(saldoConNomina)} con la nómina estimada`,
              },
              {
                icono: UsersIcon,
                titulo: 'Nómina general',
                valor: actual.nomina,
                color: 'text-primary',
                nota: 'estimada: sueldo fijo de los activos',
              },
              {
                icono: CircleDashedIcon,
                titulo: 'Pendiente',
                valor: actual.pendiente,
                color: 'text-amber-600 dark:text-amber-400',
                nota: 'por pagar o cobrar',
              },
            ].map((t, i) => (
              <div
                key={t.titulo}
                style={retrasoEscalonado(i)}
                className={cn('px-4 py-3', i === 4 && 'col-span-2 sm:col-span-1', ENTRADA)}
              >
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <t.icono className={cn('size-3.5', t.color)} />
                  {t.titulo}
                </p>
                <p className={cn('mt-0.5 text-xl font-semibold tracking-tight tabular-nums', t.resaltar && t.color)}>
                  {dinero(t.valor)}
                </p>
                {t.nota && <p className="mt-0.5 text-xs text-muted-foreground">{t.nota}</p>}
              </div>
            ))}
          </section>

          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
            {/* Gráfica: por cada periodo, una barra de entradas y una apilada de salidas (la nómina estimada, con rayas). */}
            <section aria-label="Entradas y salidas" className={cn('rounded-lg border bg-card p-3 sm:p-4', ENTRADA)}>
              <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-sm bg-emerald-500" />
                  Entradas
                </span>
                <span className="flex items-center gap-1.5">
                  <span className={cn('size-2.5 rounded-sm', CATEGORIAS.nomina.barra)} style={{ backgroundImage: RAYAS }} />
                  Nómina general (estimada)
                </span>
                {categoriasVisibles.map((c) => (
                  <span key={c} className="flex items-center gap-1.5">
                    <span className={cn('size-2.5 rounded-sm', CATEGORIAS[c].barra)} />
                    {CATEGORIAS[c].nombre}
                  </span>
                ))}
              </div>

              <div className="flex gap-2 pt-2">
                {/* Eje: cantidades redondas de 0 al tope. */}
                <div aria-hidden className="relative h-56 w-11 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
                  {[0, 0.25, 0.5, 0.75, 1].map((f) => (
                    <span key={f} className="absolute right-0 -translate-y-1/2" style={{ bottom: `${f * 100}%` }}>
                      {dineroCorto(tope * f)}
                    </span>
                  ))}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="relative h-56">
                    {/* Líneas guía. */}
                    {[0.25, 0.5, 0.75, 1].map((f) => (
                      <span
                        key={f}
                        aria-hidden
                        className="absolute inset-x-0 border-t border-dashed border-border"
                        style={{ bottom: `${f * 100}%` }}
                      />
                    ))}
                    <div className="absolute inset-0 flex items-end gap-1 border-b sm:gap-2">
                      {columnas.map((c, i) => {
                        const esElegida = c.clave === actual.clave
                        const lado = i === 0 ? 'left-0' : i === columnas.length - 1 ? 'right-0' : 'left-1/2 -translate-x-1/2'
                        return (
                          <button
                            key={c.clave}
                            type="button"
                            onClick={() => setElegida(c.clave)}
                            aria-label={`${c.largo}: entró ${dinero(c.entradas)}, salió ${dinero(c.pagado)}, nómina estimada ${dinero(c.nomina)}`}
                            aria-pressed={esElegida}
                            className={cn(
                              'group relative flex h-full flex-1 items-end justify-center gap-0.5 rounded-t-md px-0.5 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:gap-1 sm:px-1.5',
                              esElegida ? 'bg-primary/[0.07]' : 'hover:bg-muted/60',
                            )}
                          >
                            <span
                              className="w-full max-w-5 rounded-t-sm bg-emerald-500 transition-[height] duration-500"
                              style={{ height: alto(c.entradas) }}
                            />
                            <span className="flex h-full w-full max-w-5 flex-col-reverse">
                              {ORDEN_SALIDAS.map((cat) => {
                                const v = c.salidas[cat] ?? 0
                                if (!v) return null
                                return (
                                  <span
                                    key={cat}
                                    className={cn('w-full transition-[height] duration-500', CATEGORIAS[cat].barra)}
                                    style={{ height: alto(v) }}
                                  />
                                )
                              })}
                              {c.nomina > 0 && (
                                <span
                                  className={cn(
                                    'w-full rounded-t-sm opacity-80 transition-[height] duration-500',
                                    CATEGORIAS.nomina.barra,
                                  )}
                                  style={{ height: alto(c.nomina), backgroundImage: RAYAS }}
                                />
                              )}
                            </span>

                            {/* Detalle al pasar el mouse o al llegar con el teclado. */}
                            <span
                              className={cn(
                                'pointer-events-none absolute bottom-full z-20 mb-1 hidden w-52 rounded-md border bg-popover p-2.5 text-left text-xs text-popover-foreground shadow-lg group-hover:block group-focus-visible:block',
                                lado,
                              )}
                            >
                              <span className="mb-1.5 block font-semibold first-letter:uppercase">{c.largo}</span>
                              {[
                                ['Entró', c.entradas],
                                ['Salió (pagado)', c.pagado],
                                ['Nómina estimada', c.nomina],
                                ['Pendiente', c.pendiente],
                              ].map(([nombre, valor]) => (
                                <span key={nombre as string} className="flex justify-between gap-3">
                                  <span className="text-muted-foreground">{nombre}</span>
                                  <span className="font-medium tabular-nums">{dinero(valor as number)}</span>
                                </span>
                              ))}
                              <span className="mt-1 flex justify-between gap-3 border-t pt-1">
                                <span className="text-muted-foreground">Saldo</span>
                                <span className="font-semibold tabular-nums">{dinero(c.entradas - c.pagado)}</span>
                              </span>
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                  <div className="mt-1.5 flex gap-1 sm:gap-2">
                    {columnas.map((c) => (
                      <span
                        key={c.clave}
                        className={cn(
                          'flex-1 truncate text-center text-xs text-muted-foreground',
                          c.clave === actual.clave && 'font-semibold text-primary',
                        )}
                      >
                        {c.corto}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* Desglose de salidas del periodo elegido. */}
            <section aria-label="Salidas por apartado" className={cn('overflow-hidden rounded-lg border bg-card', ENTRADA)}>
              <h2 className="border-b px-3 py-2 text-[0.8125rem] font-semibold">En qué se fue</h2>
              <ul className="divide-y">
                {categoriasVisibles.map((cat) => {
                  const v = actual.salidas[cat] ?? 0
                  const estilo = CATEGORIAS[cat]
                  const parte = actual.pagado ? v / actual.pagado : 0
                  return (
                    <li key={cat} className={cn('px-3 py-2', !v && 'opacity-45')}>
                      <div className="flex items-center gap-2 text-[0.8125rem]">
                        <span className={cn('flex size-6 items-center justify-center rounded-md', estilo.chip)}>
                          <estilo.icono className="size-3.5" />
                        </span>
                        <span className="flex-1">{cat === 'nomina' ? 'Nómina general (pagada)' : estilo.nombre}</span>
                        <span className="font-semibold tabular-nums">{dinero(v)}</span>
                      </div>
                      {v > 0 && (
                        <div className="mt-1.5 ml-8 h-1 overflow-hidden rounded-full bg-muted">
                          <div className={cn('h-full rounded-full', estilo.barra)} style={{ width: `${parte * 100}%` }} />
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
              {/* La nómina general va aparte: es lo que se espera pagar, no un pago registrado. */}
              <div className="flex items-center gap-2 border-t bg-muted/40 px-3 py-2 text-[0.8125rem]">
                <span className={cn('flex size-6 items-center justify-center rounded-md', CATEGORIAS.nomina.chip)}>
                  <UsersIcon className="size-3.5" />
                </span>
                <span className="flex-1">
                  Nómina general
                  <span className="block text-xs text-muted-foreground">estimada, sueldo fijo de los activos</span>
                </span>
                <span className="font-semibold tabular-nums">{dinero(actual.nomina)}</span>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  )
}

export default ResumenFinanzas
