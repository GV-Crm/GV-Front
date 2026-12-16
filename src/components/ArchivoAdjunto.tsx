import { useEffect, useRef, useState, type ReactNode } from 'react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import {
  DownloadIcon,
  EllipsisIcon,
  ExternalLinkIcon,
  FileTextIcon,
  HistoryIcon,
  ImageIcon,
  Loader2Icon,
  PaperclipIcon,
  PencilIcon,
  RefreshCwIcon,
  Trash2Icon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { usePuede, type Accion, type Recurso } from '@/auth/permisos'
import {
  ACEPTA_DOCUMENTO,
  editarTexto,
  getHistorial,
  ligaDocumento,
  ligaDocumentoAnterior,
  descargarDesdeLiga,
  quitarDocumento,
  subirDocumento,
  tipoDeArchivo,
  type CambioRegistro,
  type RefDocumento,
} from '@/lib/documentos'
import { cn } from 'cn'
import { avisar } from '@/lib/avisos'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

/** Con qué permiso se da de alta cada tipo de registro y cómo se llama su texto. */
const TIPOS: Record<RefDocumento['tipo'], { alta: [Accion, Recurso]; recurso: Recurso; texto: string; max: number }> = {
  incapacidad: { alta: ['gestionar', 'Incapacidad'], recurso: 'Incapacidad', texto: 'leyenda', max: 500 },
  vacaciones: { alta: ['gestionar', 'Vacaciones'], recurso: 'Vacaciones', texto: 'nota', max: 300 },
  falta: { alta: ['justificar', 'Falta'], recurso: 'Falta', texto: 'motivo', max: 300 },
}

/** Abre la liga en otra pestaña. La pestaña se abre antes de pedirla: si se abre después, el navegador la bloquea. */
async function abrir(pedirLiga: () => Promise<string>) {
  const pestana = window.open('', '_blank')
  try {
    const url = await pedirLiga()
    if (pestana) pestana.location.href = url
    else window.location.href = url
  } catch (err) {
    pestana?.close()
    throw err
  }
}

/**
 * El archivo de respaldo de un registro (incapacidad, vacaciones o falta justificada) y su texto (leyenda, nota o
 * motivo): verlos, su historial de cambios y, con permiso (por rol):
 *   - adjuntar un archivo si no tiene: quien da de alta el registro o quien lo puede editar;
 *   - cambiar o quitar el archivo y editar el texto: "editar" Incapacidad / Vacaciones / Falta.
 * El texto se dibuja con `mostrarTexto` (cada pantalla lo muestra a su manera) para que se vea ya editado.
 */
