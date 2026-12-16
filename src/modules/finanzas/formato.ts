import { addMonths, addWeeks, format, startOfMonth, startOfWeek } from 'date-fns'
import { es } from 'date-fns/locale'
import { BriefcaseIcon, CircleDotIcon, HandCoinsIcon, PiggyBankIcon, TruckIcon, UsersIcon, type LucideIcon } from 'lucide-react'
import type { Categoria } from './api'

const pesos = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' })
export const dinero = (monto: number) => pesos.format(monto)

/** Texto escrito por la persona ("$1,200.50") a número. */
export const aNumero = (texto: string) => Number(texto.replace(/[$,\s]/g, ''))

/** Sin centavos, para cifras grandes y ejes. */
const pesosCortos = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 })
export const dineroCorto = (monto: number) => pesosCortos.format(monto)

/** Fecha local en formato YYYY-MM-DD. */
export const clave = (fecha: Date) => format(fecha, 'yyyy-MM-dd')
export const hoyClave = () => clave(new Date())
export const fechaCorta = (fechaClave: string) => format(new Date(`${fechaClave}T12:00:00`), 'd MMM yyyy', { locale: es })

export type Periodo = 'semana' | 'mes'

/** Lunes de la semana (o día 1 del mes) en que cae la fecha. */
export function inicioDe(fecha: Date, periodo: Periodo) {
  return periodo === 'semana' ? startOfWeek(fecha, { weekStartsOn: 1 }) : startOfMonth(fecha)
}

/** Los últimos `n` periodos (semanas o meses), del más antiguo al actual: su inicio, su fin y su nombre corto. */
export function ultimosPeriodos(periodo: Periodo, n: number) {
  const actual = inicioDe(new Date(), periodo)
  return Array.from({ length: n }, (_, i) => {
    const inicio = periodo === 'semana' ? addWeeks(actual, i - n + 1) : addMonths(actual, i - n + 1)
    const siguiente = periodo === 'semana' ? addWeeks(inicio, 1) : addMonths(inicio, 1)
    const fin = new Date(siguiente.getTime() - 86_400_000)
    return {
      clave: clave(inicio),
      desde: clave(inicio),
      hasta: clave(fin),
      corto: periodo === 'semana' ? format(inicio, 'd MMM', { locale: es }) : format(inicio, 'MMM', { locale: es }),
      largo:
        periodo === 'semana'
          ? `Semana del ${format(inicio, "d 'de' MMM", { locale: es })} al ${format(fin, "d 'de' MMM", { locale: es })}`
          : format(inicio, "MMMM 'de' yyyy", { locale: es }),
    }
  })
}

/** Nombre, ícono y colores de cada categoría (mismos en gráfica, leyenda y listas). */
export const CATEGORIAS: Record<Categoria, { nombre: string; icono: LucideIcon; barra: string; chip: string }> = {
  nomina: {
    nombre: 'Nómina general',
    icono: UsersIcon,
    barra: 'bg-primary',
    chip: 'bg-primary/10 text-primary',
  },
  nomina_externa: {
    nombre: 'Nómina externa',
    icono: BriefcaseIcon,
    barra: 'bg-sky-500',
    chip: 'bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300',
  },
  proveedor: {
    nombre: 'Proveedores',
    icono: TruckIcon,
    barra: 'bg-amber-500',
    chip: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300',
  },
  cliente: {
    nombre: 'Clientes',
    icono: HandCoinsIcon,
    barra: 'bg-emerald-500',
    chip: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300',
  },
  apartado: {
    nombre: 'Apartados',
    icono: PiggyBankIcon,
    barra: 'bg-violet-500',
    chip: 'bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300',
  },
  otro: {
    nombre: 'Otros',
    icono: CircleDotIcon,
    barra: 'bg-zinc-400 dark:bg-zinc-500',
    chip: 'bg-muted text-muted-foreground',
  },
}
