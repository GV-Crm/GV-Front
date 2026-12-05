import { useCallback, useState } from 'react'
import { Navigate, Routes, Route } from 'react-router-dom'
import { LockKeyholeIcon } from 'lucide-react'
import { cn } from 'cn'
import Bienvenida from './components/Bienvenida'
import Sidebar from './components/Sidebar'
import UsuarioMenu from './components/UsuarioMenu'
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar'
import { useAuth } from './auth/auth-context'
import { ENTRADA } from './lib/animaciones'
import { BarraSuperiorContext } from '@/lib/barra-superior'
import { RecargarPantallaContext } from './lib/recargar'
import LoginPage from './modules/auth/LoginPage'
import SinAcceso from './modules/auth/SinAcceso'
import { useModuloActual, useModulosPermitidos } from './modulos'

function SinModulos() {
  return (
    <div className={cn('flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-16 text-center', ENTRADA)}>
      <span className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <LockKeyholeIcon className="size-6" />
      </span>
      <p className="font-medium">Tu rol todavía no tiene módulos asignados</p>
      <p className="text-sm text-muted-foreground">Pide a un administrador que te dé permisos.</p>
    </div>
  )
}

/**
 * Barra de arriba (44 px): botón del menú, el título y las acciones de la pantalla abierta (los pone cada
 * pantalla con EncabezadoPagina) y, en el celular, tu cuenta.
 */
function BarraSuperior({ onLugar }: { onLugar: (el: HTMLElement | null) => void }) {
  const modulo = useModuloActual()
  return (
    <header className="sticky top-0 z-20 flex h-11 shrink-0 items-center gap-2 border-b bg-background/90 px-2 backdrop-blur sm:px-3">
      <SidebarTrigger className="text-muted-foreground" />
      <div ref={onLugar} className="peer flex min-w-0 flex-1 items-center empty:hidden" />
      {/* Si la pantalla no puso título, se muestra el nombre del módulo. */}
      {modulo && (
        <span className="hidden min-w-0 flex-1 items-center gap-2 text-sm font-semibold peer-empty:flex">
          <modulo.icono className="size-4 shrink-0 text-muted-foreground" />
          <span className="truncate">{modulo.nombre}</span>
        </span>
      )}
      {/* En pantallas grandes la cuenta ya se ve en el menú lateral. */}
      <div className="md:hidden">
        <UsuarioMenu compacto />
      </div>
    </header>
  )
}

function AppLayout() {
  // Solo se crean las rutas de los módulos que el usuario puede abrir (ver src/modulos.ts).
  const modulos = useModulosPermitidos()
  const inicio = modulos[0]
  // Al cambiar, la pantalla abierta se vuelve a montar y repite sus peticiones (botón «Recargar»).
  const [vuelta, setVuelta] = useState(0)
  const recargarPantalla = useCallback(() => setVuelta((v) => v + 1), [])
  // Elemento de la barra de arriba donde cada pantalla pone su título y sus botones.
  const [lugarBarra, setLugarBarra] = useState<HTMLElement | null>(null)

  return (
    <SidebarProvider>
      <Sidebar />

      {/* min-w-0: sin esto el contenido ancho (carrusel, tablas) estira el main más allá de la ventana. */}
      <SidebarInset className="min-w-0">
        <BarraSuperior onLugar={setLugarBarra} />

        {/* Contenido con un ancho máximo cómodo de leer y márgenes generosos: predomina el blanco. */}
        <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-5 sm:px-6 sm:py-6">
          <BarraSuperiorContext.Provider value={lugarBarra}>
          <RecargarPantallaContext.Provider value={recargarPantalla}>
          <Routes key={vuelta}>
            {/* En "/" se abre el primer módulo permitido. */}
            <Route path="/" element={inicio ? <Navigate to={inicio.ruta} replace /> : <SinModulos />} />
            {modulos.map((modulo) => (
              <Route key={modulo.ruta} path={`${modulo.ruta}/*`} element={<modulo.pagina />} />
            ))}
            {/* Cualquier otra dirección (o un módulo sin permiso) regresa al inicio. */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </RecargarPantallaContext.Provider>
          </BarraSuperiorContext.Provider>
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}

function App() {
  const { session, perfil, errorPerfil, sinAcceso, cargando, mostrarBienvenida, cerrarBienvenida, recargarPerfil } = useAuth()

  // Al abrir la app (o al recargar) no se dibuja nada hasta saber si hay sesión.
  // Pero si recién se inició sesión, el login se queda en pantalla mientras llega el perfil,
  // para que la bienvenida aparezca encima de él y no se vea un salto.
  if (cargando && !mostrarBienvenida) return null

  return (
    <>
      {/* Presentación al iniciar sesión. Solo si la cuenta tiene acceso (o mientras se comprueba). */}
      {mostrarBienvenida && (cargando || perfil) && <Bienvenida perfil={perfil} onTerminar={cerrarBienvenida} />}

      <Routes>
        <Route path="/login" element={session && !cargando ? <Navigate to="/" replace /> : <LoginPage />} />
        <Route
          path="*"
          element={
            !session ? (
              <Navigate to="/login" replace />
            ) : cargando ? null : perfil ? (
              <AppLayout />
            ) : (
              <SinAcceso correo={session.user.email} mensaje={errorPerfil} porConexion={!sinAcceso} onRecargar={recargarPerfil} />
            )
          }
        />
      </Routes>
    </>
  )
}

export default App
