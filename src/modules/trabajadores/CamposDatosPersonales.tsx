import { PlusIcon, Trash2Icon } from 'lucide-react'
import type { ContactoEmergencia } from './api'
import { CONTACTO_VACIO, MAX_CONTACTOS, type FormDatosPersonales } from './datosPersonales'
import { Campo, SeccionFormulario } from '@/components/Campo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

type Props = {
  valor: FormDatosPersonales
  onCambio: (valor: FormDatosPersonales) => void
  disabled?: boolean
  /** En una ventana ancha: título de cada sección a la izquierda y sus campos en dos columnas. */
  enColumnas?: boolean
}

/**
 * Campos de datos personales de un trabajador. Se usa en el alta (FormularioTrabajador)
 * y en el panel de información personal (DatosPersonalesTrabajador). Todo es opcional.
 */
function CamposDatosPersonales({ valor, onCambio, disabled, enColumnas = false }: Props) {
  const cambiar = <K extends keyof FormDatosPersonales>(campo: K, nuevo: FormDatosPersonales[K]) =>
    onCambio({ ...valor, [campo]: nuevo })

  const contactos = valor.ContactosEmergencia
  const cambiarContacto = (i: number, campo: keyof ContactoEmergencia, nuevo: string) =>
    cambiar('ContactosEmergencia', contactos.map((c, j) => (j === i ? { ...c, [campo]: nuevo } : c)))

  const apilada = !enColumnas

  return (
    <fieldset disabled={disabled} className="flex min-w-0 flex-col">
      <SeccionFormulario titulo="Identificación" descripcion="Documentos oficiales." apilada={apilada}>
        <Campo etiqueta="Fecha de nacimiento">
          <Input type="date" value={valor.FechaNacimiento} onChange={(e) => cambiar('FechaNacimiento', e.target.value)} />
        </Campo>
        <Campo etiqueta="CURP" ayuda="18 caracteres">
          <Input
            maxLength={18}
            autoComplete="off"
            spellCheck={false}
            className="font-mono uppercase"
            value={valor.CURP}
            onChange={(e) => cambiar('CURP', e.target.value.toUpperCase())}
          />
        </Campo>
        <Campo etiqueta="RFC" ayuda="13 caracteres, con homoclave">
          <Input
            maxLength={13}
            autoComplete="off"
            spellCheck={false}
            className="font-mono uppercase"
            value={valor.RFC}
            onChange={(e) => cambiar('RFC', e.target.value.toUpperCase())}
          />
        </Campo>
        <Campo etiqueta="NSS" ayuda="11 dígitos">
          <Input
            inputMode="numeric"
            maxLength={13}
            autoComplete="off"
            className="font-mono"
            value={valor.NSS}
            onChange={(e) => cambiar('NSS', e.target.value)}
          />
        </Campo>
      </SeccionFormulario>

      <SeccionFormulario titulo="Contacto" descripcion="Cómo localizarlo." apilada={apilada}>
        <Campo etiqueta="Celular" ayuda="10 dígitos">
          <Input type="tel" inputMode="tel" autoComplete="off" value={valor.Celular} onChange={(e) => cambiar('Celular', e.target.value)} />
        </Campo>
        <Campo etiqueta="Correo personal">
          <Input type="email" autoComplete="off" maxLength={120} value={valor.Correo} onChange={(e) => cambiar('Correo', e.target.value)} />
        </Campo>
        <Campo etiqueta="Domicilio" className="sm:col-span-2">
          <textarea
            rows={2}
            maxLength={300}
            placeholder="Calle y número, colonia, CP, municipio y estado"
            value={valor.Domicilio}
            onChange={(e) => cambiar('Domicilio', e.target.value)}
            className="w-full min-w-0 resize-y rounded-md border border-input bg-transparent px-2.5 py-1.5 text-base font-normal outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 md:text-[0.8125rem] dark:bg-input/30"
          />
        </Campo>
      </SeccionFormulario>

      <SeccionFormulario titulo="Nómina" descripcion="Base para calcular la prima vacacional." apilada={apilada}>
        <Campo etiqueta="Salario diario">
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-muted-foreground">$</span>
            <Input
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              placeholder="0.00"
              className="pl-6 tabular-nums"
              value={valor.SalarioDiario}
              onChange={(e) => cambiar('SalarioDiario', e.target.value)}
            />
          </div>
        </Campo>
      </SeccionFormulario>

      <SeccionFormulario titulo="Emergencias" descripcion={`A quién llamar. Hasta ${MAX_CONTACTOS}.`} apilada={apilada}>
        <div className="flex flex-col gap-2 sm:col-span-2">
          {contactos.length === 0 && <p className="text-[0.8125rem] text-muted-foreground">Sin contactos de emergencia.</p>}

          {/* Una fila por contacto: nombre, parentesco y teléfono, sin recuadros. */}
          {contactos.map((contacto, i) => (
            <div key={i} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:grid-cols-[minmax(0,1fr)_8rem_9rem_auto]">
              <Input
                aria-label={`Nombre del contacto ${i + 1}`}
                placeholder="Nombre"
                maxLength={120}
                value={contacto.Nombre}
                onChange={(e) => cambiarContacto(i, 'Nombre', e.target.value)}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="text-muted-foreground hover:text-destructive sm:order-last"
                aria-label={`Quitar contacto ${i + 1}`}
                title="Quitar"
                onClick={() => cambiar('ContactosEmergencia', contactos.filter((_, j) => j !== i))}
              >
                <Trash2Icon />
              </Button>
              <Input
                aria-label={`Parentesco del contacto ${i + 1}`}
                placeholder="Parentesco"
                maxLength={40}
                value={contacto.Parentesco}
                onChange={(e) => cambiarContacto(i, 'Parentesco', e.target.value)}
              />
              <Input
                aria-label={`Teléfono del contacto ${i + 1}`}
                placeholder="Teléfono"
                type="tel"
                inputMode="tel"
                className="tabular-nums"
                value={contacto.Telefono}
                onChange={(e) => cambiarContacto(i, 'Telefono', e.target.value)}
              />
            </div>
          ))}

          {contactos.length < MAX_CONTACTOS && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="self-start text-muted-foreground"
              onClick={() => cambiar('ContactosEmergencia', [...contactos, { ...CONTACTO_VACIO }])}
            >
              <PlusIcon data-icon="inline-start" />
              Agregar contacto
            </Button>
          )}
        </div>
      </SeccionFormulario>
    </fieldset>
  )
}

export default CamposDatosPersonales
