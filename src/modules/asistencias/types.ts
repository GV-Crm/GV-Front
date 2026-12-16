export interface Empleado {
  id: number
  Uuid: string
  Nombre: string
  Area: string
  Activo: boolean
  Ingreso: string | null
  /** URL de la foto del trabajador, o null si se muestran sus iniciales. */
  Foto: string | null
  /** ID con el que se registra en el checador (lo genera el sistema). Las marcas traen este número como PIN. */
  PinChecador: number
  /** Tipo de contrato; null o ausente = sin registrar. */
  TipoContrato?: 'indefinido' | 'obra' | 'temporal' | null
  /** Puesto (p. ej. "Encargado"); sale en la nómina semanal. */
  Puesto?: string | null
}

export interface EstadoAsistencia {
  id: number
  Motivo: string
}

export interface Asistencia {
  id: number
  Empleados: Empleado
  HoraEntrada: string | null
  HoraSalida: string | null
  Estado: EstadoAsistencia | null
}

export interface Registro {
  HoraEntrada: string | null
  HoraSalida: string | null
  /** Solo en faltas guardadas por el sistema (no tienen horas). */
  Fecha: string | null
  Estado: EstadoAsistencia | null
  /** Solo en faltas justificadas: el motivo y quién lo escribió. */
  Justificacion: string | null
  /** Archivo que justifica la falta, si tiene (ruta en el bucket documentos). */
  Documento?: string | null
  JustificadoPor: string | null
}

/** Horario de un día: hora de entrada y de salida ("HH:MM", hora de México), o null si es su día de descanso. */
export type HorarioDia = { entrada: string; salida: string } | null

export interface EmpleadoDetalle {
  Uuid: string
  Nombre: string
  Area: string
  Activo: boolean
  Ingreso: string | null
  Foto: string | null
  Asistencias: Registro[]
}

/** Calculado por el backend con las reglas del horario (ver src/lib/asistencias/jornada.ts en gv-one). */
export type EstadoDia =
  | 'asistio'
  | 'retardo'
  | 'permiso'
  | 'sin_salida'
  | 'sin_entrada'
  | 'falta'
  | 'justificada'
  | 'vacaciones'
  | 'incapacidad'
  | 'pendiente'
  | 'descanso'

/** Permiso para salir antes: abre 10 min (autorizadoEn → venceEn) para que cheque su salida. */
export interface PermisoSalida {
  id: number
  autorizadoEn: string
  venceEn: string
  motivo: string | null
  autorizadoPor: string | null
  /** usado: checó dentro de la ventana · activo: todavía puede checar · vencido: pasaron los 10 min sin checar. */
  situacion: 'usado' | 'activo' | 'vencido'
}

/**
 * Solicitud de vacaciones. `Fechas` son los días exactos (laborables), que pueden ser salteados;
 * `Desde`/`Hasta` son el primero y el último; `Dias` = cuántas fechas son.
 */
export interface PeriodoVacaciones {
  id: number
  Desde: string
  Hasta: string
  Fechas: string[]
  Dias: number
  Nota: string | null
  /** Archivo de respaldo (oficio o comprobante), si tiene: ruta en el bucket documentos. */
  Documento?: string | null
  RegistradoPor?: string | null
  RegistradoEn?: string
}

/**
 * Incapacidad: igual que una solicitud de vacaciones (días exactos, pueden ser salteados).
 * `Nota` es la leyenda de la incapacidad (motivo, folio del IMSS…).
 */
export type PeriodoIncapacidad = PeriodoVacaciones

/** Incapacidades de un trabajador (GET /api/empleados/:uuid/incapacidades). */
export interface Incapacidades {
  ingreso: string | null
  hoy: string
  /** Suma de los días de todas sus incapacidades. */
  totalDias: number
  /** De la más reciente a la más antigua. */
  periodos: PeriodoIncapacidad[]
  /** Días que ya tiene de vacaciones: ahí no se puede registrar incapacidad. */
  diasDeVacaciones: string[]
}

/** Qué marca una checada a mano. */
export type TipoChecadaManual = 'entrada' | 'salida' | 'inicio_extra' | 'fin_extra'

/** Checada registrada a mano desde GV One cuando el checador falló. Cuenta igual que las del checador. */
export interface ChecadaManual {
  id: number
  FechaHora: string
  Tipo: TipoChecadaManual
  Motivo: string
  RegistradoPor: string | null
  RegistradoEn?: string
}

