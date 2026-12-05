import { useState } from 'react'
import { ShieldCheckIcon, UsersIcon } from 'lucide-react'
import CuentasLista from './CuentasLista'
import PermisosPorRol from './PermisosPorRol'
import Ayuda from '@/components/Ayuda'
import EncabezadoPagina from '@/components/EncabezadoPagina'
import Segmentos from '@/components/Segmentos'
import { usePuede } from '@/auth/permisos'

const VISTAS = [
  { id: 'roles', nombre: 'Roles y permisos', icono: ShieldCheckIcon },
  { id: 'cuentas', nombre: 'Cuentas', icono: UsersIcon },
] as const

type Vista = (typeof VISTAS)[number]['id']

/**
 * Módulo Permisos: con "gestionar Permiso" se ven roles y cuentas. Con solo "cambiar Contrasena" se ven
 * únicamente las cuentas, para cambiarles la contraseña.
 */
function PermisosPage() {
  const gestionaPermisos = usePuede('gestionar', 'Permiso')
  const [vistaElegida, setVista] = useState<Vista>('roles')
  const vista: Vista = gestionaPermisos ? vistaElegida : 'cuentas'

  return (
    <div className="flex flex-col gap-5">
      <EncabezadoPagina icono={ShieldCheckIcon} titulo="Permisos" />

      <div className="flex items-center gap-2">
        {gestionaPermisos && <Segmentos etiqueta="Sección" opciones={VISTAS} valor={vista} onCambio={setVista} />}
        <Ayuda>
          Cada cuenta (la persona que inicia sesión) tiene un rol, y el rol decide qué puede ver y hacer. Por seguridad
          nadie puede cambiar su propio rol ni el rol Admin, que siempre tiene acceso total. Los cambios se aplican de
          inmediato.
        </Ayuda>
      </div>

      {vista === 'roles' ? <PermisosPorRol /> : <CuentasLista />}
    </div>
  )
}

export default PermisosPage
