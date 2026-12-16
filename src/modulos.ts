import { lazy, type ComponentType } from 'react'
import { useLocation } from 'react-router-dom'
import { useAbility } from '@casl/react'
import {
  Building2Icon,
  CalendarCheck,
  Package,
  ScanFaceIcon,
  Settings2Icon,
  ShieldCheckIcon,
  UserCogIcon,
  UserRoundIcon,
  WalletIcon,
  type LucideIcon,
} from 'lucide-react'
import type { Accion, AppAbility, Recurso } from '@/auth/permisos'

/**
 * Página que se descarga hasta que hace falta (así la app abre más rápido).
 * `precargar` la descarga antes, en segundo plano, para que al abrirla no haya espera.
 */
function perezosa(importar: () => Promise<{ default: ComponentType }>) {
  return Object.assign(lazy(importar), { precargar: importar })
}

const AsistenciasModulo = perezosa(() => import('@/modules/asistencias/AsistenciasModulo'))
const ChecadorPage = perezosa(() => import('@/modules/checador/ChecadorPage'))
const ConfiguracionPage = perezosa(() => import('@/modules/configuracion/ConfiguracionPage'))
const EmpresaPage = perezosa(() => import('@/modules/empresa/EmpresaPage'))
const FinanzasPage = perezosa(() => import('@/modules/finanzas/FinanzasPage'))
const InventarioPage = perezosa(() => import('@/modules/inventario/InventarioPage'))
const PerfilPage = perezosa(() => import('@/modules/perfil/PerfilPage'))
const PermisosPage = perezosa(() => import('@/modules/permisos/PermisosPage'))
const TrabajadoresPage = perezosa(() => import('@/modules/trabajadores/TrabajadoresPage'))

/*
 * Lista de módulos del sistema.
 * Un módulo aparece en el menú, y su ruta existe, solo si el usuario tiene su permiso
 * (los que no tienen `permiso`, como Mi perfil, los ve todo el mundo).
 *
 * Para agregar un módulo nuevo:
 *   1. Crea su carpeta en src/modules/ con su página.
 *   2. Agrégalo a esta lista con el permiso que necesita y su sección del menú.
 */

/** Secciones del menú lateral, en el orden en que se ven. Una sección sin módulos permitidos no se muestra. */
export const SECCIONES = ['Personal', 'Almacén', 'Contabilidad', 'Administración', 'Mi cuenta'] as const
export type Seccion = (typeof SECCIONES)[number]

export type Modulo = {
  /** Texto en el menú. */
  nombre: string
  /** Dirección base, p. ej. '/asistencias'. Las sub-rutas las maneja la página del módulo. */
  ruta: string
  icono: LucideIcon
  /** Grupo del menú lateral en el que aparece. */
  seccion: Seccion
  pagina: ComponentType & { precargar?: () => Promise<unknown> }
  /**
   * Lo que se necesita para verlo. Sin permiso = lo ve cualquier usuario con sesión.
   * Si es una lista, basta con tener UNO de esos permisos.
   */
  permiso?: Permiso | Permiso[]
}

type Permiso = { accion: Accion; recurso: Recurso }

export const MODULOS: Modulo[] = [
  {
    nombre: 'Asistencias',
    ruta: '/asistencias',
    icono: CalendarCheck,
    seccion: 'Personal',
    pagina: AsistenciasModulo,
    permiso: { accion: 'ver', recurso: 'Asistencia' },
  },
  {
    nombre: 'Trabajadores',
    ruta: '/trabajadores',
    icono: UserCogIcon,
    seccion: 'Personal',
    pagina: TrabajadoresPage,
    // Entra quien da de alta/baja o quien solo edita perfiles.
    permiso: [
      { accion: 'gestionar', recurso: 'Empleado' },
      { accion: 'editar', recurso: 'Empleado' },
    ],
  },
  {
    nombre: 'Inventario',
    ruta: '/inventario',
    icono: Package,
    seccion: 'Almacén',
    pagina: InventarioPage,
    permiso: { accion: 'ver', recurso: 'Inventario' },
  },
  {
    nombre: 'Finanzas',
    ruta: '/finanzas',
    icono: WalletIcon,
    seccion: 'Contabilidad',
    pagina: FinanzasPage,
    permiso: { accion: 'ver', recurso: 'Finanzas' },
  },
  {
    nombre: 'Empresa',
    ruta: '/empresa',
    icono: Building2Icon,
    seccion: 'Administración',
    pagina: EmpresaPage,
    permiso: [
      { accion: 'ver', recurso: 'Empresa' },
      { accion: 'editar', recurso: 'Empresa' },
    ],
  },
  {
    nombre: 'Checador',
    ruta: '/checador',
    icono: ScanFaceIcon,
    seccion: 'Administración',
    pagina: ChecadorPage,
    permiso: { accion: 'gestionar', recurso: 'Checador' },
  },
  {
    nombre: 'Permisos',
    ruta: '/permisos',
    icono: ShieldCheckIcon,
    seccion: 'Administración',
    pagina: PermisosPage,
    // Quien solo cambia contraseñas entra a ver las cuentas.
    permiso: [
      { accion: 'gestionar', recurso: 'Permiso' },
      { accion: 'cambiar', recurso: 'Contrasena' },
    ],
  },
  {
    nombre: 'Mi perfil',
    ruta: '/perfil',
    icono: UserRoundIcon,
    seccion: 'Mi cuenta',
    pagina: PerfilPage,
  },
  {
    nombre: 'Configuración',
    ruta: '/configuracion',
    icono: Settings2Icon,
    seccion: 'Mi cuenta',
    pagina: ConfiguracionPage,
  },
]

/** Los módulos que el usuario actual puede abrir (el primero es el de inicio). */
export function useModulosPermitidos(): Modulo[] {
  const ability = useAbility<AppAbility>()
  return MODULOS.filter((modulo) => {
    if (!modulo.permiso) return true
    const permisos = Array.isArray(modulo.permiso) ? modulo.permiso : [modulo.permiso]
    return permisos.some((p) => ability.can(p.accion, p.recurso))
  })
}

/** El módulo en el que está el usuario ahora, según la dirección de la página. */
export function useModuloActual(): Modulo | undefined {
  const { pathname } = useLocation()
  return MODULOS.find((modulo) => pathname.startsWith(modulo.ruta))
}