function ArchivoAdjunto({
  referencia,
  ruta: rutaInicial,
  texto: textoInicial,
  mostrarTexto,
  etiqueta = 'Archivo',
  nombreArchivo,
  className,
}: {
  referencia: RefDocumento
  ruta: string | null | undefined
  /** Leyenda, nota o motivo guardado. Sin `mostrarTexto` no se muestra ni se edita. */
  texto?: string | null
  mostrarTexto?: (texto: string | null) => ReactNode
  /** Cómo se llama el archivo: "Comprobante", "Oficio"… */
  etiqueta?: string
  /** Nombre (sin extensión) con el que se descarga, p. ej. "Comprobante incapacidad 2026-12-05". */
  nombreArchivo?: string
  className?: string
}) {
  const tipo = TIPOS[referencia.tipo]
  const nombre = nombreArchivo ?? nombrePorDefecto(referencia, etiqueta)
  const puedeAlta = usePuede(...tipo.alta)
  const puedeEditar = usePuede('editar', tipo.recurso)
  const puedeAdjuntar = puedeAlta || puedeEditar

  const [ruta, setRuta] = useState(rutaInicial ?? null)
  const [texto, setTexto] = useState(textoInicial ?? null)
  const [editandoTexto, setEditandoTexto] = useState<string | null>(null)
  const [verHistorial, setVerHistorial] = useState(false)
  const [ocupado, setOcupado] = useState<'ver' | 'descargar' | 'subir' | 'quitar' | 'texto' | null>(null)
  const [confirmando, setConfirmando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const entrada = useRef<HTMLInputElement>(null)

  async function hacer(accion: 'ver' | 'descargar' | 'subir' | 'quitar' | 'texto', tarea: () => Promise<void>) {
    setOcupado(accion)
    setError(null)
    try {
      await tarea()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo completar')
    } finally {
      setOcupado(null)
    }
  }

  const ver = () => hacer('ver', () => abrir(() => ligaDocumento(referencia)))
  const descargar = () => hacer('descargar', async () => descargarDesdeLiga(await ligaDocumento(referencia, nombre)))

  const subir = (archivo: File | undefined) => {
    if (entrada.current) entrada.current.value = ''
    if (!archivo) return
    const habia = Boolean(ruta)
    hacer('subir', async () => {
      setRuta(await subirDocumento(referencia, archivo))
      avisar.exito(habia ? 'Archivo cambiado (el anterior queda en el historial)' : 'Archivo adjuntado')
    })
  }

  const quitar = () =>
    hacer('quitar', async () => {
      await quitarDocumento(referencia)
      setRuta(null)
      setConfirmando(false)
    })

  const guardarTexto = () =>
    hacer('texto', async () => {
      setTexto(await editarTexto(referencia, editandoTexto ?? ''))
      setEditandoTexto(null)
    })

  const conTexto = mostrarTexto !== undefined
  const Icono = ruta && tipoDeArchivo(ruta) === 'PDF' ? FileTextIcon : ImageIcon

  return (
    <div className={cn('space-y-1', className)}>
      {conTexto &&
        (editandoTexto !== null ? (
          <div className="space-y-1.5">
            <textarea
              value={editandoTexto}
              onChange={(e) => setEditandoTexto(e.target.value)}
              maxLength={tipo.max}
              rows={3}
              autoFocus
              aria-label={`Editar ${tipo.texto}`}
              className="w-full resize-y rounded-md border border-input bg-background px-2.5 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            />
            <div className="flex items-center gap-1">
              <span className="mr-auto text-xs text-muted-foreground tabular-nums">
                {editandoTexto.length}/{tipo.max}
              </span>
              <Button type="button" variant="ghost" size="xs" disabled={ocupado !== null} onClick={() => setEditandoTexto(null)}>
                Cancelar
              </Button>
              <Button
                type="button"
                size="xs"
                disabled={ocupado !== null || (referencia.tipo === 'falta' && !editandoTexto.trim())}
                onClick={guardarTexto}
              >
                {ocupado === 'texto' && <Loader2Icon className="animate-spin" />}
                Guardar {tipo.texto}
              </Button>
            </div>
          </div>
        ) : (
          mostrarTexto(texto)
        ))}

      <div className="flex flex-wrap items-center gap-1">
        {ruta ? (
          <button
            type="button"
            onClick={ver}
            disabled={ocupado !== null}
            className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border bg-card px-2 text-xs font-medium hover:bg-muted disabled:opacity-60"
          >
            {ocupado === 'ver' ? <Loader2Icon className="size-3.5 animate-spin" /> : <Icono className="size-3.5 text-primary" />}
            {etiqueta} ({tipoDeArchivo(ruta)})
            <ExternalLinkIcon className="size-3 text-muted-foreground" />
          </button>
        ) : (
          puedeAdjuntar && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              className="-ml-2 text-muted-foreground"
              disabled={ocupado !== null}
              onClick={() => entrada.current?.click()}
            >
              {ocupado === 'subir' ? <Loader2Icon className="animate-spin" /> : <PaperclipIcon />}
              Adjuntar {etiqueta.toLowerCase()}
            </Button>
          )
        )}

        {/* Las demás acciones del archivo, con su nombre escrito, en el menú «⋯». */}
        {ruta && !confirmando && (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Más acciones de ${etiqueta.toLowerCase()}`}
                  data-ayuda="Más acciones"
                  disabled={ocupado !== null}
                />
              }
            >
              {ocupado === 'descargar' || ocupado === 'subir' ? <Loader2Icon className="animate-spin" /> : <EllipsisIcon />}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-48">
              <DropdownMenuItem onClick={descargar}>
                <DownloadIcon />
                Descargar
              </DropdownMenuItem>
              {puedeEditar && (
                <>
                  <DropdownMenuItem onClick={() => entrada.current?.click()}>
                    <RefreshCwIcon />
                    Cambiar archivo
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onClick={() => setConfirmando(true)}>
                    <Trash2Icon />
                    Quitar archivo
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {confirmando && (
          <span className="flex items-center gap-1 text-xs">
            ¿Quitar el archivo? Queda en el historial.
            <Button type="button" variant="ghost" size="xs" disabled={ocupado !== null} onClick={() => setConfirmando(false)}>
              No
            </Button>
            <Button type="button" variant="destructive" size="xs" disabled={ocupado !== null} onClick={quitar}>
              {ocupado === 'quitar' && <Loader2Icon className="animate-spin" />}
              Sí, quitar
            </Button>
          </span>
        )}

        {conTexto && puedeEditar && editandoTexto === null && !confirmando && (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="text-muted-foreground"
            disabled={ocupado !== null}
            onClick={() => setEditandoTexto(texto ?? '')}
          >
            <PencilIcon />
            Editar {tipo.texto}
          </Button>
        )}
        {!confirmando && (
          <Button type="button" variant="ghost" size="xs" className="text-muted-foreground" onClick={() => setVerHistorial(true)}>
            <HistoryIcon />
            Historial
          </Button>
        )}
      </div>

      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      <input
        ref={entrada}
        type="file"
        accept={ACEPTA_DOCUMENTO}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => subir(e.target.files?.[0])}
      />

      <Dialog open={verHistorial} onOpenChange={setVerHistorial}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Historial de cambios</DialogTitle>
            <DialogDescription>Lo que se ha guardado en este registro, del cambio más reciente al primero.</DialogDescription>
          </DialogHeader>
          {verHistorial && (
            <ListaHistorial referencia={referencia} etiqueta={etiqueta} nombreTexto={tipo.texto} nombreArchivo={nombre} />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

/** "Comprobante incapacidad 12" o "Archivo falta 2026-12-08" si la pantalla no da un nombre. */
function nombrePorDefecto(ref: RefDocumento, etiqueta: string) {
  return ref.tipo === 'falta' ? `${etiqueta} falta ${ref.fecha}` : `${etiqueta} ${ref.tipo} ${ref.id}`
}

const ACCIONES: Record<CambioRegistro['Accion'], string> = {
  alta: 'Se registró',
  edicion: 'Se editó',
  archivo: 'Se adjuntó un archivo',
  archivo_quitado: 'Se quitó el archivo',
  baja: 'Se quitó el registro',
}

function ListaHistorial({
  referencia,
  etiqueta,
  nombreTexto,
  nombreArchivo,
}: {
  referencia: RefDocumento
  etiqueta: string
  nombreTexto: string
  nombreArchivo: string
}) {
  const [cambios, setCambios] = useState<CambioRegistro[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [abriendo, setAbriendo] = useState<string | null>(null)

  // Se pide al abrir el diálogo (este componente solo existe mientras está abierto).
  const tipo = referencia.tipo
  const clave = referencia.tipo === 'falta' ? `${referencia.uuid}|${referencia.fecha}` : String(referencia.id)
  useEffect(() => {
    let vigente = true
    const ref = (
      tipo === 'falta' ? { tipo, uuid: clave.split('|')[0], fecha: clave.split('|')[1] } : { tipo, id: Number(clave) }
    ) as RefDocumento
    getHistorial(ref).then(
      (lista) => vigente && setCambios(lista),
      (err) => vigente && setError(err instanceof Error ? err.message : 'No se pudo cargar el historial'),
    )
    return () => {
      vigente = false
    }
  }, [tipo, clave])

  async function verArchivo(ruta: string, descargar = false) {
    setAbriendo(ruta)
    try {
      if (descargar) {
        const fecha = cambios?.find((c) => c.Documento === ruta)?.Fecha.slice(0, 10)
        descargarDesdeLiga(await ligaDocumentoAnterior(referencia, ruta, `${nombreArchivo} (versión ${fecha ?? 'anterior'})`))
      } else await abrir(() => ligaDocumentoAnterior(referencia, ruta))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo abrir el archivo')
    } finally {
      setAbriendo(null)
    }
  }

  if (error)
    return (
      <p role="alert" className="text-sm text-destructive">
        {error}
      </p>
    )
  if (!cambios)
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2Icon className="size-4 animate-spin" /> Cargando…
      </p>
    )
  if (cambios.length === 0)
    return <p className="text-sm text-muted-foreground">Todavía no hay cambios guardados en el historial de este registro.</p>

  return (
    <ol className="relative ml-2 space-y-4 border-l border-border pl-4">
      {cambios.map((c) => {
        const textoAntes = c.Antes?.texto
        const textoDespues = c.Despues?.texto
        const cambioTexto = c.Accion === 'edicion' || (c.Accion === 'alta' && textoDespues)
        return (
          <li key={c.id} className="relative space-y-1 text-sm">
            <span className="absolute top-1.5 -left-[1.3rem] size-2 rounded-full bg-primary" aria-hidden />
            <p className="font-medium">
              {c.Accion === 'archivo' && c.Antes?.documento
                ? 'Se cambió el archivo'
                : c.Accion === 'edicion'
                  ? `Se editó ${nombreTexto === 'nota' ? 'la nota' : nombreTexto === 'leyenda' ? 'la leyenda' : 'el motivo'}`
                  : ACCIONES[c.Accion]}
            </p>
            <p className="text-xs text-muted-foreground">
              {format(new Date(c.Fecha), "d 'de' MMMM yyyy, HH:mm", { locale: es })}
              {c.Usuario && ` · ${c.Usuario}`}
            </p>
            {cambioTexto && (
              <div className="space-y-1 rounded-md bg-muted/50 px-2.5 py-1.5 text-xs">
                {c.Accion === 'edicion' && (
                  <p className="break-words whitespace-pre-line text-muted-foreground line-through">
                    {textoAntes || `Sin ${nombreTexto}`}
                  </p>
                )}
                <p className="break-words whitespace-pre-line">{textoDespues || `Sin ${nombreTexto}`}</p>
              </div>
            )}
            {c.Accion === 'baja' && c.Antes?.texto && (
              <p className="rounded-md bg-muted/50 px-2.5 py-1.5 text-xs break-words whitespace-pre-line">{c.Antes.texto}</p>
            )}
            {c.Documento && (c.Accion === 'archivo' || c.Accion === 'archivo_quitado' || c.Accion === 'baja') && (
              <Button
                type="button"
                variant="outline"
                size="xs"
                disabled={abriendo !== null}
                onClick={() => verArchivo(c.Documento!)}
              >
                {abriendo === c.Documento ? <Loader2Icon className="animate-spin" /> : <ExternalLinkIcon />}
                {c.Accion === 'archivo' ? `Ver ${etiqueta.toLowerCase()}` : `Ver ${etiqueta.toLowerCase()} que se quitó`} (
                {tipoDeArchivo(c.Documento)})
              </Button>
            )}
            {c.Documento && (c.Accion === 'archivo' || c.Accion === 'archivo_quitado' || c.Accion === 'baja') && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                className="ml-1 text-muted-foreground"
                disabled={abriendo !== null}
                onClick={() => verArchivo(c.Documento!, true)}
              >
                <DownloadIcon />
                Descargar
              </Button>
            )}
          </li>
        )
      })}
    </ol>
  )
}

export default ArchivoAdjunto
