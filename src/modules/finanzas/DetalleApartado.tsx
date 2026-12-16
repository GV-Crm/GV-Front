import { useState, type FormEvent } from 'react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import {
  ArrowLeftIcon,
  CalendarCheckIcon,
  FileSpreadsheetIcon,
  ExternalLinkIcon,
  FileTextIcon,
  ImageIcon,
  Loader2Icon,
  Trash2Icon,
  DownloadIcon,
  PencilIcon,
  PenLineIcon,
  PiggyBankIcon,
  TargetIcon,
  UploadIcon,
} from 'lucide-react'
import { getDetalleApartado, archivarFirmado, ligaFirmado, quitarFirmado, type Apartado, type FirmaApartado } from './api'
import { descargarExcelApartado } from './excelApartado'
import { cn } from 'cn'
import { dinero, fechaCorta, hoyClave } from './formato'
import { descargarDesdeLiga } from '@/lib/documentos'
import CampoArchivo from '@/components/CampoArchivo'
import { Campo } from '@/components/Campo'
import FormularioApartado from './FormularioApartado'
import TarjetaTotal from './TarjetaTotal'
import { planDelApartado, rangoSemana, type SemanaApartado } from './semanasApartado'
import ErrorDeCarga from '@/components/ErrorDeCarga'
import { Button } from '@/components/ui/button'
import { confirmar } from '@/lib/confirmar'
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableHead, TableHeader, TableCell, TableRow } from '@/components/ui/table'
import { avisar } from '@/lib/avisos'
import { useDatos } from '@/lib/consultas'

const diaCorto = (fecha: Date) => format(fecha, 'EEE d MMM', { locale: es }).replace('.', '')

