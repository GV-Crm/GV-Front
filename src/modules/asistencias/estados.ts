import {
  AlarmClockIcon,
  CircleCheckIcon,
  CircleXIcon,
  BandageIcon,
  ClockIcon,
  DoorOpenIcon,
  FileCheckIcon,
  LogInIcon,
  LogOutIcon,
  MoonIcon,
  PalmtreeIcon,
  type LucideIcon,
} from 'lucide-react'
import type { DiaCalendario, EstadoDia } from './types'

type Estilo = {
  etiqueta: string
  /** Versión corta para las celdas del calendario (cabe en una línea). */
  corta: string
  /** Qué significa, en palabras simples (se muestra en leyendas y ayudas). */
  descripcion: string
  icono: LucideIcon
  /** Fondo y borde de la celda del calendario. */
  celda: string
  badge: string
  punto: string
  texto: string
}

/*
 * Solo cinco tonos para todos los estados (en lugar de un color por estado):
 *   verde  = todo bien · ámbar = algo que revisar · rojo = falta
 *   índigo = ausencia autorizada (permiso, vacaciones, incapacidad, justificada) · gris = sin actividad
 * Los estados de un mismo tono se distinguen por su ícono y su nombre. En el calendario solo la falta
 * lleva fondo de color; los demás días son blancos con su ícono y su punto.
 */
const TONOS = {
  verde: {
    celda: 'bg-card border-border',
    badge: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/15 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-400/20',
    punto: 'bg-emerald-500',
    texto: 'text-emerald-700 dark:text-emerald-300',
  },
  ambar: {
    celda: 'bg-amber-50/50 border-amber-200/70 dark:bg-amber-500/5 dark:border-amber-500/25',
    badge: 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/20',
    punto: 'bg-amber-500',
    texto: 'text-amber-700 dark:text-amber-300',
  },
  rojo: {
    celda: 'bg-red-50/70 border-red-200/80 dark:bg-red-500/10 dark:border-red-500/30',
    badge: 'bg-red-50 text-red-700 ring-1 ring-inset ring-red-600/15 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-400/20',
    punto: 'bg-red-500',
    texto: 'text-red-700 dark:text-red-300',
  },
  indigo: {
    celda: 'bg-card border-border',
    badge: 'bg-primary/[0.07] text-primary ring-1 ring-inset ring-primary/15',
    punto: 'bg-primary/70',
    texto: 'text-primary',
  },
  gris: {
    celda: 'bg-muted/50 border-border',
    badge: 'bg-muted text-muted-foreground ring-1 ring-inset ring-border',
    punto: 'bg-zinc-400',
    texto: 'text-muted-foreground',
  },
}

export const ESTADOS: Record<EstadoDia, Estilo> = {
  asistio: {
    etiqueta: 'Asistió',
    corta: 'Asistió',
    descripcion: 'Registró entrada y salida.',
    icono: CircleCheckIcon,
    ...TONOS.verde,
  },
  retardo: {
    etiqueta: 'Retardo',
    corta: 'Retardo',
    descripcion: 'Registró entrada y salida, pero llegó más de 15 min después de su hora de entrada (y menos de 30).',
    icono: AlarmClockIcon,
    ...TONOS.ambar,
  },
  permiso: {
    etiqueta: 'Salió con permiso',
    corta: 'Con permiso',
    descripcion: 'Salió antes de su hora con permiso: checó dentro de los 10 minutos que se le dieron.',
    icono: DoorOpenIcon,
    ...TONOS.indigo,
  },
  sin_salida: {
    etiqueta: 'Falta registrar salida',
    corta: 'Sin salida',
    descripcion: 'Registró su entrada, pero no su salida.',
    icono: LogOutIcon,
    ...TONOS.ambar,
  },
  sin_entrada: {
    etiqueta: 'Falta registrar entrada',
    corta: 'Sin entrada',
    descripcion: 'Registró su salida, pero no su entrada.',
    icono: LogInIcon,
    ...TONOS.ambar,
  },
  falta: {
    etiqueta: 'Falta',
    corta: 'Falta',
    descripcion: 'Día laboral sin ningún registro, o llegó más de 30 min después de su hora de entrada.',
    icono: CircleXIcon,
    ...TONOS.rojo,
  },
  justificada: {
    etiqueta: 'Falta justificada',
    corta: 'Justificada',
    descripcion: 'Faltó, pero un administrador lo justificó con un motivo.',
    icono: FileCheckIcon,
    ...TONOS.indigo,
  },
  vacaciones: {
    etiqueta: 'Vacaciones',
    corta: 'Vacaciones',
    descripcion: 'Día laboral dentro de un periodo de vacaciones que pidió: no cuenta como falta.',
    icono: PalmtreeIcon,
    ...TONOS.indigo,
  },
  incapacidad: {
    etiqueta: 'Incapacidad',
    corta: 'Incapacidad',
    descripcion: 'Día laboral dentro de una incapacidad registrada: no cuenta como falta.',
    icono: BandageIcon,
    ...TONOS.indigo,
  },
  pendiente: {
    etiqueta: 'Pendiente',
    corta: 'Pendiente',
    descripcion: 'Es hoy, todavía no registra nada y aún no pasan 30 min de su hora de entrada.',
    icono: ClockIcon,
    ...TONOS.gris,
    celda: 'border-dashed bg-card border-border',
  },
  descanso: {
    etiqueta: 'Descanso',
    corta: 'Descanso',
    descripcion: 'Día de descanso según su horario, sin registros.',
    icono: MoonIcon,
    ...TONOS.gris,
  },
}

export const ORDEN_ESTADOS: EstadoDia[] = [
  'asistio',
  'retardo',
  'permiso',
  'sin_salida',
  'sin_entrada',
  'falta',
  'justificada',
  'vacaciones',
  'incapacidad',
  'pendiente',
  'descanso',
]

/** Minutos después de las 8:00 a partir de los cuales llegar cuenta como falta (8:30). Igual que en el backend (jornada.ts). */
export const MINUTOS_PARA_FALTA = 30

/** Los días que cuentan como falta (sin registros, o con entrada después de las 8:30) se pueden justificar. */
export const ESTADOS_JUSTIFICABLES: EstadoDia[] = ['falta', 'justificada', 'pendiente']

/** Hoy, ya llegó y todavía no sale: el único caso en el que se le puede dar permiso de salida. */
export function puedePedirPermiso(dia: DiaCalendario) {
  return dia.estado === 'sin_salida' && Boolean(dia.entrada) && dia.permisoSalida?.situacion !== 'usado'
}
