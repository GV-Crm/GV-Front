import { createContext, useContext } from 'react'
import type { Session } from '@supabase/supabase-js'
import type { Regla } from './permisos'

/** Lo que responde /api/yo: quién es el usuario, su foto y qué puede hacer. */
export type Perfil = {
  /** Id de su cuenta en la tabla Roles. */
  cuentaId: number
  correo: string
  nombre: string | null
  /** URL de su foto de perfil, o null si usa sus iniciales. */
  avatar: string | null
  rol: string
  reglas: Regla[]
}

export type AuthState = {
  session: Session | null
  /** Rol del usuario; `null` si no tiene sesión o el backend le negó el acceso (ver `errorPerfil`). */
  perfil: Perfil | null
  errorPerfil: string | null
  /** true si el backend negó el acceso (403); false si el perfil no cargó por una falla de conexión. */
  sinAcceso: boolean
  cargando: boolean
  /** true justo después de iniciar sesión (no al recargar): se muestra la pantalla de bienvenida. */
  mostrarBienvenida: boolean
  cerrarBienvenida: () => void
  /** Vuelve a pedir el perfil (por ejemplo, después de cambiar tu nombre o tu foto). */
  recargarPerfil: () => void
}

export const AuthContext = createContext<AuthState | null>(null)

export function useAuth(): AuthState {
  const valor = useContext(AuthContext)
  if (!valor) throw new Error('useAuth debe usarse dentro de <AuthProvider>')
  return valor
}
