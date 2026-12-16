import { useRef, useState } from 'react'
import { FileTextIcon, ImageIcon, PaperclipIcon, XIcon } from 'lucide-react'
import { ACEPTA_DOCUMENTO, revisarArchivo } from '@/lib/documentos'
import { cn } from 'cn'

const tamano = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.ceil(bytes / 1024)} KB`

/** Campo para elegir un PDF o una foto en un formulario (se sube al guardar). */
function CampoArchivo({
  etiqueta,
  archivo,
  onCambio,
  disabled,
  obligatorio,
}: {
  etiqueta: string
  /** Si no es opcional (cambia el texto de ayuda). */
  obligatorio?: boolean
  archivo: File | null
  onCambio: (archivo: File | null) => void
  disabled?: boolean
}) {
  const entrada = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const Icono = archivo?.type === 'application/pdf' ? FileTextIcon : ImageIcon

  function elegir(lista: FileList | null) {
    const elegido = lista?.[0]
    if (entrada.current) entrada.current.value = ''
    if (!elegido) return
    const motivo = revisarArchivo(elegido)
    setError(motivo)
    if (!motivo) onCambio(elegido)
  }

  return (
    <div className="flex flex-col gap-1.5 text-sm font-medium">
      <span className="flex items-baseline justify-between gap-2">
        {etiqueta}
        <span className="text-xs font-normal text-muted-foreground">
          {obligatorio ? 'PDF o foto, hasta 10 MB' : 'Opcional · PDF o foto, hasta 10 MB'}
        </span>
      </span>
      {archivo ? (
        <div className="flex min-w-0 items-center gap-2.5 rounded-lg border border-border bg-muted/40 px-3 py-2">
          <Icono className="size-4 shrink-0 text-primary" />
          <span className="min-w-0 flex-1 truncate font-normal">{archivo.name}</span>
          <span className="shrink-0 text-xs font-normal text-muted-foreground tabular-nums">{tamano(archivo.size)}</span>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onCambio(null)}
            aria-label="Quitar archivo"
            className="-mr-1 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
          >
            <XIcon className="size-3.5" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled}
          onClick={() => entrada.current?.click()}
          className={cn(
            'flex items-center justify-center gap-2 rounded-lg border border-dashed border-input px-3 py-2.5 text-[0.8125rem] font-normal text-muted-foreground transition-colors',
            'hover:border-primary/50 hover:bg-primary/[0.04] hover:text-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-50',
          )}
        >
          <PaperclipIcon className="size-4" />
          Adjuntar archivo
        </button>
      )}
      {error && (
        <p role="alert" className="text-xs font-normal text-destructive">
          {error}
        </p>
      )}
      <input
        ref={entrada}
        type="file"
        accept={ACEPTA_DOCUMENTO}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => elegir(e.target.files)}
      />
    </div>
  )
}

export default CampoArchivo

/** Se registró, pero el archivo no se pudo subir: se avisa y se puede adjuntar después desde la lista. */
export function AvisoArchivoFallido({ motivo, onListo }: { motivo: string; onListo: () => void }) {
  return (
    <div
      role="alert"
      className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
    >
      <p className="font-medium">Se registró, pero el archivo no se subió.</p>
      <p className="text-xs">{motivo} Puedes adjuntarlo desde la lista.</p>
      <button type="button" onClick={onListo} className="text-xs font-semibold underline underline-offset-2">
        Entendido
      </button>
    </div>
  )
}