export interface DiaCalendario {
  fecha: string
  estado: EstadoDia
  /** Su horario de ese día (con el que se calificó), o null si era su descanso. */
  horario?: HorarioDia
  registros: Registro[]
  /** Entrada y salida de la jornada normal (sin el tiempo extra). Incluyen las marcas del checador. */
  entrada: string | null
  salida: string | null
  /** Todas las checadas del día en orden (registros y checador). */
  checadas: string[]
  /**
   * Checadas que no cuentan: el checador marcó de más (reconocimiento facial) entre la entrada y la salida o durante
   * el extra. Cuentan la primera (entrada), la última de su jornada (salida) y las que abren y cierran el extra.
   * (Opcional: un backend anterior no lo manda.)
   */
  ignoradas?: string[]
  /** Minutos después de su hora de entrada (0 si llegó a tiempo). */
  minutosTarde: number
  /** Llegó más de 15 min tarde. Si fueron más de 30, el día es falta. */
  retardo: boolean
  /**
   * Tiempo extra: `inicio` es la 3.ª checada (a partir de su hora de salida) y `fin` la última (null = sin cerrar).
   * Los minutos se cuentan desde `cuentaDesde`, su hora de salida (opcional: un backend anterior no lo manda).
   */
  extra: { inicio: string; fin: string | null; cuentaDesde?: string } | null
  minutosExtra: number
  /** Periodo de vacaciones que incluye este día, o null. */
  vacaciones: PeriodoVacaciones | null
  /** Incapacidad que incluye este día, o null. (Opcional: un backend sin incapacidades no la manda.) */
  incapacidad?: PeriodoIncapacidad | null
  /** Checadas que se registraron a mano ese día. (Opcional: un backend sin esta función no las manda.) */
  checadasManuales?: ChecadaManual[]
  /** Permiso de salida del día (el que usó, o el último que se le dio), o null. */
  permisoSalida: PermisoSalida | null
}

export interface TotalesCalendario {
  asistencias: number
  retardos: number
  faltas: number
  vacaciones: number
  incapacidades?: number
  permisos: number
  minutosExtra: number
}

export interface EmpleadoCalendario {
  id: number
  Uuid: string
  Nombre: string
  Area: string
  Ingreso: string | null
  /** URL de su foto, o null si se muestran sus iniciales. */
  Foto: string | null
  PinChecador: number
  totales: TotalesCalendario
  /** Periodos de vacaciones que tocan el rango pedido, aunque sean futuros (vacaciones programadas). */
  vacaciones: PeriodoVacaciones[]
  /** Incapacidades que tocan el rango pedido, aunque sean futuras. */
  incapacidades?: PeriodoIncapacidad[]
  /** Su horario de hoy, de domingo (0) a sábado (6). */
  horarioSemanal?: HorarioDia[]
  dias: DiaCalendario[]
}

/** Calculado por el backend según la Ley Federal del Trabajo (ver src/lib/empleados/vacaciones.ts en gv-one). */
export interface Vacaciones {
  ingreso: string
  antiguedad: { anios: number; meses: number; dias: number }
  /** Último año de servicio cumplido. null si todavía no cumple 1 año. */
  periodoActual: {
    anioDeServicio: number
    aniversario: string
    disfrutarAntesDe: string
    /** Desde esta fecha ya no las puede reclamar (1 año después de la fecha límite, art. 516). */
    prescribeEl: string
    dias: number
    vencido: boolean
  } | null
  siguiente: { anioDeServicio: number; aniversario: string; dias: number; faltanDias: number }
  /** Días acumulados del año de servicio en curso, en proporción a lo trabajado. */
  proporcionales: number
  prima: { porcentaje: number; diasDeSalario: number }
  /** null si no tiene salario diario capturado o si no puedes verlo (`puedeVerSalario`). */
  montos: { salarioDiario: number; pagoVacaciones: number; primaVacacional: number } | null
  puedeVerSalario: boolean
  /** Ganados por todos sus años cumplidos, tomados (todos los periodos registrados) y los que le quedan. */
  saldo: { ganados: number; tomados: number; disponibles: number }
  /** Periodos registrados, del más reciente al más antiguo. */
  periodos: PeriodoVacaciones[]
  hoy: string
}

export interface Calendario {
  hoy: string
  desde: string
  hasta: string
  empleados: EmpleadoCalendario[]
}
