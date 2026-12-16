import { pedirJson } from '@/lib/api'
import { revisarArchivo } from '@/lib/documentos'
import { supabase } from '@/lib/supabase'

export type Sueldo = {
  SueldoMensual: number
  SueldoSemanal: number
  ActualizadoEn: string
  ActualizadoPor: string | null
}

export type EmpleadoConSueldo = {
  Uuid: string
  Nombre: string
  Area: string | null
  Foto: string | null
  Activo: boolean | null
  /** null si todavía no se registra cuánto se le paga. */
  Sueldo: Sueldo | null
}

/** Todos los trabajadores con su sueldo. Requiere "ver Finanzas" (o "editar Finanzas"). */
export function getSueldos(): Promise<EmpleadoConSueldo[]> {
  return pedirJson('/api/sueldos')
}

/** Guarda el sueldo mensual y semanal de un trabajador. Requiere "editar Finanzas". */
export function guardarSueldo(uuid: string, sueldo: { SueldoMensual: number; SueldoSemanal: number }): Promise<Sueldo> {
  return pedirJson(`/api/sueldos/${uuid}`, { method: 'PUT', body: sueldo, aviso: 'Sueldo guardado' })
}

/** Quita el sueldo registrado. Requiere "editar Finanzas". */
export function quitarSueldo(uuid: string): Promise<void> {
  return pedirJson(`/api/sueldos/${uuid}`, { method: 'DELETE', aviso: 'Sueldo quitado' })
}

// ---------- Movimientos y contrapartes (proveedores, clientes, externos) ----------

export type TipoContraparte = 'proveedor' | 'cliente' | 'externo'
export type Categoria = 'nomina' | 'nomina_externa' | 'proveedor' | 'cliente' | 'apartado' | 'otro'
export type Estado = 'pagado' | 'pendiente'

export type Contraparte = {
  id: number
  Tipo: TipoContraparte
  Nombre: string
  Oficio: string | null
  Telefono: string | null
  Correo: string | null
  RFC: string | null
  Nota: string | null
  /** Pago fijo (nómina externa y proveedores), como el sueldo de Nómina general. null = sin registrar. */
  PagoSemanal: number | null
  PagoMensual: number | null
  PagoActualizadoEn: string | null
  PagoActualizadoPor: string | null
  Activo: boolean
  CreadoEn: string
  CreadoPor: string | null
  /** Ya pagado (o cobrado). */
  pagado: number
  /** Por pagar (o por cobrar). */
  pendiente: number
  /** Fecha de su último movimiento. */
  ultimo: string | null
}

export type DatosContraparte = {
  nombre: string
  oficio?: string
  telefono?: string
  correo?: string
  rfc?: string
  nota?: string
}

export type Movimiento = {
  id: number
  Tipo: 'entrada' | 'salida'
  Categoria: Categoria
  Fecha: string
  Monto: number
  Concepto: string | null
  Estado: Estado
  RegistradoEn: string
  RegistradoPor: string | null
  id_contrapartes: number | null
  /** Si es un abono, el crédito que paga. */
  id_creditos: number | null
  /** Si es una aportación o retiro, el apartado. */
  id_apartados: number | null
  Contraparte: string | null
  Oficio: string | null
}

export type NuevoMovimiento = {
  categoria: Categoria
  fecha: string
  monto: number
  concepto?: string
  contraparte?: number
  estado?: Estado
  tipo?: 'entrada' | 'salida'
  /** Abono a un crédito (categoría cliente). */
  credito?: number
  /** Aportación (salida) o retiro (entrada) de un apartado. */
  apartado?: number
}

export function getContrapartes(tipo: TipoContraparte): Promise<Contraparte[]> {
  return pedirJson(`/api/finanzas/contrapartes?tipo=${tipo}`)
}

/** Requiere "registrar Finanzas". */
export function crearContraparte(tipo: TipoContraparte, datos: DatosContraparte): Promise<Contraparte> {
  return pedirJson('/api/finanzas/contrapartes', { method: 'POST', body: { tipo, ...datos }, aviso: 'Registro agregado' })
}

