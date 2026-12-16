import { useEffect, useState } from 'react'
import { getNombreEmpresa, type Contraparte } from './api'
import { descargarReporteSemanal, type Columna, type SemanaReporte } from './reporteSemanal'
import type { SemanaNomina } from './nomina'
import VistaSemanas, { type Formato } from './VistaSemanas'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'

const pesos = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' })
const dinero = (n: number | null) => (n === null ? '—' : pesos.format(n))
const centavos = (n: number) => Math.round(n * 100) / 100

const COLUMNAS: Columna[] = [
  { titulo: 'OFICIO', tipo: 'texto', ancho: 24 },
  { titulo: 'NOMBRE', tipo: 'texto', ancho: 34 },
  { titulo: 'COSTO X DÍA', tipo: 'dinero', ancho: 14 },
  { titulo: 'SEMANAL', tipo: 'dinero', ancho: 15 },
]

/**
 * Lo de una semana: los activos que ya estaban dados de alta, con su pago fijo semanal y lo que sale por día
 * (semanal ÷ 7). Los que no tienen pago registrado salen sin monto y no se suman.
 */
function semanaDe(semana: SemanaNomina, contrapartes: Contraparte[]): SemanaReporte {
  const filas = contrapartes
    .filter((c) => c.Activo && c.CreadoEn.slice(0, 10) <= semana.hasta)
    .sort((a, b) => (a.Oficio ?? '￿').localeCompare(b.Oficio ?? '￿', 'es') || a.Nombre.localeCompare(b.Nombre, 'es'))
    .map((c) => ({
      clave: c.id,
      nombre: c.Nombre,
      valores: [
        c.Oficio?.trim() || 'Sin oficio',
        c.Nombre,
        c.PagoSemanal === null ? null : centavos(c.PagoSemanal / 7),
        c.PagoSemanal,
      ],
    }))
  const suma = (i: number) => centavos(filas.reduce((s, f) => s + Number(f.valores[i] ?? 0), 0))
  return { semana, filas, total: [null, null, suma(2), suma(3)] }
}

/**
 * Nómina externa o Proveedores por semana, como la hoja de nómina: una pestaña por semana del mes con el costo por día
 * y el pago semanal de cada uno, y los reportes del mes (Excel con una pestaña por semana, PDF y CSV).
 * Se abre con el botón "Ver por semana".
 */
function ContrapartesSemanal({
  titulo,
  archivo,
  contrapartes,
  onCerrar,
}: {
  /** "Nómina externa" o "Proveedores". */
  titulo: string
  /** Inicio del nombre de los archivos de reporte. */
  archivo: string
  contrapartes: Contraparte[]
  onCerrar: () => void
}) {
  const [empresa, setEmpresa] = useState<string | null>(null)
  useEffect(() => {
    getNombreEmpresa().then(setEmpresa, () => {})
  }, [])

  async function descargar(formato: Formato, mes: Date, semanas: SemanaNomina[]) {
    await descargarReporteSemanal(formato, {
      titulo: titulo.toUpperCase(),
      empresa,
      mes,
      columnas: COLUMNAS,
      columnaResumen: 3,
      semanas: semanas.map((s) => semanaDe(s, contrapartes)),
      archivo,
    })
  }

  return (
    <VistaSemanas titulo={titulo} empresa={empresa} onCerrar={onCerrar} onDescargar={descargar}>
      {(semana) => {
        const { filas, total } = semanaDe(semana, contrapartes)
        const sinPago = filas.filter((f) => f.valores[3] === null).length
        if (filas.length === 0)
          return <p className="p-8 text-center text-sm text-muted-foreground">No había nadie dado de alta en esa semana.</p>
        return (
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40">
                <TableHead>Oficio</TableHead>
                <TableHead>Nombre</TableHead>
                <TableHead className="text-right">Costo x día</TableHead>
                <TableHead className="text-right">Semanal</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filas.map((f) => (
                <TableRow key={f.clave}>
                  <TableCell className="text-xs text-muted-foreground">{f.valores[0]}</TableCell>
                  <TableCell className="font-medium">{f.nombre}</TableCell>
                  <TableCell className="text-right tabular-nums">{dinero(f.valores[2] as number | null)}</TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">
                    {f.valores[3] === null ? (
                      <span className="text-xs font-normal text-muted-foreground">Sin pago</span>
                    ) : (
                      dinero(f.valores[3] as number)
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell colSpan={2} className="font-semibold">
                  Total · {filas.length}
                  {sinPago > 0 && <span className="ml-1 text-xs font-normal text-muted-foreground">({sinPago} sin pago)</span>}
                </TableCell>
                <TableCell className="text-right font-semibold tabular-nums">{dinero(total[2] as number)}</TableCell>
                <TableCell className="text-right font-bold tabular-nums">{dinero(total[3] as number)}</TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        )
      }}
    </VistaSemanas>
  )
}

export default ContrapartesSemanal
