import { useState } from 'react'
import { differenceInCalendarDays } from 'date-fns'
import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  ArrowDownToLineIcon,
  ArrowUpFromLineIcon,
  CalendarClockIcon,
  CalendarRangeIcon,
  CheckIcon,
  GiftIcon,
  Loader2Icon,
  PiggyBankIcon,
  PlusIcon,
  ScaleIcon,
  Trash2Icon,
  TriangleAlertIcon,
} from 'lucide-react'
import { cn } from 'cn'
import {
  archivarFirmado,
  crearApartado,
  editarApartado,
  getApartados,
  quitarApartado,
  registrarMovimiento,
  type Apartado,
} from './api'
import DetalleApartado from './DetalleApartado'
import DialogoMonto from './DialogoMonto'
import FormularioApartado from './FormularioApartado'
import { dinero, fechaCorta } from './formato'
import { usePuede } from '@/auth/permisos'
import Ayuda from '@/components/Ayuda'
import Desplegable from '@/components/Desplegable'
import ErrorDeCarga from '@/components/ErrorDeCarga'
import { ENTRADA, retrasoEscalonado } from '@/lib/animaciones'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { confirmar } from '@/lib/confirmar'
import { avisar } from '@/lib/avisos'
import { useDatos } from '@/lib/consultas'

/** Cuánto falta y cuánto habría que apartar cada semana para llegar a tiempo. */
function ritmo(a: Apartado) {
  const meta = a.Meta ?? 0
  const falta = Math.max(meta - a.acumulado, 0)
  const dias = a.FechaLimite ? differenceInCalendarDays(new Date(`${a.FechaLimite}T12:00:00`), new Date()) : null
  if (falta === 0) return { falta, dias, porSemana: null }
  if (a.AporteSemanal) return { falta, dias, porSemana: Math.min(a.AporteSemanal, falta) }
  if (dias === null || dias < 0) return { falta, dias, porSemana: null }
  return { falta, dias, porSemana: falta / Math.max(dias / 7, 1) }
}