export function editarContraparte(id: number, datos: DatosContraparte & { activo?: boolean }): Promise<Contraparte> {
  return pedirJson(`/api/finanzas/contrapartes/${id}`, { method: 'PATCH', body: datos, aviso: 'Cambios guardados' })
}

/** Guarda el pago fijo de un externo o proveedor. Requiere "editar Finanzas" (como los sueldos). */
export function guardarPagoFijo(id: number, pago: { PagoSemanal: number; PagoMensual: number }): Promise<Contraparte> {
  return pedirJson(`/api/finanzas/contrapartes/${id}/pago`, { method: 'PUT', body: pago, aviso: 'Pago fijo guardado' })
}

export function quitarPagoFijo(id: number): Promise<Contraparte> {
  return pedirJson(`/api/finanzas/contrapartes/${id}/pago`, { method: 'DELETE', aviso: 'Pago fijo quitado' })
}

export function quitarContraparte(id: number): Promise<void> {
  return pedirJson(`/api/finanzas/contrapartes/${id}`, { method: 'DELETE', aviso: 'Registro eliminado' })
}

export function getMovimientos(filtro: {
  desde: string
  hasta: string
  categoria?: Categoria
  contraparte?: number
}): Promise<Movimiento[]> {
  const p = new URLSearchParams({ desde: filtro.desde, hasta: filtro.hasta })
  if (filtro.categoria) p.set('categoria', filtro.categoria)
  if (filtro.contraparte) p.set('contraparte', String(filtro.contraparte))
  return pedirJson(`/api/finanzas/movimientos?${p}`)
}

/** Requiere "registrar Finanzas". */
export function registrarMovimiento(datos: NuevoMovimiento): Promise<Movimiento> {
  return pedirJson('/api/finanzas/movimientos', { method: 'POST', body: datos, aviso: 'Movimiento registrado' })
}

export function cambiarEstadoMovimiento(id: number, estado: Estado): Promise<Movimiento> {
  return pedirJson(`/api/finanzas/movimientos/${id}`, { method: 'PATCH', body: { estado }, aviso: estado === 'pagado' ? 'Marcado como pagado' : 'Marcado como pendiente' })
}

export function quitarMovimiento(id: number): Promise<void> {
  return pedirJson(`/api/finanzas/movimientos/${id}`, { method: 'DELETE', aviso: 'Movimiento eliminado' })
}

// ---------- Crédito (lo que deben los clientes) ----------

export type Credito = {
  id: number
  id_contrapartes: number
  Cliente: string
  Concepto: string | null
  Monto: number
  Fecha: string
  Vence: string | null
  CreadoEn: string
  CreadoPor: string | null
  abonado: number
  /** Lo que falta por cobrar. */
  saldo: number
}

export function getCreditos(): Promise<Credito[]> {
  return pedirJson('/api/finanzas/creditos')
}

/** Requiere "registrar Finanzas". */
export function crearCredito(datos: {
  cliente: number
  monto: number
  fecha: string
  vence?: string
  concepto?: string
}): Promise<Credito> {
  return pedirJson('/api/finanzas/creditos', { method: 'POST', body: datos, aviso: 'Crédito registrado' })
}

export function quitarCredito(id: number): Promise<void> {
  return pedirJson(`/api/finanzas/creditos/${id}`, { method: 'DELETE', aviso: 'Crédito eliminado' })
}

// ---------- Apartados (metas como el aguinaldo) ----------

export type AguinaldoEmpleado = {
  Uuid: string
  Nombre: string
  salarioDiario: number | null
  origen: 'datos' | 'sueldo' | null
  diasTrabajados: number
  monto: number
}

/** Quien firma el documento del apartado. */
export type Responsable = { Nombre: string; Cargo: string }

