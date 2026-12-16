import { useMemo, useState, type ReactNode } from 'react'
import { addMonths, format } from 'date-fns'
import { es } from 'date-fns/locale'
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  FileDownIcon,
  FileSpreadsheetIcon,
  FileTextIcon,
  Loader2Icon,
  XIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { periodoCorto, periodoLargo, semanasDelMes, type SemanaNomina } from './nomina'
import { Button } from '@/components/ui/button'
import { avisar } from '@/lib/avisos'

export type Formato = 'excel' | 'pdf' | 'csv'

/**
 * Vista "por semana" de un mes, como la hoja impresa de nómina: elegir el mes, una pestaña por semana (lunes a domingo)
 * y los reportes del mes completo (Excel con una pestaña por semana, PDF y CSV). Lo de cada semana lo dibuja `children`.
 * La usan Nómina general, Nómina externa y Proveedores.
 */
function VistaSemanas({
  titulo,
  empresa,
  nota,
  onCerrar,
  onDescargar,
  children,
}: {
  /** "Nómina semanal", "Nómina externa"… */
  titulo: string
  empresa?: string | null
  /** Aviso bajo el periodo (p. ej. que la semana está en curso). */
  nota?: (semana: SemanaNomina) => string | null
  onCerrar: () => void
  onDescargar: (formato: Formato, mes: Date, semanas: SemanaNomina[]) => Promise<void>
  children: (semana: SemanaNomina) => ReactNode
}) {
  const [mes, setMes] = useState(() => new Date())
  const semanas = useMemo(() => semanasDelMes(mes), [mes])
  const [elegida, setElegida] = useState<string | null>(null)
  const [descargando, setDescargando] = useState<Formato | null>(null)
  // La semana de hoy si está en el mes; si no, la primera.
  const hoy = format(new Date(), 'yyyy-MM-dd')
  const semana = semanas.find((s) => s.desde === elegida) ?? semanas.find((s) => s.desde <= hoy && hoy <= s.hasta) ?? semanas[0]
  const aviso = nota?.(semana)

  function cambiarMes(n: number) {
    setMes(addMonths(mes, n))
    setElegida(null)
  }

  async function descargar(formato: Formato) {
    setDescargando(formato)
    try {
      await onDescargar(formato, mes, semanas)
    } catch (err) {
      avisar.error(err instanceof Error ? err.message : 'No se pudo generar el reporte')
    } finally {
      setDescargando(null)
    }
  }

  const botonReporte = (formato: Formato, Icono: typeof FileTextIcon, texto: string) => (
    <Button size="sm" variant="outline" disabled={descargando !== null} onClick={() => descargar(formato)}>
      {descargando === formato ? (
        <Loader2Icon data-icon="inline-start" className="animate-spin" />
      ) : (
        <Icono data-icon="inline-start" />
      )}
      {texto}
    </Button>
  )

  return (
    <section className="overflow-hidden rounded-lg border bg-card" aria-label={`${titulo} por semana`}>
      <div className="flex flex-wrap items-center gap-2 border-b px-3 py-2">
        <h2 className="mr-auto text-[0.8125rem] font-semibold">{titulo} por semana</h2>
        <div className="flex items-center gap-1">
          <Button size="icon-sm" variant="ghost" aria-label="Mes anterior" onClick={() => cambiarMes(-1)}>
            <ChevronLeftIcon />
          </Button>
          <span className="w-32 text-center text-[0.8125rem] font-medium first-letter:uppercase">
            {format(mes, 'MMMM yyyy', { locale: es })}
          </span>
          <Button size="icon-sm" variant="ghost" aria-label="Mes siguiente" onClick={() => cambiarMes(1)}>
            <ChevronRightIcon />
          </Button>
        </div>
        <div className="flex flex-wrap gap-1.5" aria-label="Descargar el mes">
          {botonReporte('excel', FileSpreadsheetIcon, 'Excel')}
          {botonReporte('pdf', FileDownIcon, 'PDF')}
          {botonReporte('csv', FileTextIcon, 'CSV')}
        </div>
        <Button size="icon-sm" variant="ghost" aria-label="Cerrar la vista por semana" data-ayuda="Cerrar" onClick={onCerrar}>
          <XIcon />
        </Button>
      </div>

      {/* Una pestaña por semana del mes. */}
      <div role="tablist" aria-label="Semanas del mes" className="flex gap-1 overflow-x-auto border-b bg-muted/30 px-2 pt-2">
        {semanas.map((s) => {
          const activa = s.desde === semana.desde
          return (
            <button
              key={s.desde}
              role="tab"
              type="button"
              aria-selected={activa}
              onClick={() => setElegida(s.desde)}
              className={cn(
                '-mb-px shrink-0 rounded-t-md border border-transparent px-3 py-1.5 text-left text-[0.8125rem] transition-colors',
                activa ? 'border-border border-b-card bg-card font-medium' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              Semana {s.numero}
              <span className="block text-xs font-normal text-muted-foreground">{periodoCorto(s)}</span>
            </button>
          )
        })}
      </div>

      <div className="px-4 py-3 text-center">
        {empresa && <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{empresa}</p>}
        <p className="text-base font-semibold">
          {titulo} · Semana {semana.numero}
        </p>
        <p className="text-[0.8125rem] text-muted-foreground first-letter:uppercase">
          {periodoLargo(semana)}
          {aviso && ` · ${aviso}`}
        </p>
      </div>

      {children(semana)}
    </section>
  )
}

export default VistaSemanas
