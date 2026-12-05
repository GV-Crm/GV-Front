import { CheckIcon, MonitorIcon, MoonIcon, Settings2Icon, SunIcon, type LucideIcon } from 'lucide-react'
import { cn } from 'cn'
import EncabezadoPagina from '@/components/EncabezadoPagina'
import { cambiarPreferencias, TAMANOS, usePreferencias, type Tamano, type Tema } from '@/lib/preferencias'

/*
 * Colores fijos de las miniaturas: cada una muestra su tema tal cual, sin importar el tema que está activo.
 * Son los mismos tonos de index.css (:root y .dark).
 */
const MUESTRA = {
  claro: { fondo: '#FFFFFF', menu: '#F7F7F8', linea: '#E6E6EA', texto: '#1D1E24', suave: '#C9CBD3', marca: '#4B55C8' },
  oscuro: { fondo: '#1B1C21', menu: '#16171B', linea: '#2B2C33', texto: '#EDEEF2', suave: '#4A4C57', marca: '#8A93F0' },
}

/** Miniatura de la plataforma: menú a la izquierda y unas filas de contenido. */
function Miniatura({ colores }: { colores: (typeof MUESTRA)['claro'] }) {
  return (
    <div className="flex h-full w-full" style={{ background: colores.fondo }}>
      <div className="flex w-[30%] flex-col gap-1.5 p-2" style={{ background: colores.menu, borderRight: `1px solid ${colores.linea}` }}>
        <span className="h-1.5 w-3/4 rounded-full" style={{ background: colores.texto, opacity: 0.8 }} />
        <span className="h-1.5 w-full rounded-full" style={{ background: colores.marca, opacity: 0.35 }} />
        <span className="h-1.5 w-2/3 rounded-full" style={{ background: colores.suave }} />
        <span className="h-1.5 w-3/4 rounded-full" style={{ background: colores.suave }} />
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-2">
        <span className="h-2 w-1/2 rounded-full" style={{ background: colores.texto }} />
        <div className="mt-1 flex flex-col gap-1 rounded-sm p-1.5" style={{ border: `1px solid ${colores.linea}` }}>
          <span className="h-1.5 w-full rounded-full" style={{ background: colores.suave }} />
          <span className="h-1.5 w-4/5 rounded-full" style={{ background: colores.suave }} />
        </div>
        <span className="mt-auto h-3 w-2/5 self-end rounded-sm" style={{ background: colores.marca }} />
      </div>
    </div>
  )
}

const TEMAS: { id: Tema; nombre: string; icono: LucideIcon }[] = [
  { id: 'claro', nombre: 'Claro', icono: SunIcon },
  { id: 'oscuro', nombre: 'Oscuro', icono: MoonIcon },
  { id: 'sistema', nombre: 'Igual que el equipo', icono: MonitorIcon },
]

function OpcionTema({ id, nombre, icono: Icono, elegido }: (typeof TEMAS)[number] & { elegido: boolean }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={elegido}
      onClick={() => cambiarPreferencias({ tema: id })}
      className={cn(
        'group flex flex-col gap-2 rounded-lg text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
      )}
    >
      <div
        className={cn(
          'relative aspect-[16/10] w-full overflow-hidden rounded-lg ring-1 transition-shadow',
          elegido ? 'ring-2 ring-primary' : 'ring-border group-hover:ring-foreground/25',
        )}
      >
        {id === 'sistema' ? (
          // Mitad claro, mitad oscuro: sigue lo que tenga configurado el equipo.
          <>
            <Miniatura colores={MUESTRA.claro} />
            <div className="absolute inset-0" style={{ clipPath: 'polygon(100% 0, 100% 100%, 0 100%)' }}>
              <Miniatura colores={MUESTRA.oscuro} />
            </div>
          </>
        ) : (
          <Miniatura colores={MUESTRA[id]} />
        )}
        {elegido && (
          <span className="absolute top-1.5 right-1.5 flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <CheckIcon className="size-3" strokeWidth={3} />
          </span>
        )}
      </div>
      <span className={cn('flex items-center gap-1.5 text-[0.8125rem] font-medium', !elegido && 'text-muted-foreground')}>
        <Icono className="size-3.5" />
        {nombre}
      </span>
    </button>
  )
}

/** Una fila de ajustes: qué es a la izquierda, el control a la derecha (en el celular, uno debajo del otro). */
function Ajuste({ titulo, descripcion, children }: { titulo: string; descripcion: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-x-10 gap-y-3 px-5 py-5 md:grid-cols-[14rem_minmax(0,1fr)]">
      <div>
        <h3 className="text-[0.8125rem] font-semibold">{titulo}</h3>
        <p className="mt-0.5 text-xs text-muted-foreground">{descripcion}</p>
      </div>
      {children}
    </div>
  )
}

const ORDEN_TAMANOS = Object.keys(TAMANOS) as Tamano[]

/** Módulo Configuración: apariencia de la plataforma en este equipo. No requiere permisos. */
function ConfiguracionPage() {
  const { tema, tamano } = usePreferencias()

  return (
    <div className="flex flex-col gap-6">
      <EncabezadoPagina icono={Settings2Icon} titulo="Configuración" />

      <section aria-labelledby="titulo-apariencia" className="space-y-3">
        <div>
          <h2 id="titulo-apariencia" className="text-sm font-semibold">
            Apariencia
          </h2>
          <p className="text-xs text-muted-foreground">Se guarda en este equipo; en otro puedes elegir distinto.</p>
        </div>

        <div className="divide-y rounded-lg border bg-card">
          <Ajuste titulo="Tema" descripcion="El oscuro cansa menos la vista con poca luz.">
            <div role="radiogroup" aria-label="Tema" className="grid max-w-xl grid-cols-3 gap-3">
              {TEMAS.map((t) => (
                <OpcionTema key={t.id} {...t} elegido={tema === t.id} />
              ))}
            </div>
          </Ajuste>

          <Ajuste titulo="Tamaño del texto" descripcion="Agranda o achica las letras y los botones de toda la plataforma.">
            <div className="flex max-w-xl flex-col gap-3">
              <div role="radiogroup" aria-label="Tamaño del texto" className="grid grid-cols-4 gap-0.5 rounded-lg bg-muted p-0.5">
                {ORDEN_TAMANOS.map((id) => {
                  const elegido = tamano === id
                  return (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={elegido}
                      onClick={() => cambiarPreferencias({ tamano: id })}
                      className={cn(
                        'flex h-14 flex-col items-center justify-center gap-0.5 rounded-md transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                        elegido ? 'bg-card text-foreground shadow-xs ring-1 ring-border' : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {/* La "Aa" tiene tamaño fijo en px para que se note la diferencia entre opciones. */}
                      <span className="leading-none font-semibold" style={{ fontSize: `${14 * TAMANOS[id].escala}px` }}>
                        Aa
                      </span>
                      <span className="text-[0.6875rem] font-medium">{TAMANOS[id].etiqueta}</span>
                    </button>
                  )
                })}
              </div>

              {/* Vista previa con el tamaño elegido. */}
              <div className="rounded-lg border px-4 py-3">
                <p className="text-[0.8125rem] font-medium">Carlos Mendez llegó a las 8:04</p>
                <p className="text-xs text-muted-foreground">Así se verán los textos en las listas y los detalles.</p>
              </div>
            </div>
          </Ajuste>
        </div>
      </section>
    </div>
  )
}

export default ConfiguracionPage
