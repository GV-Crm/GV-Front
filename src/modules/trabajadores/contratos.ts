import { CalendarClockIcon, HammerIcon, InfinityIcon, type LucideIcon } from 'lucide-react'

/** Tipos de contrato (LFT arts. 35-39). Igual que en el backend (gv-one: src/lib/empleados/contrato.ts). */
export type TipoContrato = 'indefinido' | 'obra' | 'temporal'

export const CONTRATOS: { id: TipoContrato; nombre: string; corto: string; icono: LucideIcon; badge: string }[] = [
  {
    id: 'indefinido',
    nombre: 'Por tiempo indefinido',
    corto: 'Indefinido',
    icono: InfinityIcon,
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15 dark:bg-emerald-500/10 dark:text-emerald-300',
  },
  {
    id: 'obra',
    nombre: 'Por obra determinada',
    corto: 'Por obra',
    icono: HammerIcon,
    badge: 'bg-amber-50 text-amber-700 ring-amber-600/15 dark:bg-amber-500/10 dark:text-amber-300',
  },
  {
    id: 'temporal',
    nombre: 'Temporal (tiempo determinado)',
    corto: 'Temporal',
    icono: CalendarClockIcon,
    badge: 'bg-sky-50 text-sky-700 ring-sky-600/15 dark:bg-sky-500/10 dark:text-sky-300',
  },
]

export const contratoDe = (tipo: TipoContrato | null | undefined) => CONTRATOS.find((c) => c.id === tipo) ?? null