/** Subir el documento ya firmado (PDF o foto) y archivarlo con la fecha a la que corresponde. */
function DialogoFirmado({
  apartado,
  onCerrar,
  onArchivado,
}: {
  apartado: Apartado
  onCerrar: () => void
  onArchivado: () => void
}) {
  const [archivo, setArchivo] = useState<File | null>(null)
  const [corte, setCorte] = useState(hoyClave())
  const [nota, setNota] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (!archivo) return setError('Elige el documento firmado')
    setEnviando(true)
    setError(null)
    try {
      await archivarFirmado(apartado.id, archivo, { corte, nota: nota.trim() || undefined })
      onArchivado()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo subir')
      setEnviando(false)
    }
  }

  return (
    <Dialog open onOpenChange={(v) => !v && !enviando && onCerrar()}>
      <DialogContent>
        <form onSubmit={guardar} className="flex min-h-0 flex-1 flex-col">
          <DialogHeader>
            <DialogTitle>Archivar documento firmado</DialogTitle>
          </DialogHeader>
          <DialogBody className="grid gap-3">
            <p className="text-[0.8125rem] text-muted-foreground">
              Descarga el Excel, imprímelo, que lo firmen los responsables y sube aquí el escaneo o la foto. Queda guardado junto
              con los anteriores.
            </p>
            <CampoArchivo obligatorio etiqueta="Documento firmado" archivo={archivo} onCambio={setArchivo} disabled={enviando} />
            <Campo etiqueta="Fecha del documento">
              <Input type="date" required value={corte} onChange={(e) => setCorte(e.target.value)} />
            </Campo>
            <Campo etiqueta="Nota (opcional)">
              <Input
                maxLength={200}
                placeholder="Ej. Corte de noviembre"
                value={nota}
                onChange={(e) => setNota(e.target.value)}
              />
            </Campo>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={enviando} onClick={onCerrar}>
              Cancelar
            </Button>
            <Button type="submit" disabled={enviando || !archivo}>
              {enviando ? (
                <Loader2Icon data-icon="inline-start" className="animate-spin" />
              ) : (
                <UploadIcon data-icon="inline-start" />
              )}
              Archivar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function FilaSemana({ semana: s, metaTotal }: { semana: SemanaApartado; metaTotal: number }) {
  const futura = s.cuando === 'futura'
  const falto = s.cuando === 'pasada' && s.meta !== null && s.meta > 0 && s.real < s.meta
  const conceptos = [...new Set(s.movimientos.map((m) => (m.Tipo === 'entrada' ? 'Retiro' : (m.Concepto ?? 'Aportación'))))]
  return (
    <TableRow
      className={cn(
        s.cuando === 'actual' && 'bg-primary/[0.04]',
        futura && 'text-muted-foreground',
        s.acumulado >= metaTotal && metaTotal > 0 && !s.programado && 'bg-emerald-50/60 dark:bg-emerald-500/5',
      )}
    >
      <TableCell className="whitespace-nowrap">
        <span className="block font-medium text-foreground">
          Semana {s.numero}
          {s.cuando === 'actual' && <span className="ml-1.5 text-xs font-normal text-primary">esta semana</span>}
        </span>
        <span className="block text-xs text-muted-foreground">{rangoSemana(s)}</span>
      </TableCell>
      <TableCell className="max-w-56 text-xs">
        {s.movimientos.length > 0 && <span className="line-clamp-2 text-muted-foreground">{conceptos.join(', ')}</span>}
        {s.programado ? (
          <span className="block italic">Por apartar · {diaCorto(s.sabado)}</span>
        ) : s.movimientos.length ? null : (
          <span className="text-muted-foreground/70">—</span>
        )}
      </TableCell>
      <TableCell className="text-right tabular-nums text-muted-foreground">{s.meta === null ? '—' : dinero(s.meta)}</TableCell>
      <TableCell
        className={cn(
          'text-right font-medium tabular-nums',
          s.programado && 'font-normal text-muted-foreground italic',
          falto && 'text-amber-600 dark:text-amber-400',
          s.monto < 0 && 'text-rose-600 dark:text-rose-400',
        )}
      >
        {s.monto === 0 ? '—' : dinero(s.monto)}
        {falto && <span className="block text-xs font-normal">faltó {dinero(s.meta! - s.real)}</span>}
        {s.programado && s.real > 0 && <span className="block text-xs font-normal not-italic">ya {dinero(s.real)}</span>}
      </TableCell>
      <TableCell className="text-right tabular-nums">{dinero(s.acumulado)}</TableCell>
      <TableCell className="text-right tabular-nums">{dinero(s.pendiente)}</TableCell>
    </TableRow>
  )
}

function DocumentoFirmado({
  apartado,
  firma: f,
  puedeRegistrar,
  onQuitado,
}: {
  apartado: Apartado
  firma: FirmaApartado
  puedeRegistrar: boolean
  onQuitado: () => void
}) {
  const [ocupado, setOcupado] = useState<'ver' | 'descargar' | 'quitar' | null>(null)
  const esPdf = f.Ruta.toLowerCase().endsWith('.pdf')
  const Icono = esPdf ? FileTextIcon : ImageIcon

  async function ver() {
    // La ventana se abre antes de pedir la liga para que el navegador no la bloquee.
    const ventana = window.open('', '_blank')
    setOcupado('ver')
    try {
      const url = await ligaFirmado(apartado.id, f.id)
      if (ventana) ventana.location.href = url
      else window.location.href = url
    } catch (err) {
      ventana?.close()
      avisar.error(err instanceof Error ? err.message : 'No se pudo abrir')
    } finally {
      setOcupado(null)
    }
  }

  async function descargar() {
    setOcupado('descargar')
    try {
      descargarDesdeLiga(await ligaFirmado(apartado.id, f.id, `Firmado ${apartado.Nombre} ${f.Corte}`))
    } catch (err) {
      avisar.error(err instanceof Error ? err.message : 'No se pudo descargar')
    } finally {
      setOcupado(null)
    }
  }

  async function quitar() {
    if (
      !(await confirmar({
        titulo: `¿Quitar el documento firmado del ${fechaCorta(f.Corte)}?`,
        detalle: 'Se borra el archivo y no se puede recuperar.',
      }))
    )
      return
    setOcupado('quitar')
    try {
      await quitarFirmado(apartado.id, f.id)
      onQuitado()
    } catch (err) {
      avisar.error(err instanceof Error ? err.message : 'No se pudo quitar')
      setOcupado(null)
    }
  }

  return (
    <li className="flex items-start gap-2.5 py-2.5">
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
        <Icono className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[0.8125rem] font-medium">Al {fechaCorta(f.Corte)}</p>
        {f.Nota && <p className="truncate text-xs text-muted-foreground">{f.Nota}</p>}
        <p className="text-xs text-muted-foreground">
          {esPdf ? 'PDF' : 'Foto'} · subido {format(new Date(f.SubidoEn), 'd MMM yyyy', { locale: es })}
          {f.SubidoPor ? ` por ${f.SubidoPor}` : ''}
        </p>
        {f.Firmantes.length > 0 && (
          <p className="mt-0.5 text-xs text-muted-foreground">Firman: {f.Firmantes.map((r) => r.Nombre).join(', ')}</p>
        )}
      </div>
      <div className="flex shrink-0">
        <Button
          size="icon-sm"
          variant="ghost"
          data-ayuda="Ver"
          aria-label="Ver documento firmado"
          disabled={!!ocupado}
          onClick={ver}
        >
          {ocupado === 'ver' ? <Loader2Icon className="animate-spin" /> : <ExternalLinkIcon />}
        </Button>
        <Button
          size="icon-sm"
          variant="ghost"
          data-ayuda="Descargar"
          aria-label="Descargar documento firmado"
          disabled={!!ocupado}
          onClick={descargar}
        >
          {ocupado === 'descargar' ? <Loader2Icon className="animate-spin" /> : <DownloadIcon />}
        </Button>
        {puedeRegistrar && (
          <Button
            size="icon-sm"
            variant="ghost"
            className="text-muted-foreground hover:text-destructive"
            data-ayuda="Quitar"
            aria-label="Quitar documento firmado"
            disabled={!!ocupado}
            onClick={quitar}
          >
            {ocupado === 'quitar' ? <Loader2Icon className="animate-spin" /> : <Trash2Icon />}
          </Button>
        )}
      </div>
    </li>
  )
}

/**
 * Un apartado por semana: la meta repartida entre semanas, lo que se ha apartado cada una y lo programado para
 * llegar. Desde aquí se descarga el Excel para firmar y se archivan los documentos firmados.
 */
function DetalleApartado({
  apartado: a,
  puedeRegistrar,
  onVolver,
  onCambio,
}: {
  apartado: Apartado
  puedeRegistrar: boolean
  onVolver: () => void
  /** Cuando se edita: hay que volver a cargar los apartados. */
  onCambio: () => void
}) {
  // El acumulado va en la clave: si cambia (se registró un movimiento), el detalle se vuelve a pedir.
  const consulta = useDatos(['apartado', a.id, a.acumulado], () => getDetalleApartado(a.id))
  const datos = consulta.datos ?? null
  const error = consulta.error && !datos ? consulta.error.message : null
  const recargar = consulta.recargar
  const [editando, setEditando] = useState(false)
  const [subiendo, setSubiendo] = useState(false)
  const [descargando, setDescargando] = useState(false)

  const plan = datos ? planDelApartado(a, datos.movimientos) : null

  async function descargar() {
    if (!datos) return
    setDescargando(true)
    try {
      await descargarExcelApartado(a, datos.movimientos)
    } catch (err) {
      avisar.error(err instanceof Error ? err.message : 'No se pudo generar el Excel')
    } finally {
      setDescargando(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start gap-2">
        <Button size="icon-sm" variant="ghost" aria-label="Volver a apartados" data-ayuda="Volver a apartados" onClick={onVolver}>
          <ArrowLeftIcon />
        </Button>
        <div className="mr-auto min-w-0">
          <h2 className="truncate text-base font-semibold">{a.Beneficiario ?? a.Nombre}</h2>
          <p className="truncate text-[0.8125rem] text-muted-foreground">
            {[a.Beneficiario ? a.Nombre : null, a.Descripcion].filter(Boolean).join(' · ') || 'Apartado'}
          </p>
        </div>
        {puedeRegistrar && (
          <Button size="sm" variant="outline" onClick={() => setEditando(true)}>
            <PencilIcon data-icon="inline-start" />
            Editar
          </Button>
        )}
        <Button size="sm" variant="outline" disabled={!datos || descargando} onClick={descargar}>
          {descargando ? (
            <Loader2Icon data-icon="inline-start" className="animate-spin" />
          ) : (
            <FileSpreadsheetIcon data-icon="inline-start" />
          )}
          Generar Excel
        </Button>
        {puedeRegistrar && (
          <Button size="sm" onClick={() => setSubiendo(true)}>
            <UploadIcon data-icon="inline-start" />
            Subir firmado
          </Button>
        )}
      </div>

      {error ? (
        <ErrorDeCarga mensaje={error} que="el apartado" onRecargar={recargar} />
      ) : !plan || !datos ? (
        <div className="flex flex-col gap-4">
          <Skeleton className="h-24 rounded-lg" />
          <Skeleton className="h-72 rounded-lg" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 divide-y rounded-lg border bg-card sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <TarjetaTotal icono={TargetIcon} titulo="Meta" valor={dinero(plan.meta)} detalle={a.Nombre} posicion={0} />
            <TarjetaTotal
              icono={PiggyBankIcon}
              titulo="Acumulado"
              valor={dinero(plan.acumulado)}
              detalle={`${plan.meta ? Math.round((plan.acumulado / plan.meta) * 100) : 0}% de la meta`}
              destacada
              posicion={1}
            />
            <TarjetaTotal
              icono={CalendarCheckIcon}
              titulo="Por semana"
              valor={plan.porSemana === null ? '—' : dinero(plan.porSemana)}
              detalle={
                plan.origen === 'aporte'
                  ? 'Cantidad fija'
                  : plan.origen === 'fecha'
                    ? `Para llegar al ${fechaCorta(a.FechaLimite!)}`
                    : 'Sin reparto: edita y pon cuánto por semana'
              }
              posicion={2}
            />
            <TarjetaTotal
              icono={PenLineIcon}
              titulo="Pendiente"
              valor={dinero(plan.pendiente)}
              detalle={
                plan.cumplida
                  ? 'Meta cumplida'
                  : plan.completa
                    ? `Se completa el ${diaCorto(plan.completa)}`
                    : 'Sin fecha para completar'
              }
              posicion={3}
            />
          </div>

          {plan.atrasadas > 0 && !plan.cumplida && (
            <p className="rounded-md bg-amber-50 px-3 py-2 text-[0.8125rem] text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
              En {plan.atrasadas} {plan.atrasadas === 1 ? 'semana' : 'semanas'} se apartó menos de lo que tocaba.
              {plan.origen === 'fecha' && ' Lo que falta se repartió entre las semanas que quedan.'}
            </p>
          )}

          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]">
            <section className="overflow-hidden rounded-lg border bg-card">
              <h3 className="border-b px-4 py-2.5 text-[0.8125rem] font-semibold">Por semana</h3>
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead>Semana</TableHead>
                    <TableHead>Referencia</TableHead>
                    <TableHead className="text-right">Tocaba</TableHead>
                    <TableHead className="text-right">Apartado</TableHead>
                    <TableHead className="text-right">Acumulado</TableHead>
                    <TableHead className="text-right">Pendiente</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {plan.semanas.map((s) => (
                    <FilaSemana key={s.clave} semana={s} metaTotal={plan.meta} />
                  ))}
                </TableBody>
              </Table>
            </section>

            <section className="rounded-lg border bg-card">
              <h3 className="border-b px-4 py-2.5 text-[0.8125rem] font-semibold">Firmas</h3>
              <div className="px-4 py-3">
                <p className="text-xs font-medium text-muted-foreground">Firman el documento</p>
                {a.Responsables.length ? (
                  <ul className="mt-1.5 flex flex-col gap-1">
                    {a.Responsables.map((r, i) => (
                      <li key={i} className="text-[0.8125rem]">
                        <span className="font-medium">{r.Nombre}</span>
                        {r.Cargo && <span className="block text-xs text-muted-foreground">{r.Cargo}</span>}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-[0.8125rem] text-muted-foreground">
                    Nadie todavía.{puedeRegistrar && ' Agrégalos en Editar para que salgan en el Excel.'}
                  </p>
                )}
              </div>
              <div className="border-t px-4 pt-3 pb-1">
                <p className="text-xs font-medium text-muted-foreground">
                  Documentos firmados {datos.firmas.length > 0 && `(${datos.firmas.length})`}
                </p>
                {datos.firmas.length ? (
                  <ul className="divide-y">
                    {datos.firmas.map((f) => (
                      <DocumentoFirmado key={f.id} apartado={a} firma={f} puedeRegistrar={puedeRegistrar} onQuitado={recargar} />
                    ))}
                  </ul>
                ) : (
                  <p className="py-2 text-[0.8125rem] text-muted-foreground">
                    Ninguno. Genera el Excel, fírmenlo y súbelo para archivarlo.
                  </p>
                )}
              </div>
            </section>
          </div>
        </>
      )}

      {editando && (
        <FormularioApartado
          apartado={a}
          onCerrar={() => setEditando(false)}
          onGuardado={() => {
            setEditando(false)
            onCambio()
          }}
        />
      )}
      {subiendo && (
        <DialogoFirmado
          apartado={a}
          onCerrar={() => setSubiendo(false)}
          onArchivado={() => {
            setSubiendo(false)
            recargar()
          }}
        />
      )}
    </div>
  )
}

export default DetalleApartado
