import { createMongoAbility, type MongoAbility } from '@casl/ability'
import { useAbility } from '@casl/react'
import {
  BandageIcon,
  BanknoteIcon,
  ReceiptIcon,
  Building2Icon,
  BuildingIcon,
  CalendarCheckIcon,
  CalendarClockIcon,
  ClockArrowUpIcon,
  DoorOpenIcon,
  FileCheckIcon,
  IdCardIcon,
  KeyRoundIcon,
  PackageIcon,
  PalmtreeIcon,
  ScanFaceIcon,
  ShieldCheckIcon,
  UserCogIcon,
  UserPenIcon,
  WalletIcon,
  type LucideIcon,
  FilePenIcon,
  ScrollTextIcon,
} from 'lucide-react'

/*
 * Permisos con CASL.
 *
 * Un permiso es una ACCIÓN sobre un RECURSO, por ejemplo: "justificar" + "Falta".
 * El backend decide qué puede hacer cada rol y lo manda en /api/yo como `reglas`;
 * aquí solo se usan para mostrar u ocultar pantallas y botones.
 *
 * Si agregas un permiso, agrégalo también en el backend (gv-one: src/lib/permisos/catalogo.ts).
 */

export type Accion = 'ver' | 'justificar' | 'autorizar' | 'gestionar' | 'editar' | 'cambiar' | 'registrar'
export type Recurso =
  | 'Asistencia'
  | 'Falta'
  | 'Salida'
  | 'Vacaciones'
  | 'Checada'
  | 'Horario'
  | 'Incapacidad'
  | 'Empleado'
  | 'DatosPersonales'
  | 'Bitacora'
  | 'Permiso'
  | 'Contrasena'
  | 'Checador'
  | 'Empresa'
  | 'Inventario'
  | 'Finanzas'

/** 'manage' y 'all' son palabras especiales de CASL: "cualquier acción" y "cualquier recurso" (rol Admin). */
export type AppAbility = MongoAbility<[Accion | 'manage', Recurso | 'all']>

export type Regla = { action: Accion | 'manage'; subject: Recurso | 'all' }

/** Texto e ícono de cada permiso, para mostrarle a la persona qué puede hacer (menú de usuario). */
export const PERMISOS: { accion: Accion; recurso: Recurso; texto: string; icono: LucideIcon }[] = [
  { accion: 'ver', recurso: 'Asistencia', texto: 'Ver asistencias y reportes', icono: CalendarCheckIcon },
  { accion: 'justificar', recurso: 'Falta', texto: 'Justificar faltas', icono: FileCheckIcon },
  { accion: 'autorizar', recurso: 'Salida', texto: 'Dar permiso para salir antes', icono: DoorOpenIcon },
  { accion: 'registrar', recurso: 'Checada', texto: 'Registrar entradas, salidas y horas extra a mano', icono: ClockArrowUpIcon },
  {
    accion: 'editar',
    recurso: 'Horario',
    texto: 'Asignar el horario de entrada y salida de los trabajadores',
    icono: CalendarClockIcon,
  },
  { accion: 'gestionar', recurso: 'Vacaciones', texto: 'Registrar vacaciones de los trabajadores', icono: PalmtreeIcon },
  { accion: 'gestionar', recurso: 'Incapacidad', texto: 'Registrar incapacidades de los trabajadores', icono: BandageIcon },
  { accion: 'editar', recurso: 'Falta', texto: 'Editar el motivo y el archivo de las faltas justificadas', icono: FilePenIcon },
  { accion: 'editar', recurso: 'Vacaciones', texto: 'Editar la nota y el oficio de las vacaciones', icono: FilePenIcon },
  {
    accion: 'editar',
    recurso: 'Incapacidad',
    texto: 'Editar la leyenda y el comprobante de las incapacidades',
    icono: FilePenIcon,
  },
  { accion: 'gestionar', recurso: 'Empleado', texto: 'Dar de alta y de baja trabajadores', icono: UserCogIcon },
  { accion: 'editar', recurso: 'Empleado', texto: 'Editar el perfil de los trabajadores', icono: UserPenIcon },
  {
    accion: 'gestionar',
    recurso: 'DatosPersonales',
    texto: 'Ver y editar datos personales de los trabajadores',
    icono: IdCardIcon,
  },
  {
    accion: 'ver',
    recurso: 'Bitacora',
    texto: 'Ver quién consultó o cambió los datos personales',
    icono: ScrollTextIcon,
  },
  { accion: 'gestionar', recurso: 'Permiso', texto: 'Administrar permisos y cuentas', icono: ShieldCheckIcon },
  { accion: 'cambiar', recurso: 'Contrasena', texto: 'Cambiar la contraseña de las cuentas', icono: KeyRoundIcon },
  { accion: 'gestionar', recurso: 'Checador', texto: 'Revisar y autorizar el checador', icono: ScanFaceIcon },
  { accion: 'ver', recurso: 'Empresa', texto: 'Ver los datos de la empresa', icono: Building2Icon },
  { accion: 'editar', recurso: 'Empresa', texto: 'Editar los datos de la empresa', icono: BuildingIcon },
  { accion: 'ver', recurso: 'Inventario', texto: 'Ver el inventario', icono: PackageIcon },
  { accion: 'ver', recurso: 'Finanzas', texto: 'Ver las finanzas', icono: WalletIcon },
  {
    accion: 'editar',
    recurso: 'Finanzas',
    texto: 'Cambiar cuánto se le paga a cada trabajador, externo y proveedor',
    icono: BanknoteIcon,
  },
  {
    accion: 'registrar',
    recurso: 'Finanzas',
    texto: 'Registrar pagos a proveedores y externos, y cobros a clientes',
    icono: ReceiptIcon,
  },
]

export function crearAbility(reglas: Regla[]): AppAbility {
  return createMongoAbility<AppAbility>(reglas)
}

/**
 * ¿El usuario puede hacer esta acción? Ejemplo:
 *
 *   const puedeJustificar = usePuede('justificar', 'Falta')
 */
export function usePuede(accion: Accion, recurso: Recurso): boolean {
  return useAbility<AppAbility>().can(accion, recurso)
}
