import { useState } from 'react'
import { BriefcaseIcon, ChartColumnIcon, HandCoinsIcon, PiggyBankIcon, TruckIcon, UsersIcon, WalletIcon } from 'lucide-react'
import ApartadoContrapartes, { type Textos } from './ApartadoContrapartes'
import ApartadosMetas from './ApartadosMetas'
import NominaGeneral from './NominaGeneral'
import Prestaciones from './Prestaciones'
import ResumenFinanzas from './ResumenFinanzas'
import EncabezadoPagina from '@/components/EncabezadoPagina'
import Pestanas from '@/components/Pestanas'

/** Resumen | nóminas y proveedores | prestaciones de ley | metas. */
const GRUPOS = [
  [{ id: 'resumen', nombre: 'Resumen', icono: ChartColumnIcon }],
  [
    { id: 'nomina', nombre: 'Nómina general', icono: UsersIcon },
    { id: 'externa', nombre: 'Nómina externa', icono: BriefcaseIcon },
    { id: 'proveedores', nombre: 'Proveedores', icono: TruckIcon },
  ],
  [{ id: 'prestaciones', nombre: 'Prestaciones', icono: HandCoinsIcon }],
  [{ id: 'apartados', nombre: 'Apartados', icono: PiggyBankIcon }],
] as const
const APARTADOS = GRUPOS.flat()

type Apartado = (typeof APARTADOS)[number]['id']
const CLAVE = 'gv:finanzas:apartado'

const TEXTOS_EXTERNOS: Textos = {
  singular: 'externo',
  plural: 'Externos',
  registrar: 'Registrar pago',
  pagado: 'Pagado',
  pendiente: 'Por pagar',
  marcar: 'Marcar como pagado',
  vacio: 'Agrega a quien te da otros servicios (electricista, contador…)',
  columna: 'Persona',
}
const TEXTOS_PROVEEDORES: Textos = {
  singular: 'proveedor',
  plural: 'Proveedores',
  registrar: 'Registrar pago',
  pagado: 'Pagado',
  pendiente: 'Por pagar',
  marcar: 'Marcar como pagado',
  vacio: 'Agrega tu primer proveedor',
  columna: 'Proveedor',
}
function FinanzasPage() {
  const [apartado, setApartado] = useState<Apartado>(() => {
    const guardado = localStorage.getItem(CLAVE)
    return APARTADOS.some((a) => a.id === guardado) ? (guardado as Apartado) : 'resumen'
  })

  function cambiar(a: Apartado) {
    localStorage.setItem(CLAVE, a)
    setApartado(a)
  }

  return (
    <div className="flex flex-col gap-4">
      <EncabezadoPagina icono={WalletIcon} titulo="Finanzas" />
      <Pestanas etiqueta="Apartados de finanzas" grupos={GRUPOS} valor={apartado} onCambio={cambiar} />

      {apartado === 'resumen' && <ResumenFinanzas />}
      {apartado === 'nomina' && <NominaGeneral />}
      {apartado === 'prestaciones' && <Prestaciones />}
      {apartado === 'externa' && (
        <ApartadoContrapartes
          key="externo"
          tipo="externo"
          categoria="nomina_externa"
          textos={TEXTOS_EXTERNOS}
          modo="nomina"
          semanas={{ titulo: 'Nómina externa', archivo: 'Nomina externa' }}
        />
      )}
      {apartado === 'proveedores' && (
        <ApartadoContrapartes
          key="proveedor"
          tipo="proveedor"
          categoria="proveedor"
          textos={TEXTOS_PROVEEDORES}
          modo="nomina"
          semanas={{ titulo: 'Proveedores', archivo: 'Proveedores' }}
        />
      )}
      {apartado === 'apartados' && <ApartadosMetas />}
    </div>
  )
}

export default FinanzasPage
