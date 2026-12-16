import { useCallback, useMemo } from 'react'
import { QueryClient, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query'

/*
 * Datos del servidor guardados en memoria (TanStack Query).
 *
 * - Al regresar a una pantalla se ve al instante lo que ya se tenía, y se actualiza por detrás.
 * - Lo que se pidió hace menos de 30 s no se vuelve a pedir.
 * - Al volver a la ventana (o al recuperar internet) se actualiza lo que está en pantalla.
 * - Después de guardar o borrar algo (POST/PUT/PATCH/DELETE, ver lib/api.ts) todo se marca como viejo
 *   y lo que está en pantalla se vuelve a pedir, así ningún dato se queda desactualizado.
 * - Al cerrar sesión o cambiar de cuenta se borra todo (AuthProvider), para no mostrar datos de otra persona.
 */
export const clienteConsultas = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 10 * 60_000,
      // Un reintento; los errores de permisos o "no existe" no se reintentan.
      retry: (intentos, error) => intentos < 1 && !(error instanceof Error && 'status' in error && Number(error.status) < 500),
    },
  },
})

/** Marca todo como viejo y vuelve a pedir lo que está en pantalla. */
export function actualizarTodo() {
  return clienteConsultas.invalidateQueries()
}

export type Datos<T> = {
  /** undefined mientras llega por primera vez. */
  datos: T | undefined
  /** Solo la primera vez (sin nada guardado). Para el esqueleto. */
  cargando: boolean
  error: Error | null
  /** Vuelve a pedir los datos (botón «Reintentar»). */
  recargar: () => void
  /** Cambia lo guardado sin pedirlo al servidor (por ejemplo, con lo que devolvió al guardar). */
  setDatos: (cambio: T | ((anterior: T | undefined) => T | undefined)) => void
}

/**
 * Pide datos al servidor y los guarda con `clave`. Dos pantallas con la misma clave comparten los datos.
 * La clave debe incluir todo lo que cambia la petición (uuid, fechas…).
 */
export function useDatos<T>(
  clave: QueryKey,
  pedir: () => Promise<T>,
  opciones: { activo?: boolean; refrescarCada?: number | false } = {},
): Datos<T> {
  const cliente = useQueryClient()
  const consulta = useQuery({
    queryKey: clave,
    queryFn: pedir,
    enabled: opciones.activo ?? true,
    refetchInterval: opciones.refrescarCada ?? false,
  })
  // La clave como texto: así setDatos no cambia en cada render aunque el arreglo sea nuevo.
  const claveTexto = JSON.stringify(clave)
  const setDatos = useCallback<Datos<T>['setDatos']>(
    (cambio) => cliente.setQueryData<T>(JSON.parse(claveTexto), cambio as never),
    [cliente, claveTexto],
  )
  const { refetch } = consulta
  const recargar = useCallback(() => void refetch(), [refetch])

  return useMemo(
    () => ({
      datos: consulta.data,
      cargando: consulta.isPending && (opciones.activo ?? true),
      error: consulta.error,
      recargar,
      setDatos,
    }),
    [consulta.data, consulta.isPending, consulta.error, opciones.activo, recargar, setDatos],
  )
}

/**
 * Adapta setDatos para código que usaba `useState<T | null>`: acepta null (se guarda como "sin datos").
 */
export function conNulos<T>(setDatos: Datos<T>['setDatos']) {
  return (cambio: T | null | ((anterior: T | null) => T | null)) =>
    setDatos((anterior) => {
      const nuevo = typeof cambio === 'function' ? (cambio as (a: T | null) => T | null)(anterior ?? null) : cambio
      return nuevo ?? undefined
    })
}
