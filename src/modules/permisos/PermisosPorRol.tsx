import { useState } from 'react'
import { CheckCheckIcon, CheckIcon, Loader2Icon, LockIcon, ShieldCheckIcon, XIcon } from 'lucide-react'
import { cn } from 'cn'
import { getPermisos, guardarPermisosDeRol, type Permiso, type PermisoDelCatalogo, type RolConPermisos } from './api'
import { PERMISOS } from '@/auth/permisos'
import { ENTRADA } from '@/lib/animaciones'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import ErrorDeCarga from '@/components/ErrorDeCarga'
import { useDatos } from '@/lib/consultas'

/** "ver:Asistencia" — para comparar permisos fácilmente. */
const clave = (p: Permiso) => `${p.accion}:${p.recurso}`

/** El ícono y el título corto que se usan en el menú de usuario para ese permiso. */
const infoDe = (p: Permiso) => PERMISOS.find((x) => clave(x) === clave(p))

/** Barra delgada que muestra qué tanto del total está activo. */
function BarraProgreso({ valor, total }: { valor: number; total: number }) {
  return (
    <span className="block h-1.5 w-full overflow-hidden rounded-full bg-muted">
      <span
        className="block h-full rounded-full bg-primary transition-[width] duration-500 ease-out"
        style={{ width: `${total ? (valor / total) * 100 : 0}%` }}
      />
    </span>
  )
}

/** Renglón de un permiso: ícono, qué permite, para qué sirve e interruptor. Todo el renglón se puede tocar. */
function TarjetaPermiso({
  permiso,
  marcado,
  bloqueado,
  onAlternar,
}: {
  permiso: PermisoDelCatalogo
  marcado: boolean
  bloqueado: boolean
  onAlternar: () => void
}) {
  const info = infoDe(permiso)
  const Icono = info?.icono ?? ShieldCheckIcon

  return (
    <label
      className={cn(
        'flex items-center gap-3 px-4 py-3 transition-colors duration-150',
        bloqueado ? 'opacity-70' : 'cursor-pointer hover:bg-muted/40',
      )}
    >
      <Icono className={cn('size-4 shrink-0', marcado ? 'text-foreground' : 'text-muted-foreground')} />

      <span className="min-w-0 flex-1">
        <span className="block text-[0.8125rem] font-medium">{info?.texto ?? permiso.descripcion}</span>
        <span className="block text-xs text-muted-foreground">{permiso.descripcion}</span>
      </span>

      {/* La casilla real está oculta; lo que se ve es un interruptor de encendido/apagado. */}
      <input type="checkbox" className="peer sr-only" checked={marcado} disabled={bloqueado} onChange={onAlternar} />
      <span
        aria-hidden
        className={cn(
          'relative h-5 w-9 shrink-0 rounded-full transition-colors duration-200 peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50',
          marcado ? 'bg-primary' : 'bg-input',
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow-sm transition-transform duration-200',
            marcado && 'translate-x-4',
          )}
        />
      </span>
    </label>
  )
}

