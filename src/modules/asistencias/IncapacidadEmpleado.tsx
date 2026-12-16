import { useMemo, useState, type FormEvent } from 'react'
import { es } from 'date-fns/locale'
import {
  BandageIcon,
  CalendarPlusIcon,
  CalendarRangeIcon,
  ListChecksIcon,
  Loader2Icon,
  Trash2Icon,
  TriangleAlertIcon,
  XIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { getIncapacidades, quitarIncapacidad, registrarIncapacidad } from './api'
import ArchivoAdjunto from '@/components/ArchivoAdjunto'
import CampoArchivo, { AvisoArchivoFallido } from '@/components/CampoArchivo'
import { subirDocumento } from '@/lib/documentos'
import { claveFecha, describirFechas, diasLaborablesEntre, fechaDesdeClave } from './formatHora'
import type { PeriodoIncapacidad } from './types'
import { usePuede } from '@/auth/permisos'
import Segmentos from '@/components/Segmentos'
import { ENTRADA, retrasoEscalonado } from '@/lib/animaciones'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import ErrorDeCarga from '@/components/ErrorDeCarga'
import Ayuda from '@/components/Ayuda'
import { useDatos } from '@/lib/consultas'

const MAX_LEYENDA = 500
const textoDias = (n: number) => `${n} ${n === 1 ? 'día' : 'días'}`
/** "lun 26 oct" */
const diaCorto = (clave: string) =>
  fechaDesdeClave(clave).toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' })

type Modo = 'seguidos' | 'salteados'
const MODOS = [
  { id: 'seguidos', nombre: 'Días seguidos', icono: CalendarRangeIcon },
  { id: 'salteados', nombre: 'Días salteados', icono: ListChecksIcon },
] as const

function etapa(periodo: PeriodoIncapacidad, hoy: string) {
  if (periodo.Desde > hoy) return { texto: 'Programada', clase: 'bg-muted text-muted-foreground' }
  if (periodo.Hasta >= hoy)
    return { texto: 'En curso', clase: 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-200' }
  return { texto: 'Terminada', clase: 'bg-muted text-muted-foreground' }
}

function FilaIncapacidad({ periodo, hoy, onQuitada }: { periodo: PeriodoIncapacidad; hoy: string; onQuitada: () => void }) {
  const puedeGestionar = usePuede('gestionar', 'Incapacidad')
  const [confirmando, setConfirmando] = useState(false)
  const [quitando, setQuitando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { texto, clase } = etapa(periodo, hoy)

  async function quitar() {
    setQuitando(true)
    setError(null)
    try {
      await quitarIncapacidad(periodo.id)
      onQuitada()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo quitar')
      setQuitando(false)
    }
  }

  return (
    <li className={cn('p-3 sm:px-4', ENTRADA)}>
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
          <BandageIcon className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
            <span className="first-letter:uppercase">{describirFechas(periodo.Fechas)}</span>
            <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', clase)}>{texto}</span>
          </p>
          <p className="text-xs text-muted-foreground">
            {textoDias(periodo.Dias)} laborables{periodo.RegistradoPor && ` · registró ${periodo.RegistradoPor}`}
          </p>
          <ArchivoAdjunto
            referencia={{ tipo: 'incapacidad', id: periodo.id }}
            ruta={periodo.Documento}
            texto={periodo.Nota}
            mostrarTexto={(nota) =>
              nota ? (
                <p className="rounded-md bg-muted/60 px-2.5 py-1.5 text-sm break-words whitespace-pre-line">{nota}</p>
              ) : (
                <p className="text-xs text-muted-foreground italic">Sin leyenda.</p>
              )
            }
            etiqueta="Comprobante"
            nombreArchivo={`Comprobante incapacidad ${periodo.Desde}`}
            className="mt-1.5"
          />
        </div>
        {puedeGestionar && !confirmando && (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Quitar esta incapacidad"
            data-ayuda="Quitar"
            onClick={() => setConfirmando(true)}
          >
            <Trash2Icon />
          </Button>
        )}
      </div>

      {confirmando && (
        <div className="mt-2 rounded-lg border border-red-200 bg-red-50 p-3 sm:ml-11 dark:border-red-500/30 dark:bg-red-500/10">
          <p className="text-sm font-medium">¿Quitar esta incapacidad?</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Esos días vuelven a contar normal: si no checó, aparecerán como falta.
          </p>
          <div className="mt-2 flex justify-end gap-2">
            <Button variant="ghost" size="sm" disabled={quitando} onClick={() => setConfirmando(false)}>
              Cancelar
            </Button>
            <Button size="sm" disabled={quitando} className="bg-red-700 text-white hover:bg-red-800" onClick={quitar}>
              {quitando ? (
                <Loader2Icon data-icon="inline-start" className="animate-spin" />
              ) : (
                <Trash2Icon data-icon="inline-start" />
              )}
              Sí, quitar
            </Button>
          </div>
          {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
        </div>
      )}
    </li>
  )
}

type PropsFormulario = {
  uuid: string
  /** Fecha de ingreso: antes de ella no se puede registrar. null = sin límite. */
  ingreso: string | null
  /** Días que ya tiene de incapacidad. */
  conIncapacidad: Set<string>
  /** Días que ya tiene de vacaciones. */
  deVacaciones: Set<string>
  onRegistrada: () => void
}

function FormularioIncapacidad({ uuid, ingreso, conIncapacidad, deVacaciones, onRegistrada }: PropsFormulario) {
  const [modo, setModo] = useState<Modo>('seguidos')
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [salteados, setSalteados] = useState<string[]>([])
  const [leyenda, setLeyenda] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [archivo, setArchivo] = useState<File | null>(null)
  const [archivoFallido, setArchivoFallido] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const fechas = modo === 'seguidos' ? diasLaborablesEntre(desde, hasta) : salteados
  const repetidas = fechas.filter((f) => conIncapacidad.has(f))
  const enVacaciones = fechas.filter((f) => deVacaciones.has(f))
  const antesDeIngreso = Boolean(ingreso) && fechas.length > 0 && fechas[0] < (ingreso ?? '')
  const seleccionados = useMemo(() => salteados.map(fechaDesdeClave), [salteados])

  function cambiarRango(nuevoDesde: string, nuevoHasta: string) {
    setDesde(nuevoDesde)
    setHasta(!nuevoHasta || nuevoHasta < nuevoDesde ? nuevoDesde : nuevoHasta)
  }

  async function registrar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setEnviando(true)
    setError(null)
    try {
      const registro = await registrarIncapacidad(uuid, fechas, leyenda.trim() || undefined)
      if (archivo) {
        try {
          await subirDocumento({ tipo: 'incapacidad', id: registro.id }, archivo)
        } catch (err) {
          setArchivoFallido(err instanceof Error ? err.message : 'No se pudo subir el archivo.')
          return
        }
      }
      onRegistrada()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar la incapacidad')
      setEnviando(false)
    }
  }

  if (archivoFallido) return <AvisoArchivoFallido motivo={archivoFallido} onListo={onRegistrada} />

  return (
    <form onSubmit={registrar} className="space-y-3">
      <Segmentos etiqueta="Qué días" opciones={MODOS} valor={modo} onCambio={setModo} className="w-full" />

      {modo === 'seguidos' ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Desde
            <Input
              type="date"
              required
              min={ingreso ?? undefined}
              value={desde}
              onChange={(e) => cambiarRango(e.target.value, hasta)}
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Hasta (incluido)
            <Input
              type="date"
              required
              disabled={!desde}
              min={desde || ingreso || undefined}
              value={hasta}
              onChange={(e) => cambiarRango(desde, e.target.value)}
            />
          </label>
        </div>
      ) : (
        <div className="space-y-2">
          <Calendar
            mode="multiple"
            locale={es}
            weekStartsOn={1}
            selected={seleccionados}
            onSelect={(elegidos) => setSalteados((elegidos ?? []).map(claveFecha).sort())}
            disabled={[
              { dayOfWeek: [0] },
              ...(ingreso ? [{ before: fechaDesdeClave(ingreso) }] : []),
              (dia) => conIncapacidad.has(claveFecha(dia)) || deVacaciones.has(claveFecha(dia)),
            ]}
            className="mx-auto rounded-lg border p-3 [--cell-size:--spacing(9)]"
          />
          {salteados.length > 0 && (
            <ul className="flex flex-wrap gap-1.5">
              {salteados.map((f) => (
                <li key={f}>
                  <button
                    type="button"
                    onClick={() => setSalteados(salteados.filter((x) => x !== f))}
                    aria-label={`Quitar ${describirFechas([f])}`}
                    className="flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-foreground hover:bg-muted/70 dark:bg-muted/400/20"
                  >
                    {diaCorto(f)}
                    <XIcon className="size-3" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <label className="flex flex-col gap-1.5 text-sm font-medium">
        <span className="flex items-baseline justify-between gap-2">
          Leyenda de la incapacidad
          <span className="text-xs font-normal text-muted-foreground tabular-nums">
            {leyenda.length}/{MAX_LEYENDA}
          </span>
        </span>
        <textarea
          rows={3}
          maxLength={MAX_LEYENDA}
          placeholder="Ej. Incapacidad por enfermedad general, folio IMSS AB123456. Entregó el documento el 3 de diciembre."
          value={leyenda}
          onChange={(e) => setLeyenda(e.target.value)}
          className="w-full min-w-0 resize-y rounded-md border border-input bg-transparent px-2.5 py-2 text-base font-normal outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-[0.8125rem] dark:bg-input/30"
        />
      </label>

      <CampoArchivo etiqueta="Comprobante de la incapacidad" archivo={archivo} onCambio={setArchivo} disabled={enviando} />

      {fechas.length > 0 && (
        <p className="text-sm">
          Son <span className="font-semibold">{textoDias(fechas.length)}</span>
          {modo === 'seguidos' ? ' laborables (de lunes a sábado; los domingos no cuentan).' : `: ${describirFechas(fechas)}.`}
        </p>
      )}
      {repetidas.length > 0 && (
        <p className="text-sm text-destructive">
          {describirFechas(repetidas)} ya {repetidas.length === 1 ? 'tiene' : 'tienen'} una incapacidad registrada.
        </p>
      )}
      {enVacaciones.length > 0 && (
        <p className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" />
          <span>
            {describirFechas(enVacaciones)} {enVacaciones.length === 1 ? 'está' : 'están'} de vacaciones. Si la incapacidad cae
            ahí, quita primero esas vacaciones en la pestaña Vacaciones.
          </span>
        </p>
      )}
      {antesDeIngreso && <p className="text-sm text-destructive">Hay días antes de su fecha de ingreso.</p>}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="flex justify-end">
        <Button
          type="submit"
          className="w-full sm:w-auto"
          disabled={enviando || fechas.length === 0 || repetidas.length > 0 || enVacaciones.length > 0 || antesDeIngreso}
        >
          {enviando ? (
            <Loader2Icon data-icon="inline-start" className="animate-spin" />
          ) : (
            <CalendarPlusIcon data-icon="inline-start" />
          )}
          Registrar incapacidad
        </Button>
      </div>
    </form>
  )
}

/**
 * Pestaña "Incapacidad" del trabajador: registrar sus incapacidades (días seguidos o salteados, con una leyenda)
 * y la lista de las ya registradas. Registrar y quitar requieren "gestionar Incapacidad". En el calendario esos
 * días quedan como "Incapacidad" en vez de falta.
 */
function IncapacidadEmpleado({ uuid, onCambio }: { uuid: string; onCambio: () => void }) {
  const puedeGestionar = usePuede('gestionar', 'Incapacidad')
  const consulta = useDatos(['incapacidades', uuid], () => getIncapacidades(uuid))
  const datos = consulta.datos ?? null
  const error = consulta.error?.message ?? null
  // Cambia tras registrar o quitar, para reiniciar el formulario.
  const [version, setVersion] = useState(0)

  const conIncapacidad = useMemo(() => new Set(datos?.periodos.flatMap((p) => p.Fechas)), [datos])
  const deVacaciones = useMemo(() => new Set(datos?.diasDeVacaciones), [datos])

  const cambio = () => {
    setVersion((v) => v + 1)
    consulta.recargar()
    onCambio()
  }

  if (error && !datos) {
    return <ErrorDeCarga mensaje={error} que="las incapacidades" />
  }
  if (!datos) {
    return (
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    )
  }

  const enCurso = datos.periodos.filter((p) => p.Desde <= datos.hoy && p.Hasta >= datos.hoy).length

  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <section style={retrasoEscalonado(0)} className={cn('space-y-4 rounded-lg border bg-card p-4', ENTRADA)}>
        <h2 className="text-[0.8125rem] font-semibold">Resumen de incapacidades</h2>
        <dl className="grid grid-cols-3 gap-2 text-center sm:gap-3">
          <div className="rounded-lg bg-muted/50 p-2">
            <dt className="text-xs text-muted-foreground">Registradas</dt>
            <dd className="text-xl font-bold tabular-nums">{datos.periodos.length}</dd>
          </div>
          <div className="rounded-lg bg-muted/50 p-2">
            <dt className="text-xs text-muted-foreground">Días</dt>
            <dd className="text-xl font-bold tabular-nums">{datos.totalDias}</dd>
          </div>
          <div className={cn('rounded-lg p-2', enCurso ? 'bg-muted dark:bg-muted/400/20' : 'bg-muted/50')}>
            <dt className="text-xs text-muted-foreground">En curso</dt>
            <dd className="text-xl font-bold tabular-nums">{enCurso}</dd>
          </div>
        </dl>

        {puedeGestionar ? (
          <div className="border-t pt-4">
            <h3 className="mb-3 flex items-center gap-1 text-sm font-semibold">
              Registrar una incapacidad
              <Ayuda>Los días de incapacidad no cuentan como falta. Si ese día checó, cuenta su asistencia normal.</Ayuda>
            </h3>
            <FormularioIncapacidad
              key={version}
              uuid={uuid}
              ingreso={datos.ingreso}
              conIncapacidad={conIncapacidad}
              deVacaciones={deVacaciones}
              onRegistrada={cambio}
            />
          </div>
        ) : (
          <p className="border-t pt-3 text-xs text-muted-foreground">
            Para registrar incapacidades se necesita el permiso "Registrar incapacidades de los trabajadores".
          </p>
        )}
      </section>

      <section style={retrasoEscalonado(1)} className={cn('overflow-hidden rounded-lg border bg-card', ENTRADA)}>
        <h2 className="border-b px-4 py-3 text-[0.8125rem] font-semibold">Incapacidades registradas</h2>
        {datos.periodos.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">Todavía no tiene incapacidades registradas.</p>
        ) : (
          <ul className="divide-y">
            {datos.periodos.map((p) => (
              <FilaIncapacidad key={p.id} periodo={p} hoy={datos.hoy} onQuitada={cambio} />
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

export default IncapacidadEmpleado