export type Apartado = {
  id: number
  Nombre: string
  Tipo: 'libre' | 'aguinaldo'
  /** En el de aguinaldo, calculada con el salario de los activos. */
  Meta: number | null
  FechaLimite: string | null
  Activo: boolean
  CreadoEn: string
  CreadoPor: string | null
  /** De quién es el fondo (sale como título del documento). */
  Beneficiario: string | null
  /** Para qué es: "Control interno de fondos para finiquito". */
  Descripcion: string | null
  /** Cuánto se aparta cada semana. null: la meta entre las semanas hasta la fecha límite. */
  AporteSemanal: number | null
  /** Desde qué semana se cuenta (null en los viejos: desde que se creó). */
  FechaInicio: string | null
  Responsables: Responsable[]
  acumulado: number
  aguinaldo?: { anio: number; total: number; sinSalario: number; detalle: AguinaldoEmpleado[] }
}

export function getApartados(): Promise<Apartado[]> {
  return pedirJson('/api/finanzas/apartados')
}

/** Los datos del documento y del reparto por semana (al crear o cambiar). */
export type DatosApartado = {
  nombre?: string
  meta?: number
  fechaLimite?: string | null
  beneficiario?: string | null
  descripcion?: string | null
  aporteSemanal?: number | null
  fechaInicio?: string | null
  responsables?: Responsable[]
}

/** Requiere "registrar Finanzas". Con tipo "aguinaldo" la meta se calcula sola. */
export function crearApartado(datos: DatosApartado & { tipo?: 'libre' | 'aguinaldo' }): Promise<Apartado> {
  return pedirJson('/api/finanzas/apartados', { method: 'POST', body: datos, aviso: 'Apartado creado' })
}

export function editarApartado(id: number, datos: DatosApartado & { activo?: boolean }): Promise<void> {
  return pedirJson(`/api/finanzas/apartados/${id}`, { method: 'PATCH', body: datos, aviso: 'Apartado actualizado' })
}

export function quitarApartado(id: number): Promise<void> {
  return pedirJson(`/api/finanzas/apartados/${id}`, { method: 'DELETE', aviso: 'Apartado eliminado' })
}

/** Aportación (salida) o retiro (entrada) de un apartado. */
export type MovimientoApartado = {
  id: number
  Tipo: 'entrada' | 'salida'
  Fecha: string
  Monto: number
  Concepto: string | null
  RegistradoPor: string | null
}

/** Un documento firmado archivado. */
export type FirmaApartado = {
  id: number
  Ruta: string
  /** Fecha a la que corresponde el documento. */
  Corte: string
  Nota: string | null
  /** Quiénes firmaban cuando se subió. */
  Firmantes: Responsable[]
  SubidoEn: string
  SubidoPor: string | null
}

export function getDetalleApartado(id: number): Promise<{ movimientos: MovimientoApartado[]; firmas: FirmaApartado[] }> {
  return pedirJson(`/api/finanzas/apartados/${id}`)
}

/** Sube el documento firmado (PDF o foto) y lo archiva. Requiere "registrar Finanzas". */
export async function archivarFirmado(
  id: number,
  archivo: File,
  datos: { corte: string; nota?: string },
): Promise<FirmaApartado> {
  const motivo = revisarArchivo(archivo)
  if (motivo) throw new Error(motivo)
  const { ruta, token } = await pedirJson<{ ruta: string; token: string }>(`/api/finanzas/apartados/${id}/firmas/subida`, {
    method: 'POST',
    body: { mime: archivo.type, tamano: archivo.size },
  })
  const { error } = await supabase.storage
    .from('documentos')
    .uploadToSignedUrl(ruta, token, archivo, { contentType: archivo.type })
  if (error) throw new Error(`No se pudo subir el archivo: ${error.message}`)
  return pedirJson(`/api/finanzas/apartados/${id}/firmas`, { method: 'POST', body: { ruta, ...datos } })
}

/** Liga temporal (10 min) para ver un documento firmado. */
export async function ligaFirmado(id: number, firma: number, descargar?: string): Promise<string> {
  const q = descargar !== undefined ? `?${new URLSearchParams({ descargar })}` : ''
  const { url } = await pedirJson<{ url: string }>(`/api/finanzas/apartados/${id}/firmas/${firma}${q}`)
  return url
}

export function quitarFirmado(id: number, firma: number): Promise<void> {
  return pedirJson(`/api/finanzas/apartados/${id}/firmas/${firma}`, { method: 'DELETE', aviso: 'Documento firmado quitado' })
}

