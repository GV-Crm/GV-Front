import { pedirJson } from '@/lib/api'
import { supabase } from '@/lib/supabase'

/*
 * Archivos de respaldo (PDF o foto) de incapacidades, vacaciones y faltas justificadas.
 * Se suben directo a Storage con una liga firmada que da el backend (gv-one: src/app/api/documentos).
 */

/** El registro al que va el archivo. */
export type RefDocumento = { tipo: 'incapacidad' | 'vacaciones'; id: number } | { tipo: 'falta'; uuid: string; fecha: string }

export const ACEPTA_DOCUMENTO = 'application/pdf,image/jpeg,image/png,image/webp,image/heic,image/heif'
export const MAX_BYTES_DOCUMENTO = 10 * 1024 * 1024

/** El motivo si el archivo no sirve (tipo o tamaño). */
export function revisarArchivo(archivo: File): string | null {
  if (!ACEPTA_DOCUMENTO.split(',').includes(archivo.type)) return 'El archivo debe ser PDF o foto (JPG, PNG, WebP o HEIC)'
  if (archivo.size > MAX_BYTES_DOCUMENTO) return 'El archivo pesa demasiado (máximo 10 MB)'
  return null
}

const consulta = (ref: RefDocumento) =>
  new URLSearchParams(
    ref.tipo === 'falta' ? { tipo: ref.tipo, uuid: ref.uuid, fecha: ref.fecha } : { tipo: ref.tipo, id: String(ref.id) },
  )

/** Sube el archivo y lo asigna al registro (reemplaza el que tenía). */
export async function subirDocumento(ref: RefDocumento, archivo: File): Promise<string> {
  const motivo = revisarArchivo(archivo)
  if (motivo) throw new Error(motivo)
  const { ruta, token } = await pedirJson<{ ruta: string; token: string }>('/api/documentos/subida', {
    method: 'POST',
    body: { ...ref, mime: archivo.type, tamano: archivo.size },
  })
  const { error } = await supabase.storage
    .from('documentos')
    .uploadToSignedUrl(ruta, token, archivo, { contentType: archivo.type })
  if (error) throw new Error(`No se pudo subir el archivo: ${error.message}`)
  await pedirJson('/api/documentos', { method: 'PUT', body: { ...ref, ruta } })
  return ruta
}

/** Liga temporal (10 min) para ver el archivo; con `descargar` (nombre sin extensión), para descargarlo. */
export async function ligaDocumento(ref: RefDocumento, descargar?: string): Promise<string> {
  const q = consulta(ref)
  if (descargar !== undefined) q.set('descargar', descargar)
  const { url } = await pedirJson<{ url: string }>(`/api/documentos?${q}`)
  return url
}

/** Descarga un archivo desde una liga firmada que ya trae el nombre (no abre otra pestaña). */
export function descargarDesdeLiga(url: string) {
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.rel = 'noopener'
  document.body.appendChild(enlace)
  enlace.click()
  enlace.remove()
}

export function quitarDocumento(ref: RefDocumento): Promise<unknown> {
  return pedirJson(`/api/documentos?${consulta(ref)}`, { method: 'DELETE', aviso: 'Archivo quitado (queda en el historial)' })
}

/** Liga temporal (10 min) para ver un archivo anterior del registro (de su historial). */
export async function ligaDocumentoAnterior(ref: RefDocumento, ruta: string, descargar?: string): Promise<string> {
  const q = consulta(ref)
  q.set('ruta', ruta)
  if (descargar !== undefined) q.set('descargar', descargar)
  const { url } = await pedirJson<{ url: string }>(`/api/documentos?${q}`)
  return url
}

export type CambioRegistro = {
  id: number
  Accion: 'alta' | 'edicion' | 'archivo' | 'archivo_quitado' | 'baja'
  Antes: { texto?: string | null; documento?: string | null; desde?: string; hasta?: string; dias?: number } | null
  Despues: { texto?: string | null; documento?: string | null; desde?: string; hasta?: string; dias?: number } | null
  /** El archivo que tenía el registro con ese cambio (o el que se quitó). */
  Documento: string | null
  Usuario: string | null
  Fecha: string
}

/** Los cambios del registro, del más reciente al más antiguo. */
export function getHistorial(ref: RefDocumento): Promise<CambioRegistro[]> {
  return pedirJson(`/api/documentos/historial?${consulta(ref)}`)
}

/** Edita la nota, la leyenda o el motivo del registro (requiere el permiso de editar). */
export async function editarTexto(ref: RefDocumento, texto: string): Promise<string | null> {
  const r = await pedirJson<{ texto: string | null }>('/api/documentos/historial', { method: 'PATCH', body: { ...ref, texto }, aviso: 'Texto guardado' })
  return r.texto
}

/** "PDF" o "Foto", según la ruta guardada. */
export const tipoDeArchivo = (ruta: string) => (ruta.toLowerCase().endsWith('.pdf') ? 'PDF' : 'Foto')
