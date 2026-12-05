import { Link, useLocation } from 'react-router-dom'
import { cn } from 'cn'
import { SECCIONES, useModulosPermitidos } from '@/modulos'
import MarcaGV from '@/components/MarcaGV'
import UsuarioMenu from '@/components/UsuarioMenu'
import {
  Sidebar as SidebarRoot,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from '@/components/ui/sidebar'

function Sidebar() {
  const { pathname } = useLocation()
  const { setOpenMobile } = useSidebar()
  const modulos = useModulosPermitidos()

  return (
    <SidebarRoot collapsible="offcanvas">
      {/* Arriba: quién eres (como el selector de espacio de trabajo de Linear). */}
      <SidebarHeader className="px-2 pt-2 pb-1">
        <UsuarioMenu />
      </SidebarHeader>

      <SidebarContent className="gap-0 px-1">
        {/* Un grupo por sección; las que no tienen módulos permitidos no se muestran. */}
        {SECCIONES.map((seccion) => {
          const deLaSeccion = modulos.filter((m) => m.seccion === seccion)
          if (deLaSeccion.length === 0) return null
          return (
            <SidebarGroup key={seccion} className="py-1.5">
              <SidebarGroupLabel className="h-7 px-2 text-xs font-medium text-muted-foreground">{seccion}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu className="gap-px">
                  {deLaSeccion.map((modulo) => {
                    const activo = pathname.startsWith(modulo.ruta)
                    return (
                      <SidebarMenuItem key={modulo.ruta}>
                        <SidebarMenuButton
                          isActive={activo}
                          tooltip={modulo.nombre}
                          className={cn(
                            'h-8 gap-2.5 rounded-md px-2 text-[0.8125rem] font-medium text-sidebar-foreground',
                            'hover:bg-sidebar-primary/[0.07] hover:text-sidebar-primary',
                            // El módulo abierto va relleno con el color de marca, igual que la opción elegida de los selectores.
                            'data-active:bg-sidebar-primary data-active:text-sidebar-primary-foreground data-active:shadow-sm data-active:shadow-sidebar-primary/25',
                            'data-active:hover:bg-sidebar-primary data-active:hover:text-sidebar-primary-foreground',
                          )}
                          // En móvil el menú es un panel encima del contenido: se cierra al navegar.
                          render={<Link to={modulo.ruta} onClick={() => setOpenMobile(false)} />}
                        >
                          {/* Íconos grises; el del módulo abierto va en blanco sobre el color de marca. */}
                          <modulo.icono className={cn('size-4', activo ? 'text-sidebar-primary-foreground' : 'text-muted-foreground group-hover/menu-button:text-sidebar-primary')} />
                          <span className="min-w-0 truncate">{modulo.nombre}</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    )
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )
        })}
      </SidebarContent>

      {/* Abajo: el nombre del sistema. */}
      <SidebarFooter className="px-3 py-3">
        <MarcaGV onClick={() => setOpenMobile(false)} />
      </SidebarFooter>

      <SidebarRail />
    </SidebarRoot>
  )
}

export default Sidebar
