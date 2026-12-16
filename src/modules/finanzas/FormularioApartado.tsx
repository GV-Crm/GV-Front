import { useState, type FormEvent } from 'react'
import { Loader2Icon, PlusIcon, SaveIcon, XIcon } from 'lucide-react'
import { crearApartado, editarApartado, type Apartado, type Responsable } from './api'
import { aNumero, dinero, hoyClave } from './formato'
import { Campo } from '@/components/Campo'
import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'

const MAX_RESPONSABLES = 4
/** Las firmas del formato impreso. */
const RESPONSABLES_INICIALES: Responsable[] = [
  { Nombre: '', Cargo: 'Responsable de apartados' },
  { Nombre: '', Cargo: 'Representante legal' },
]

/**
 * Crear o cambiar un apartado: la meta y cómo se reparte por semana (aporte fijo o hasta una fecha), de quién es,
 * para qué, y quiénes firman el documento.
 */
function FormularioApartado({
  apartado,
  onCerrar,
  onGuardado,
}: {
  /** Sin él, es uno nuevo. */
  apartado?: Apartado
  onCerrar: () => void
  onGuardado: () => void
}) {
  const esAguinaldo = apartado?.Tipo === 'aguinaldo'
  const [nombre, setNombre] = useState(apartado?.Nombre ?? '')
  const [beneficiario, setBeneficiario] = useState(apartado?.Beneficiario ?? '')
  const [descripcion, setDescripcion] = useState(apartado?.Descripcion ?? '')
  const [meta, setMeta] = useState(apartado?.Meta ? String(apartado.Meta) : '')
  const [aporte, setAporte] = useState(apartado?.AporteSemanal ? String(apartado.AporteSemanal) : '')
  const [inicio, setInicio] = useState(apartado?.FechaInicio ?? (apartado ? apartado.CreadoEn.slice(0, 10) : hoyClave()))
  const [fechaLimite, setFechaLimite] = useState(apartado?.FechaLimite ?? '')
  const [responsables, setResponsables] = useState<Responsable[]>(
    apartado?.Responsables.length ? apartado.Responsables : RESPONSABLES_INICIALES,
  )
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const metaNumero = esAguinaldo ? (apartado?.Meta ?? 0) : aNumero(meta)
  const aporteNumero = aporte.trim() ? aNumero(aporte) : null
  const semanas = aporteNumero && metaNumero > 0 ? Math.ceil(metaNumero / aporteNumero) : null

  function cambiarResponsable(i: number, campo: keyof Responsable, valor: string) {
    setResponsables((lista) => lista.map((r, j) => (j === i ? { ...r, [campo]: valor } : r)))
  }

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (aporteNumero !== null && !(aporteNumero > 0)) return setError('El aporte por semana debe ser mayor a 0')
    setEnviando(true)
    setError(null)
    const datos = {
      nombre: nombre.trim(),
      beneficiario: beneficiario.trim() || null,
      descripcion: descripcion.trim() || null,
      aporteSemanal: aporteNumero,
      fechaInicio: inicio || null,
      fechaLimite: fechaLimite || null,
      responsables: responsables.filter((r) => r.Nombre.trim() || r.Cargo.trim()),
      ...(esAguinaldo ? {} : { meta: aNumero(meta) }),
    }
    try {
      if (apartado) await editarApartado(apartado.id, datos)
      else await crearApartado({ ...datos, fechaLimite: datos.fechaLimite ?? undefined })
      onGuardado()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar')
      setEnviando(false)
    }
  }

  return (
    <Dialog open onOpenChange={(v) => !v && onCerrar()}>
      <DialogContent className="sm:max-w-xl">
        <form onSubmit={guardar} className="flex min-h-0 flex-1 flex-col">
          <DialogHeader>
            <DialogTitle>{apartado ? 'Editar apartado' : 'Nuevo apartado'}</DialogTitle>
          </DialogHeader>
          <DialogBody className="grid gap-3 sm:grid-cols-2">
            <Campo etiqueta="Nombre" className="sm:col-span-2">
              <Input
                required
                autoFocus={!apartado}
                maxLength={80}
                placeholder="Ej. Finiquito David, fondo para impuestos"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
              />
            </Campo>
            <Campo etiqueta="De quién es (opcional)">
              <Input
                maxLength={120}
                placeholder="Ej. Luis David Gallegos Gómez"
                value={beneficiario}
                onChange={(e) => setBeneficiario(e.target.value)}
              />
            </Campo>
            <Campo etiqueta="Para qué es (opcional)">
              <Input
                maxLength={160}
                placeholder="Ej. Control interno de fondos para finiquito"
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
              />
            </Campo>

            <fieldset className="grid gap-3 rounded-lg border p-3 sm:col-span-2 sm:grid-cols-2">
              <legend className="px-1 text-xs font-medium text-muted-foreground">Meta y reparto por semana</legend>
              <Campo etiqueta="Meta">
                {esAguinaldo ? (
                  <p className="flex h-8 items-center text-sm tabular-nums text-muted-foreground">
                    {dinero(metaNumero)} (se calcula sola)
                  </p>
                ) : (
                  <Input
                    required
                    inputMode="decimal"
                    placeholder="$0.00"
                    value={meta}
                    onChange={(e) => setMeta(e.target.value)}
                  />
                )}
              </Campo>
              <Campo etiqueta="Aparta por semana (opcional)">
                <Input inputMode="decimal" placeholder="Ej. $4,500" value={aporte} onChange={(e) => setAporte(e.target.value)} />
              </Campo>
              <Campo etiqueta="Empieza la semana del">
                <Input type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} />
              </Campo>
              <Campo etiqueta="Fecha límite (opcional)">
                <Input type="date" value={fechaLimite} onChange={(e) => setFechaLimite(e.target.value)} />
              </Campo>
              <p className="text-xs text-muted-foreground sm:col-span-2">
                {semanas
                  ? `Con ${dinero(aporteNumero!)} por semana se junta en ${semanas} ${semanas === 1 ? 'semana' : 'semanas'}; la última lleva lo que falte.`
                  : fechaLimite
                    ? 'Sin cantidad por semana, la meta se reparte entre las semanas que hay hasta la fecha límite.'
                    : 'Pon cuánto se aparta por semana o una fecha límite para repartir la meta entre semanas.'}
              </p>
            </fieldset>

            <fieldset className="flex flex-col gap-2 rounded-lg border p-3 sm:col-span-2">
              <legend className="px-1 text-xs font-medium text-muted-foreground">Quiénes firman el documento</legend>
              {responsables.map((r, i) => (
                <div key={i} className="flex items-center gap-2">
                  <Input
                    aria-label={`Nombre del responsable ${i + 1}`}
                    maxLength={120}
                    placeholder="Nombre completo"
                    value={r.Nombre}
                    onChange={(e) => cambiarResponsable(i, 'Nombre', e.target.value)}
                    className="flex-[3]"
                  />
                  <Input
                    aria-label={`Cargo del responsable ${i + 1}`}
                    maxLength={80}
                    placeholder="Cargo"
                    value={r.Cargo}
                    onChange={(e) => cambiarResponsable(i, 'Cargo', e.target.value)}
                    className="flex-[2]"
                  />
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    className="shrink-0 text-muted-foreground"
                    aria-label="Quitar responsable"
                    onClick={() => setResponsables((lista) => lista.filter((_, j) => j !== i))}
                  >
                    <XIcon />
                  </Button>
                </div>
              ))}
              {responsables.length < MAX_RESPONSABLES && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="self-start"
                  onClick={() => setResponsables((lista) => [...lista, { Nombre: '', Cargo: '' }])}
                >
                  <PlusIcon data-icon="inline-start" />
                  Agregar firma
                </Button>
              )}
            </fieldset>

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
            <Button type="submit" disabled={enviando}>
              {enviando ? (
                <Loader2Icon data-icon="inline-start" className="animate-spin" />
              ) : apartado ? (
                <SaveIcon data-icon="inline-start" />
              ) : (
                <PlusIcon data-icon="inline-start" />
              )}
              {apartado ? 'Guardar' : 'Crear'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export default FormularioApartado