function TarjetaApartado({
  apartado: a,
  posicion,
  puedeRegistrar,
  onMovimiento,
  onCambio,
  onVer,
}: {
  apartado: Apartado
  posicion: number
  puedeRegistrar: boolean
  onMovimiento: (tipo: 'salida' | 'entrada') => void
  onCambio: () => void
  /** Abrir su vista por semana. */
  onVer: () => void
}) {
  const meta = a.Meta ?? 0
  const avance = meta ? Math.min(a.acumulado / meta, 1) : 0
  const { falta, dias, porSemana } = ritmo(a)
  const listo = meta > 0 && falta === 0
  const esAguinaldo = a.Tipo === 'aguinaldo'
  const Icono = esAguinaldo ? GiftIcon : PiggyBankIcon

  async function archivar() {
    await editarApartado(a.id, { activo: !a.Activo })
    onCambio()
  }

  async function quitar() {
    if (!(await confirmar(`¿Quitar el apartado "${a.Nombre}"?`))) return
    try {
      await quitarApartado(a.id)
      onCambio()
    } catch (err) {
      avisar.error(err instanceof Error ? err.message : 'No se pudo quitar')
    }
  }

  return (
    <section
      style={retrasoEscalonado(posicion)}
      className={cn('flex flex-col overflow-hidden rounded-lg border bg-card', ENTRADA, !a.Activo && 'opacity-60')}
    >
      <div className="flex items-start gap-3 p-4 pb-3">
        <span
          className={cn(
            'flex size-9 shrink-0 items-center justify-center rounded-lg',
            esAguinaldo
              ? 'bg-primary/10 text-primary'
              : 'bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300',
          )}
        >
          <Icono className="size-4.5" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="flex items-center gap-1 truncate text-sm font-semibold">
            <button type="button" onClick={onVer} className="truncate text-left hover:underline">
              {a.Nombre}
            </button>
            {esAguinaldo && (
              <Ayuda etiqueta="Cómo se calcula">
                Art. 87 LFT: 15 días de salario por trabajador activo, proporcional a los días trabajados en el año. Se paga antes
                del 20 de diciembre. Usa el salario diario de sus datos personales o, si no tiene, su sueldo mensual ÷ 30.4.
              </Ayuda>
            )}
          </h3>
          {a.FechaLimite && (
            <p
              className={cn(
                'flex items-center gap-1 text-xs text-muted-foreground',
                dias !== null && dias < 0 && 'text-rose-600 dark:text-rose-400',
                dias !== null && dias >= 0 && dias <= 14 && 'text-amber-600 dark:text-amber-400',
              )}
            >
              <CalendarClockIcon className="size-3" />
              {fechaCorta(a.FechaLimite)}
              {dias !== null && (dias < 0 ? ` · venció` : dias === 0 ? ' · hoy' : ` · faltan ${dias} días`)}
            </p>
          )}
        </div>
        {puedeRegistrar && (
          <div className="-mt-1 -mr-1 flex">
            <Button
              size="icon-sm"
              variant="ghost"
              className="text-muted-foreground"
              data-ayuda={a.Activo ? 'Archivar' : 'Reactivar'}
              aria-label={a.Activo ? 'Archivar' : 'Reactivar'}
              onClick={archivar}
            >
              {a.Activo ? <ArchiveIcon /> : <ArchiveRestoreIcon />}
            </Button>
            <Button
              size="icon-sm"
              variant="ghost"
              className="text-muted-foreground hover:text-destructive"
              data-ayuda="Quitar"
              aria-label="Quitar apartado"
              onClick={quitar}
            >
              <Trash2Icon />
            </Button>
          </div>
        )}
      </div>

      <div className="px-4">
        <p className="flex items-baseline gap-1.5">
          <span className="text-2xl font-semibold tracking-tight tabular-nums">{dinero(a.acumulado)}</span>
          <span className="text-xs text-muted-foreground tabular-nums">de {dinero(meta)}</span>
        </p>
        <div
          className="mt-2 h-2 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-valuenow={Math.round(avance * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className={cn(
              'h-full rounded-full transition-[width] duration-700',
              listo ? 'bg-emerald-500' : esAguinaldo ? 'bg-primary' : 'bg-violet-500',
            )}
            style={{ width: `${avance * 100}%` }}
          />
        </div>
        <p className="mt-1.5 flex items-center justify-between text-xs text-muted-foreground tabular-nums">
          <span>{Math.round(avance * 100)}%</span>
          {listo ? (
            <span className="flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
              <CheckIcon className="size-3" />
              Meta cumplida
            </span>
          ) : (
            <span>Faltan {dinero(falta)}</span>
          )}
        </p>
        {a.Beneficiario && <p className="mt-1 truncate text-xs text-muted-foreground">De {a.Beneficiario}</p>}
        {porSemana !== null && (
          <p className="mt-2 rounded-md bg-muted/60 px-2.5 py-1.5 text-xs">
            Aparta <span className="font-semibold tabular-nums">{dinero(porSemana)}</span> por semana
            {a.AporteSemanal ? '' : ' para llegar'}
          </p>
        )}
        {esAguinaldo && a.aguinaldo && a.aguinaldo.sinSalario > 0 && (
          <p className="mt-2 flex items-start gap-1.5 text-xs text-amber-700 dark:text-amber-300">
            <TriangleAlertIcon className="mt-0.5 size-3 shrink-0" />
            {a.aguinaldo.sinSalario} {a.aguinaldo.sinSalario === 1 ? 'trabajador no tiene' : 'trabajadores no tienen'} salario
            registrado: no se cuentan
          </p>
        )}
      </div>

      {esAguinaldo && a.aguinaldo && (
        <Desplegable titulo="Por trabajador" icono={ScaleIcon} className="mx-4 mt-3">
          <ul className="max-h-60 divide-y overflow-y-auto text-[0.8125rem]">
            {a.aguinaldo.detalle.map((d) => (
              <li key={d.Uuid} className="flex items-center gap-2 py-1.5">
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{d.Nombre}</span>
                  <span className="block text-xs text-muted-foreground tabular-nums">
                    {d.salarioDiario === null
                      ? 'Sin salario'
                      : `${dinero(d.salarioDiario)}/día${d.origen === 'sueldo' ? ' (de su sueldo)' : ''} · ${d.diasTrabajados} días`}
                  </span>
                </span>
                <span className={cn('font-medium tabular-nums', d.salarioDiario === null && 'text-muted-foreground')}>
                  {dinero(d.monto)}
                </span>
              </li>
            ))}
          </ul>
        </Desplegable>
      )}

      <div className="mt-auto flex flex-col gap-2 p-4 pt-3">
        <Button size="sm" variant="outline" onClick={onVer}>
          <CalendarRangeIcon data-icon="inline-start" />
          Ver por semana y firmas
        </Button>
        {puedeRegistrar && a.Activo && (
          <div className="flex gap-2">
            <Button size="sm" className="flex-1" onClick={() => onMovimiento('salida')}>
              <ArrowDownToLineIcon data-icon="inline-start" />
              Apartar
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="flex-1"
              disabled={a.acumulado <= 0}
              onClick={() => onMovimiento('entrada')}
            >
              <ArrowUpFromLineIcon data-icon="inline-start" />
              Retirar
            </Button>
          </div>
        )}
      </div>
    </section>
  )
}

