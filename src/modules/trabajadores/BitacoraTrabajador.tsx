import { useState } from 'react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { Loader2Icon, ScrollTextIcon } from 'lucide-react'
import { getBitacora, type AccesoBitacora } from './api'
import type { Empleado } from '@/modules/asistencias/types'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'

const ACCIONES: Record<AccesoBitacora['Accion'], { texto: string; clase: string }> = {
  consulta: { texto: 'Consultó los datos', clase: 'bg-muted-foreground/40' },
  alta: { texto: 'Capturó los datos', clase: 'bg-emerald-500' },
  cambio: { texto: 'Cambió los datos', clase: 'bg-amber-500' },
}

const NOMBRES_CAMPOS: Record<string, string> = {
  FechaNacimiento: 'fecha de nacimiento',
  Celular: 'celular',
  Correo: 'correo',
  CURP: 'CURP',
  RFC: 'RFC',
  NSS: 'NSS',
  Domicilio: 'domicilio',
  ContactosEmergencia: 'contactos de emergencia',
  SalarioDiario: 'salario diario',
}

/**
 * Botón "Bitácora" en la información personal (permiso "ver Bitacora"): quién consultó o cambió los datos.
 * Ventana con la bitácora: quién, qué y cuándo. Nunca muestra los valores, solo qué campos cambiaron. */
function BitacoraTrabajador({ empleado }: { empleado: Empleado }) {
  const [abierto, setAbierto] = useState(false)
  const [accesos, setAccesos] = useState<AccesoBitacora[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  function cambiarAbierto(valor: boolean) {
    setAbierto(valor)
    if (!valor) return
    setAccesos(null)
    setError(null)
    getBitacora(empleado.Uuid)
      .then(setAccesos)
      .catch((err: Error) => setError(err.message))
  }

  return (
    <Dialog open={abierto} onOpenChange={cambiarAbierto}>
      <DialogTrigger render={<Button type="button" size="sm" variant="ghost" />}>
        <ScrollTextIcon data-icon="inline-start" />
        Bitácora
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Bitácora de datos personales</DialogTitle>
          <DialogDescription>
            Quién consultó o cambió los datos de {empleado.Nombre}. Solo se guarda qué cambió, nunca los valores.
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : !accesos ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2Icon className="size-4 animate-spin" /> Cargando…
            </p>
          ) : accesos.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nadie ha consultado sus datos todavía.</p>
          ) : (
            <ol className="flex flex-col">
              {accesos.map((a) => (
                <li key={a.id} className="ml-2 flex gap-3 border-l pb-4 pl-4 last:pb-0">
                  <span
                    className={cn(
                      '-ml-[1.3rem] mt-1.5 size-2 shrink-0 rounded-full ring-4 ring-background',
                      ACCIONES[a.Accion].clase,
                    )}
                  />
                  <div className="min-w-0 text-sm">
                    <p>
                      <span className="font-medium">{a.Usuario}</span> · {ACCIONES[a.Accion].texto.toLowerCase()}
                    </p>
                    {a.Campos && (
                      <p className="text-muted-foreground">Campos: {a.Campos.map((c) => NOMBRES_CAMPOS[c] ?? c).join(', ')}</p>
                    )}
                    {a.Nota && <p className="text-muted-foreground">{a.Nota}</p>}
                    <p className="text-xs text-muted-foreground">
                      {format(new Date(a.Fecha), 'd MMM yyyy, HH:mm', { locale: es })}
                      {a.IP && ` · IP ${a.IP}`}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}

export default BitacoraTrabajador
