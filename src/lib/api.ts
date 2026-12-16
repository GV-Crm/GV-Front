import { avisar } from './avisos'
import { actualizarTodo } from './consultas'
import { supabase } from '@/lib/supabase'

export class ErrorApi extends Error {
  readonly status: number

  constructor(mensaje: string, status: number) {
    super(mensaje)
    this.status = status
  }
}

function apiUrl(ruta: string): string {
  const base = import.meta.env.VITE_API_URL
  if (!base) throw new Error('Falta VITE_API_URL (URL del backend) en el .env o en las variables de Vercel')
  return `${base.replace(/\/$/, '')}${ruta}`
}

/**
 * Evento que se lanza cuando el backend niega algo por permisos (403).
 * AuthProvider lo escucha para volver a pedir los permisos: si a alguien le quitaron uno,
 * el menú y los botones se actualizan solos.
 */
export const EVENTO_PERMISO_NEGADO = 'gv:permiso-negado'

/** Supabase respondió que no (4xx). Un error sin status o con status 0 es falla de red, no un rechazo. */
const esRechazo = (error: { status?: number } | null) =>
  Boolean(error && typeof error.status === 'number' && error.status >= 400 && error.status < 500)

/**
 * Qué pasa con la sesión después de que el backend respondió 401 a `tokenUsado`:
 * - 'terminada': ya no hay sesión, se acabó el tiempo o cambiaron las credenciales (contraseña nueva,
 *   cuenta eliminada). Supabase la rechaza aunque se intente renovar. Solo en este caso se saca al usuario.
 * - 'renovada': ahora hay otro token (se renovó, o se entró con otra cuenta en otra pestaña): vale la pena
 *   repetir la petición con él.
 * - 'vigente': Supabase dice que la sesión sirve, o no se le pudo preguntar (sin internet). Se queda adentro.
 */
async function revisarSesion(tokenUsado: string): Promise<'terminada' | 'renovada' | 'vigente'> {
  const { data } = await supabase.auth.getSession()
  if (!data.session) return 'terminada'
  if (data.session.access_token !== tokenUsado) return 'renovada'

  const { error } = await supabase.auth.getUser()
  if (!error) return 'vigente'
  if (!esRechazo(error)) return 'vigente'

  // El token ya no sirve: se intenta renovar con el refresh token antes de darla por terminada.
  const renovacion = await supabase.auth.refreshSession()
  if (renovacion.data.session) return 'renovada'
  return esRechazo(renovacion.error) ? 'terminada' : 'vigente'
}

async function pedir(ruta: string, opciones: { method?: string; body?: unknown }) {
  // getSession refresca el token si ya expiró.
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token ?? ''
  const res = await fetch(apiUrl(ruta), {
    method: opciones.method ?? 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      ...(opciones.body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: opciones.body === undefined ? undefined : JSON.stringify(opciones.body),
  })
  return { res, token }
}

/**
 * Llama al backend con el token de la sesión. Lanza `ErrorApi` con el mensaje del backend si la respuesta no es 2xx.
 * `aviso`: texto que se muestra abajo a la derecha si todo salió bien (por ejemplo "Sueldo guardado").
 */
export async function pedirJson<T>(ruta: string, opciones: { method?: string; body?: unknown; aviso?: string } = {}): Promise<T> {
  const primera = await pedir(ruta, opciones)
  let res = primera.res

  if (res.status === 401) {
    // Antes de sacar al usuario se verifica la sesión con Supabase. Solo se cierra si de verdad terminó;
    // si se renovó se repite la petición una vez, y si sigue vigente (o no hubo internet) se queda adentro.
    const estado = await revisarSesion(primera.token)
    if (estado === 'terminada') {
      await supabase.auth.signOut({ scope: 'local' })
      throw new ErrorApi('Tu sesión terminó. Vuelve a iniciar sesión.', 401)
    }
    res = (await pedir(ruta, opciones)).res
    if (res.status === 401) throw new ErrorApi('No se pudo verificar tu sesión. Usa «Recargar» para intentar de nuevo.', 401)
  }

  // /api/yo es justo la ruta que pide los permisos: avisar desde ahí haría un ciclo infinito.
  if (res.status === 403 && ruta !== '/api/yo') window.dispatchEvent(new Event(EVENTO_PERMISO_NEGADO))

  const cuerpo = await res.json().catch(() => null)
  if (!res.ok) throw new ErrorApi(cuerpo?.error ?? `Error ${res.status} del servidor`, res.status)
  if (opciones.aviso) avisar.exito(opciones.aviso)
  // Algo cambió en el servidor: lo que está en pantalla se vuelve a pedir (ver lib/consultas.ts).
  if (opciones.method && opciones.method !== 'GET') void actualizarTodo()
  return cuerpo as T
}