/** Apartados: metas de ahorro con su avance. El de aguinaldo calcula su meta con la LFT. */
function ApartadosMetas() {
  const puedeRegistrar = usePuede('registrar', 'Finanzas')
  const consulta = useDatos(['apartados'], getApartados)
  const apartados = consulta.datos ?? null
  const error = consulta.error && !apartados ? consulta.error.message : null
  const recargar = consulta.recargar
  const [nuevo, setNuevo] = useState(false)
  const [creandoAguinaldo, setCreandoAguinaldo] = useState(false)
  const [moviendo, setMoviendo] = useState<{ apartado: Apartado; tipo: 'salida' | 'entrada' } | null>(null)
  const [verArchivados, setVerArchivados] = useState(false)
  /** El apartado que se está viendo por semana. */
  const [viendo, setViendo] = useState<number | null>(null)

  const anio = new Date().getFullYear()
  const hayAguinaldo = (apartados ?? []).some((a) => a.Tipo === 'aguinaldo' && a.FechaLimite?.startsWith(String(anio)))

  async function crearAguinaldo() {
    setCreandoAguinaldo(true)
    try {
      await crearApartado({ tipo: 'aguinaldo' })
      recargar()
    } catch (err) {
      avisar.error(err instanceof Error ? err.message : 'No se pudo crear')
    } finally {
      setCreandoAguinaldo(false)
    }
  }

  if (error) return <ErrorDeCarga mensaje={error} que="los apartados" onRecargar={recargar} />
  if (!apartados)
    return (
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-56 rounded-lg" />
        ))}
      </div>
    )

  const abierto = viendo === null ? null : apartados.find((a) => a.id === viendo)
  if (abierto)
    return (
      <DetalleApartado apartado={abierto} puedeRegistrar={puedeRegistrar} onVolver={() => setViendo(null)} onCambio={recargar} />
    )

  const activos = apartados.filter((a) => a.Activo)
  const archivados = apartados.filter((a) => !a.Activo)
  const visibles = verArchivados ? apartados : activos
  const juntado = activos.reduce((s, a) => s + a.acumulado, 0)
  const metas = activos.reduce((s, a) => s + (a.Meta ?? 0), 0)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-auto text-[0.8125rem] text-muted-foreground">
          Juntado <span className="font-semibold text-foreground tabular-nums">{dinero(juntado)}</span> de{' '}
          <span className="tabular-nums">{dinero(metas)}</span>
        </p>
        {archivados.length > 0 && (
          <label className="flex items-center gap-2 text-[0.8125rem] text-muted-foreground">
            <input
              type="checkbox"
              checked={verArchivados}
              onChange={(e) => setVerArchivados(e.target.checked)}
              className="size-4 accent-primary"
            />
            Archivados ({archivados.length})
          </label>
        )}
        {puedeRegistrar && !hayAguinaldo && (
          <Button size="sm" variant="outline" disabled={creandoAguinaldo} onClick={crearAguinaldo}>
            {creandoAguinaldo ? (
              <Loader2Icon data-icon="inline-start" className="animate-spin" />
            ) : (
              <GiftIcon data-icon="inline-start" />
            )}
            Aguinaldo {anio}
          </Button>
        )}
        {puedeRegistrar && (
          <Button size="sm" onClick={() => setNuevo(true)}>
            <PlusIcon data-icon="inline-start" />
            Nuevo apartado
          </Button>
        )}
      </div>

      {visibles.length === 0 ? (
        <div className="rounded-lg border border-dashed px-4 py-12 text-center">
          <PiggyBankIcon className="mx-auto size-8 text-muted-foreground/60" />
          <p className="mt-2 text-[0.8125rem] text-muted-foreground">
            Crea un apartado para ir juntando para el aguinaldo u otra meta
          </p>
        </div>
      ) : (
        <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visibles.map((a, i) => (
            <TarjetaApartado
              key={a.id}
              apartado={a}
              posicion={i}
              puedeRegistrar={puedeRegistrar}
              onMovimiento={(tipo) => setMoviendo({ apartado: a, tipo })}
              onCambio={recargar}
              onVer={() => setViendo(a.id)}
            />
          ))}
        </div>
      )}

      {nuevo && (
        <FormularioApartado
          onCerrar={() => setNuevo(false)}
          onGuardado={() => {
            setNuevo(false)
            recargar()
          }}
        />
      )}
      {moviendo && (
        <DialogoMonto
          titulo={`${moviendo.tipo === 'salida' ? 'Apartar para' : 'Retirar de'} ${moviendo.apartado.Nombre}`}
          boton={moviendo.tipo === 'salida' ? 'Apartar' : 'Retirar'}
          montoInicial={moviendo.tipo === 'salida' ? '' : String(moviendo.apartado.acumulado)}
          encabezado={
            <p className="rounded-md bg-muted/60 px-3 py-2 text-[0.8125rem]">
              Juntado <span className="font-semibold tabular-nums">{dinero(moviendo.apartado.acumulado)}</span> de{' '}
              {dinero(moviendo.apartado.Meta ?? 0)}
            </p>
          }
          archivo={{
            etiqueta: 'Firma',
            ayuda:
              'PDF o foto con la firma de los responsables. Se archiva en las firmas del apartado con la fecha y el concepto.',
          }}
          onCerrar={() => setMoviendo(null)}
          onGuardar={async ({ monto, fecha, concepto, archivo }) => {
            const texto = concepto ?? `${moviendo.tipo === 'salida' ? 'Aportación' : 'Retiro'} · ${moviendo.apartado.Nombre}`
            await registrarMovimiento({
              categoria: 'apartado',
              tipo: moviendo.tipo,
              apartado: moviendo.apartado.id,
              fecha,
              monto,
              concepto: texto,
            })
            recargar()
            if (archivo) {
              try {
                await archivarFirmado(moviendo.apartado.id, archivo, { corte: fecha, nota: texto.slice(0, 200) })
              } catch (err) {
                // El movimiento ya quedó: la firma se puede subir después en "Ver por semana y firmas".
                return `${err instanceof Error ? err.message : 'No se pudo subir la firma.'} Súbela desde "Ver por semana y firmas".`
              }
            }
            setMoviendo(null)
          }}
        />
      )}
    </div>
  )
}

export default ApartadosMetas