// ---------- Nómina semanal (sueldo y faltas de cada semana) ----------

export type TrabajadorNomina = {
  Uuid: string
  Nombre: string
  Area: string | null
  Puesto: string | null
  Foto: string | null
  Ingreso: string | null
  /** null si no tiene sueldo registrado. */
  SueldoSemanal: number | null
  SueldoMensual: number | null
  /** Días del periodo en los que ya trabajaba (los de antes de su ingreso no cuentan). */
  dias: number
  /** Faltas sin justificar (se descuentan). */
  faltas: number
  justificadas: number
  vacaciones: number
  incapacidades: number
  retardos: number
}

export type NominaPeriodo = {
  /** Razón social de la empresa (o su nombre comercial). */
  empresa: string | null
  hoy: string
  desde: string
  hasta: string
  trabajadores: TrabajadorNomina[]
}

/** Requiere cualquier permiso de Finanzas. */
export function getNomina(desde: string, hasta: string): Promise<NominaPeriodo> {
  return pedirJson(`/api/nomina?desde=${desde}&hasta=${hasta}`)
}

/** Nombre de la empresa (razón social o nombre comercial) para el encabezado de los reportes. */
export async function getNombreEmpresa(): Promise<string | null> {
  return (await getEmpresaFinanzas()).nombre
}

/** Nombre de la empresa, para los reportes. Cualquier permiso de Finanzas. */
export function getEmpresaFinanzas(): Promise<{ nombre: string | null }> {
  return pedirJson('/api/finanzas/empresa')
}

export type PtuTrabajador = {
  Uuid: string
  Nombre: string
  Area: string | null
  salarioDiario: number | null
  origen: 'datos' | 'sueldo' | null
  diasTrabajados: number
  faltas: number
  /** Por qué no participa (null si sí). */
  excluido: 'menos_de_60_dias' | 'sin_salario' | 'excluido' | null
  porDias: number
  porSalario: number
  calculado: number
  tope: number | null
  monto: number
}

export type CalculoPtu = {
  anio: number
  desde: string
  hasta: string
  montoTotal: number
  repartido: number
  sobrantePorTope: number
  participantes: number
  detalle: PtuTrabajador[]
}

/** Reparto de utilidades de un año (monto = 10% de la utilidad fiscal). Cualquier permiso de Finanzas. */
export function getPtu(anio: number, monto: number, excluir: string[]): Promise<CalculoPtu> {
  const params = new URLSearchParams({ anio: String(anio), monto: String(monto) })
  if (excluir.length) params.set('excluir', excluir.join(','))
  return pedirJson(`/api/finanzas/prestaciones/ptu?${params}`)
}

export type MotivoBaja = 'renuncia' | 'despido_justificado' | 'despido_injustificado'

export type CalculoFiniquito = {
  trabajador: { Uuid: string; Nombre: string; Area: string | null; Puesto: string | null; Ingreso: string }
  fechaBaja: string
  motivo: MotivoBaja
  antiguedad: { anios: number; meses: number; dias: number; decimal: number }
  salarioDiario: number
  origenSalario: 'datos' | 'sueldo' | null
  salarioIntegrado: number
  primaVacacional: number
  salarioMinimo: number
  aplicaPrimaAntiguedad: boolean
  conceptos: { concepto: string; detalle: string; monto: number; tipo: 'finiquito' | 'liquidacion' }[]
  totalFiniquito: number
  totalLiquidacion: number
  total: number
}

/** Calcula finiquito y, si es despido injustificado, liquidación. No da de baja. Cualquier permiso de Finanzas. */
export function getFiniquito(opciones: {
  uuid: string
  fecha: string
  motivo: MotivoBaja
  pendientes: number
  veinte: boolean
}): Promise<CalculoFiniquito> {
  const params = new URLSearchParams({
    uuid: opciones.uuid,
    fecha: opciones.fecha,
    motivo: opciones.motivo,
    pendientes: String(opciones.pendientes),
    veinte: opciones.veinte ? '1' : '0',
  })
  return pedirJson(`/api/finanzas/prestaciones/finiquito?${params}`)
}
