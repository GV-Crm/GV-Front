import { useEffect, useMemo, useState } from 'react'
import { format } from 'date-fns'
import { cn } from 'cn'
import { getNomina, type NominaPeriodo } from './api'
import { filasDeNomina, totalesDeNomina, type SemanaNomina } from './nomina'
import { descargarCsvNomina, descargarExcelNomina, descargarPdfNomina } from './nominaReportes'
import VistaSemanas, { type Formato } from './VistaSemanas'
import ErrorDeCarga from '@/components/ErrorDeCarga'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'

const pesos = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' })
const dinero = (n: number) => pesos.format(n)

type Cache = Record<string, NominaPeriodo>

/**
 * Nómina semanal de los trabajadores activos, como la hoja impresa: una pestaña por semana del mes con faltas, días
 * laborados, costo por día, deducciones y lo que se paga. Los reportes (Excel con una pestaña por semana, PDF y CSV)
 * son del mes completo. Se abre con el botón "Ver por semana" de Nómina general.
 */
function NominaSemanal({ version = 0, onCerrar }: { version?: number; onCerrar: () => void }) {
  const [cache, setCache] = useState<Cache>({})

  // Si cambia algún sueldo, se vuelve a pedir.
  const [versionVista, setVersionVista] = useState(version)
  if (versionVista !== version) {
    setVersionVista(version)
    setCache({})
  }

  const hoy = format(new Date(), 'yyyy-MM-dd')

  async function descargar(formato: Formato, mes: Date, semanas: SemanaNomina[]) {
    // Las semanas del mes que falten se piden ahora.
    const todas = await Promise.all(
      semanas.map(async (s) => ({ semana: s, nomina: cache[s.desde] ?? (await getNomina(s.desde, s.hasta)) })),
    )
    setCache((c) => ({ ...c, ...Object.fromEntries(todas.map((t) => [t.semana.desde, t.nomina])) }))
    if (formato === 'excel') await descargarExcelNomina(mes, todas)
    else if (formato === 'pdf') await descargarPdfNomina(mes, todas)
    else descargarCsvNomina(mes, todas)
  }

  return (
    <VistaSemanas
      titulo="Nómina general"
      empresa={Object.values(cache).find((n) => n.empresa)?.empresa}
      nota={(s) =>
        s.desde <= hoy && hoy <= s.hasta
          ? 'semana en curso: las faltas son hasta hoy'
          : s.desde > hoy
            ? 'todavía no empieza: sin faltas'
            : null
      }
      onCerrar={onCerrar}
      onDescargar={descargar}
    >
      {(semana) => (
        <SemanaDeNomina
          key={semana.desde}
          semana={semana}
          cache={cache}
          onCargada={(n) => setCache((c) => ({ ...c, [semana.desde]: n }))}
        />
      )}
    </VistaSemanas>
  )
}

function SemanaDeNomina({
  semana,
  cache,
  onCargada,
}: {
  semana: SemanaNomina
  cache: Cache
  onCargada: (nomina: NominaPeriodo) => void
}) {
  const nomina = cache[semana.desde]
  const [error, setError] = useState<string | null>(null)
  const [recarga, setRecarga] = useState(0)
  const yaEsta = nomina !== undefined

  useEffect(() => {
    if (yaEsta) return
    let vigente = true
    getNomina(semana.desde, semana.hasta).then(
      (n) => vigente && onCargada(n),
      (err) => vigente && setError(err instanceof Error ? err.message : 'No se pudo cargar la nómina'),
    )
    return () => {
      vigente = false
    }
    // onCargada cambia en cada render; la semana y la recarga son lo que importa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [semana.desde, semana.hasta, yaEsta, recarga])

  const filas = useMemo(() => (nomina ? filasDeNomina(nomina) : []), [nomina])
  const totales = totalesDeNomina(filas)

  return (
    <>
      {error ? (
        <div className="p-4">
          <ErrorDeCarga
            mensaje={error}
            que="la nómina"
            onRecargar={() => {
              setError(null)
              setRecarga((n) => n + 1)
            }}
          />
        </div>
      ) : !nomina ? (
        <Skeleton className="m-4 h-64 rounded-lg" />
      ) : filas.length === 0 ? (
        <p className="p-8 text-center text-sm text-muted-foreground">No hay trabajadores activos en esa semana.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40">
              <TableHead>Departamento</TableHead>
              <TableHead>Puesto</TableHead>
              <TableHead>Nombre</TableHead>
              <TableHead className="text-center">Faltas</TableHead>
              <TableHead className="text-center">Días laborados</TableHead>
              <TableHead className="text-right">Costo x día</TableHead>
              <TableHead className="text-right">Deducciones</TableHead>
              <TableHead className="text-right">Semanal</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filas.map((f) => (
              <TableRow key={f.Uuid}>
                <TableCell className="text-xs text-muted-foreground">{f.Area?.trim() || 'Sin área'}</TableCell>
                <TableCell className="text-xs">{f.Puesto ?? <span className="text-muted-foreground/70">—</span>}</TableCell>
                <TableCell className="font-medium">{f.Nombre}</TableCell>
                <TableCell className="text-center tabular-nums">
                  <span
                    className={cn(
                      'inline-flex min-w-6 justify-center rounded px-1.5',
                      f.faltas > 0 && 'bg-amber-100 font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
                    )}
                    title={
                      [
                        f.justificadas && `${f.justificadas} justificada(s), no se descuentan`,
                        f.vacaciones && `${f.vacaciones} de vacaciones`,
                        f.incapacidades && `${f.incapacidades} de incapacidad`,
                      ]
                        .filter(Boolean)
                        .join(' · ') || undefined
                    }
                  >
                    {f.faltas}
                  </span>
                </TableCell>
                <TableCell className="text-center tabular-nums">{f.diasLaborados}</TableCell>
                <TableCell className="text-right tabular-nums">{f.costoDia === null ? '—' : dinero(f.costoDia)}</TableCell>
                <TableCell className={cn('text-right tabular-nums', f.deducciones && 'text-rose-600 dark:text-rose-400')}>
                  {f.deducciones === null ? '—' : f.deducciones ? `−${dinero(f.deducciones)}` : dinero(0)}
                </TableCell>
                <TableCell className="text-right font-semibold tabular-nums">
                  {f.pago === null ? (
                    <span className="text-xs font-normal text-muted-foreground">Sin sueldo</span>
                  ) : (
                    dinero(f.pago)
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell colSpan={3} className="font-semibold">
                Total · {filas.length} {filas.length === 1 ? 'trabajador' : 'trabajadores'}
                {totales.sinSueldo > 0 && (
                  <span className="ml-1 text-xs font-normal text-muted-foreground">({totales.sinSueldo} sin sueldo)</span>
                )}
              </TableCell>
              <TableCell className="text-center font-semibold tabular-nums">{totales.faltas}</TableCell>
              <TableCell />
              <TableCell className="text-right font-semibold tabular-nums">{dinero(totales.costoDia)}</TableCell>
              <TableCell className="text-right font-semibold tabular-nums">{dinero(totales.deducciones)}</TableCell>
              <TableCell className="text-right font-bold tabular-nums">{dinero(totales.pago)}</TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      )}
    </>
  )
}

export default NominaSemanal