/** Pantalla "Roles y permisos": a la izquierda se elige el rol, a la derecha se marcan sus permisos. */
function PermisosPorRol() {
  const consulta = useDatos(['permisos'], getPermisos)
  const catalogo = consulta.datos?.catalogo ?? []
  const roles = consulta.datos?.roles ?? []
  const { setDatos } = consulta
  const setRoles = (cambio: (lista: RolConPermisos[]) => RolConPermisos[]) =>
    setDatos((d) => d && { ...d, roles: cambio(d.roles) })
  const error = consulta.error && !consulta.datos ? consulta.error.message : null
  const [rolElegidoAMano, setRolElegido] = useState<string | null>(null)
  // Si no se ha elegido, se abre el primer rol que sí se puede editar.
  const rolElegido =
    rolElegidoAMano && roles.some((r) => r.rol === rolElegidoAMano)
      ? rolElegidoAMano
      : ((roles.find((r) => !r.bloqueado) ?? roles[0])?.rol ?? null)
  // Cambios sin guardar del rol elegido (lista de claves "accion:recurso").
  const [borrador, setBorrador] = useState<{ rol: string; claves: string[] } | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)

  if (error) return <ErrorDeCarga mensaje={error} que="los permisos" />
  if (!rolElegido) return <Skeleton className="h-80 rounded-lg" />

  const rol = roles.find((r) => r.rol === rolElegido)!
  const guardadas = rol.permisos.map(clave)
  const marcadas = borrador?.rol === rol.rol ? borrador.claves : guardadas
  const hayCambios = marcadas.length !== guardadas.length || marcadas.some((c) => !guardadas.includes(c))

  function elegirRol(nombre: string) {
    setRolElegido(nombre)
    setBorrador(null)
    setAviso(null)
  }

  function alternar(permiso: Permiso) {
    const c = clave(permiso)
    const nuevas = marcadas.includes(c) ? marcadas.filter((x) => x !== c) : [...marcadas, c]
    setBorrador({ rol: rol.rol, claves: nuevas })
    setAviso(null)
  }

  /** "Activar todos" o "Quitar todos" de una vez (igual hay que guardar). */
  function marcarTodos(activar: boolean) {
    setBorrador({ rol: rol.rol, claves: activar ? catalogo.map(clave) : [] })
    setAviso(null)
  }

  async function guardar() {
    const permisos = catalogo.filter((p) => marcadas.includes(clave(p))).map(({ accion, recurso }) => ({ accion, recurso }))
    setGuardando(true)
    setAviso(null)
    try {
      await guardarPermisosDeRol(rol.rol, permisos)
      setRoles((lista) => lista.map((r) => (r.rol === rol.rol ? { ...r, permisos } : r)))
      setBorrador(null)
      setAviso('Cambios guardados. Las personas con este rol los verán al volver a abrir la app.')
    } catch (err) {
      setAviso(err instanceof Error ? err.message : 'No se pudieron guardar los cambios')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
      {/* Lista de roles: en móvil es una fila que se desliza de lado. */}
      <nav aria-label="Roles" className="flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:gap-px lg:overflow-visible lg:pb-0">
        <p className="hidden px-2 pb-1 text-xs font-medium text-muted-foreground lg:block">Roles</p>
        {roles.map((r) => {
          const elegido = r.rol === rol.rol
          return (
            <button
              key={r.rol}
              type="button"
              aria-pressed={elegido}
              onClick={() => elegirRol(r.rol)}
              className={cn(
                'flex h-8 shrink-0 items-center gap-2 rounded-md px-2 text-left text-[0.8125rem] transition-colors lg:w-full',
                elegido
                  ? 'bg-muted font-medium text-foreground'
                  : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
              )}
            >
              <span className="min-w-0 flex-1 truncate">{r.rol}</span>
              {r.bloqueado ? (
                <LockIcon className="size-3.5 shrink-0 text-muted-foreground" />
              ) : (
                <span className="text-xs text-muted-foreground tabular-nums">
                  {r.permisos.length}/{catalogo.length}
                </span>
              )}
            </button>
          )
        })}
      </nav>

      {/* La clave repite la animación de entrada al elegir otro rol. */}
      <section key={rol.rol} className={cn('overflow-hidden rounded-lg border bg-card', ENTRADA)}>
        <header className="flex flex-wrap items-center justify-between gap-4 border-b px-4 py-3">
          <div className="min-w-0 flex-1 space-y-1.5">
            <h2 className="text-base font-semibold">{rol.rol}</h2>
            <div className="flex max-w-xs items-center gap-3">
              <BarraProgreso valor={marcadas.length} total={catalogo.length} />
              <span className="shrink-0 text-sm text-muted-foreground">
                {marcadas.length} de {catalogo.length} permisos
              </span>
            </div>
          </div>
          {!rol.bloqueado && (
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={marcadas.length === catalogo.length}
                onClick={() => marcarTodos(true)}
              >
                <CheckCheckIcon data-icon="inline-start" />
                Activar todos
              </Button>
              <Button variant="ghost" size="sm" disabled={marcadas.length === 0} onClick={() => marcarTodos(false)}>
                <XIcon data-icon="inline-start" />
                Quitar todos
              </Button>
            </div>
          )}
        </header>

        {rol.bloqueado && (
          <p className="flex items-center gap-2 border-b bg-muted/40 px-4 py-2.5 text-[0.8125rem] text-muted-foreground">
            <LockIcon className="size-4 shrink-0" />
            {rol.bloqueado}
          </p>
        )}

        {/* Agrupados por módulo, en el orden del catálogo. */}
        {[...new Set(catalogo.map((p) => p.modulo))].map((modulo) => (
          <div key={modulo}>
            <h3 className="border-b bg-muted/40 px-4 py-1.5 text-xs font-medium text-muted-foreground">{modulo}</h3>
            <div className="divide-y border-b last:border-b-0">
              {catalogo
                .filter((p) => p.modulo === modulo)
                .map((permiso) => (
                  <TarjetaPermiso
                    key={clave(permiso)}
                    permiso={permiso}
                    marcado={marcadas.includes(clave(permiso))}
                    bloqueado={Boolean(rol.bloqueado)}
                    onAlternar={() => alternar(permiso)}
                  />
                ))}
            </div>
          </div>
        ))}

        {!rol.bloqueado && (
          // Pegado abajo de la pantalla para que "Guardar" siempre esté a la mano en el celular.
          <footer className="sticky bottom-0 flex flex-col gap-2 border-t bg-card/95 px-4 py-3 backdrop-blur sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">{aviso ?? (hayCambios ? 'Tienes cambios sin guardar.' : '')}</p>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" disabled={!hayCambios || guardando} onClick={() => setBorrador(null)}>
                Descartar
              </Button>
              <Button size="sm" disabled={!hayCambios || guardando} onClick={guardar}>
                {guardando ? (
                  <Loader2Icon data-icon="inline-start" className="animate-spin" />
                ) : (
                  <CheckIcon data-icon="inline-start" />
                )}
                Guardar cambios
              </Button>
            </div>
          </footer>
        )}
      </section>
    </div>
  )
}

export default PermisosPorRol
