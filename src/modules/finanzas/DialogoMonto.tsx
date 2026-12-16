import { useState, type FormEvent, type ReactNode } from 'react'
import { CheckIcon, Loader2Icon } from 'lucide-react'
import { aNumero, hoyClave } from './formato'
import { Campo } from '@/components/Campo'
import CampoArchivo, { AvisoArchivoFallido } from '@/components/CampoArchivo'
import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'

/**
 * Diálogo corto para registrar un monto con fecha y concepto (abono, aportación o retiro).
 * Con `archivo` muestra además un campo opcional para adjuntar un PDF o foto (p. ej. la firma de los responsables).
 * Si `onGuardar` regresa un texto, el monto sí se guardó pero el archivo no: se avisa antes de cerrar.
 * Se monta solo mientras está abierto, así empieza siempre limpio.
 */
function DialogoMonto({
  titulo,
  boton,
  montoInicial = '',
  encabezado,
  archivo: campoArchivo,
  onCerrar,
  onGuardar,
}: {
  titulo: string
  boton: string
  montoInicial?: string
  /** Algo que mostrar arriba (p. ej. cuánto se debe). */
  encabezado?: ReactNode
  /** Campo de archivo opcional: su etiqueta (p. ej. "Firma (opcional)"). */
  archivo?: { etiqueta: string; ayuda?: string }
  onCerrar: () => void
  onGuardar: (datos: { monto: number; fecha: string; concepto?: string; archivo: File | null }) => Promise<void | string>
}) {
  const [monto, setMonto] = useState(montoInicial)
  const [fecha, setFecha] = useState(hoyClave())
  const [concepto, setConcepto] = useState('')
  const [elegido, setElegido] = useState<File | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [archivoFallido, setArchivoFallido] = useState<string | null>(null)

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true)
    setError(null)
    try {
      const aviso = await onGuardar({ monto: aNumero(monto), fecha, concepto: concepto.trim() || undefined, archivo: elegido })
      if (aviso) setArchivoFallido(aviso)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar')
      setEnviando(false)
    }
  }

  return (
    <Dialog open onOpenChange={(v) => !v && onCerrar()}>
      <DialogContent>
        <form onSubmit={guardar} className="flex min-h-0 flex-1 flex-col">
          <DialogHeader>
            <DialogTitle>{titulo}</DialogTitle>
          </DialogHeader>
          <DialogBody className="grid gap-3 sm:grid-cols-2">
            {encabezado && <div className="sm:col-span-2">{encabezado}</div>}
            <Campo etiqueta="Monto">
              <Input
                required
                autoFocus
                inputMode="decimal"
                placeholder="$0.00"
                value={monto}
                onChange={(e) => setMonto(e.target.value)}
              />
            </Campo>
            <Campo etiqueta="Fecha">
              <Input type="date" required value={fecha} onChange={(e) => setFecha(e.target.value)} />
            </Campo>
            <Campo etiqueta="Concepto" className="sm:col-span-2">
              <Input maxLength={200} value={concepto} onChange={(e) => setConcepto(e.target.value)} />
            </Campo>
            {campoArchivo && (
              <div className="space-y-1 sm:col-span-2">
                <CampoArchivo etiqueta={campoArchivo.etiqueta} archivo={elegido} onCambio={setElegido} disabled={enviando} />
                {campoArchivo.ayuda && <p className="text-xs text-muted-foreground">{campoArchivo.ayuda}</p>}
              </div>
            )}
            {archivoFallido && (
              <div className="sm:col-span-2">
                <AvisoArchivoFallido motivo={archivoFallido} onListo={onCerrar} />
              </div>
            )}
            {error && (
              <p role="alert" className="text-sm text-destructive sm:col-span-2">
                {error}
              </p>
            )}
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onCerrar}>
              Cancelar
            </Button>
            <Button type="submit" disabled={enviando || archivoFallido !== null}>
              {enviando ? (
                <Loader2Icon data-icon="inline-start" className="animate-spin" />
              ) : (
                <CheckIcon data-icon="inline-start" />
              )}
              {boton}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export default DialogoMonto
