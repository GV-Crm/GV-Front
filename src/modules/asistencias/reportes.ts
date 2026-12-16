import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { ESTADOS } from './estados'
import { fechaDesdeClave, formatDuracion, formatHora, horasDelDia, horasExtraCompletas } from './formatHora'
import { agruparPorSemana, rangoCorto, rangoSemana } from './semanas'
import type { DiaCalendario, EmpleadoCalendario } from './types'

/** Un día de un empleado. */
type FilaDia = {
    /** "Semana 1 (1 al 7 de diciembre)", para el CSV y el Excel. */
    semana: string
    fecha: string
    horario: string
    entrada: string
    salida: string
    /** Checada con la que abrió el tiempo extra (3.ª) y con la que lo cerró (4.ª). */
    entradaExtra: string
    salidaExtra: string
    horasExtra: string
    motivo: string
}

type Resumen = { dias: number; asistencias: number; retardos: number; faltas: number; horasExtra: string }

/** Una semana (lunes a domingo, recortada al mes) de un empleado, con sus totales. */
type SemanaReporte = { clave: string; titulo: string; dias: FilaDia[]; resumen: Resumen; minutosExtra: number }

type EmpleadoReporte = { nombre: string; area: string; dias: FilaDia[]; semanas: SemanaReporte[]; resumen: Resumen }

export type ReporteMes = {
    mes: Date
    titulo: string
    /** Solo si es el reporte de una semana: "Semana 2 (7 al 13 de diciembre)". Sin él es el mes completo. */
    semana?: string
    /** Semanas que abarca el reporte, en orden (una sola si es el de una semana). Son las columnas de "Horas extra por semana". */
    semanas: { clave: string; titulo: string; corto: string }[]
    empleados: EmpleadoReporte[]
}

const COLUMNAS_DIA: { titulo: string; campo: keyof FilaDia; ancho: number }[] = [
    { titulo: 'Fecha', campo: 'fecha', ancho: 14 },
    { titulo: 'Horario', campo: 'horario', ancho: 14 },
    { titulo: 'Entrada', campo: 'entrada', ancho: 10 },
    { titulo: 'Salida', campo: 'salida', ancho: 10 },
    { titulo: 'Entrada extra', campo: 'entradaExtra', ancho: 14 },
    { titulo: 'Salida extra', campo: 'salidaExtra', ancho: 14 },
    { titulo: 'Horas extra', campo: 'horasExtra', ancho: 24 },
    { titulo: 'Estado', campo: 'motivo', ancho: 40 },
]

const COLUMNAS_SEMANA: { titulo: string; valor: (s: SemanaReporte) => string | number; ancho: number }[] = [
    { titulo: 'Días', valor: (s) => s.resumen.dias, ancho: 8 },
    { titulo: 'Asistencias', valor: (s) => s.resumen.asistencias, ancho: 12 },
    { titulo: 'Retardos', valor: (s) => s.resumen.retardos, ancho: 12 },
    { titulo: 'Faltas', valor: (s) => s.resumen.faltas, ancho: 12 },
    { titulo: 'Horas extra', valor: (s) => s.resumen.horasExtra, ancho: 14 },
]

const COLUMNAS_RESUMEN: { titulo: string; valor: (e: EmpleadoReporte) => string | number; ancho: number }[] = [
    { titulo: 'Empleado', valor: (e) => e.nombre, ancho: 28 },
    { titulo: 'Área', valor: (e) => e.area, ancho: 18 },
    { titulo: 'Días', valor: (e) => e.resumen.dias, ancho: 8 },
    { titulo: 'Asistencias', valor: (e) => e.resumen.asistencias, ancho: 12 },
    { titulo: 'Retardos', valor: (e) => e.resumen.retardos, ancho: 12 },
    { titulo: 'Faltas', valor: (e) => e.resumen.faltas, ancho: 12 },
    { titulo: 'Horas extra', valor: (e) => e.resumen.horasExtra, ancho: 14 },
]

/** "Retardo · llegó 25 min tarde", "Falta justificada: Incapacidad"... */
function textoDelEstado(d: DiaCalendario) {
    const etiqueta = ESTADOS[d.estado].etiqueta
    const justificacion = d.registros.find((r) => r.Justificacion)?.Justificacion
    if (justificacion) return `${etiqueta}: ${justificacion}`
    if (d.estado === 'incapacidad' && d.incapacidad?.Nota) return `${etiqueta}: ${d.incapacidad.Nota}`
    if (d.retardo && d.entrada) return `${etiqueta} · llegó ${formatDuracion(d.minutosTarde)} tarde`
    return etiqueta
}

/** Totales de un grupo de días, con las mismas reglas que el backend (api/calendario). */
/** Tiempo extra que cuenta en los totales: solo las horas completas de cada día (igual que en "Horas"). */
const extraQueCuenta = (dias: DiaCalendario[]) => dias.reduce((s, d) => s + horasExtraCompletas(d.minutosExtra) * 60, 0)

function resumirDias(dias: DiaCalendario[]): Resumen {
    const contarSi = (f: (d: DiaCalendario) => boolean) => dias.filter(f).length
    return {
        dias: dias.length,
        asistencias: contarSi((d) => ['asistio', 'retardo', 'permiso', 'sin_salida', 'sin_entrada'].includes(d.estado)),
        retardos: contarSi((d) => d.retardo && d.estado !== 'falta' && d.estado !== 'justificada'),
        faltas: contarSi((d) => d.estado === 'falta'),
        horasExtra: formatDuracion(extraQueCuenta(dias)),
    }
}

/** Hora de una checada; si es de otro día (un extra que pasó de medianoche) se marca "+1 día". */
function horaDelDia(instante: string | null, fecha: string) {
    if (!instante) return '—'
    const dia = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(new Date(instante))
    return dia === fecha ? formatHora(instante) : `${formatHora(instante)} (+1 día)`
}

function filaDelDia(d: DiaCalendario, semana: string): FilaDia {
    const horas = horasDelDia(d)
    return {
        semana,
        // "lun 01/09" para ubicar rápido el día de la semana.
        fecha: format(fechaDesdeClave(d.fecha), 'EEE dd/MM', { locale: es }),
        horario: d.horario ? `${d.horario.entrada}–${d.horario.salida}` : 'Descanso',
        entrada: formatHora(horas.entrada),
        salida: formatHora(horas.salida),
        entradaExtra: d.extra ? horaDelDia(d.extra.inicio, d.fecha) : '—',
        salidaExtra: d.extra ? (d.extra.fin ? horaDelDia(d.extra.fin, d.fecha) : 'Sin cerrar') : '—',
        // Lo registrado del día y, entre paréntesis, las horas completas (lo que cuenta en la semana).
        horasExtra:
            d.minutosExtra > 0
                ? `${formatDuracion(d.minutosExtra)} (${horasExtraCompletas(d.minutosExtra) ? `${horasExtraCompletas(d.minutosExtra)} h cumplida${horasExtraCompletas(d.minutosExtra) === 1 ? '' : 's'}` : 'no cuenta'})`
                : '—',
        motivo: textoDelEstado(d),
    }
}

/** "septiembre 2026" */
export function nombreMes(mes: Date) {
    return format(mes, 'LLLL yyyy', { locale: es })
}

/** Nombre de archivo seguro: sin acentos ni espacios. */
export function nombreDeArchivo(...partes: string[]) {
    return partes
        .join('-')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
}

/**
 * Arma el reporte del mes con el calendario (mismas reglas que en pantalla: retardos, faltas y horas extra).
 * Un bloque por empleado (orden alfabético) con sus días en orden, sin los descansos, y un resumen.
 * Con `semana` (la clave del lunes, ver `agruparPorSemana`) solo incluye esa semana y el resumen es el de la semana.
 */
export function armarReporte(calendario: EmpleadoCalendario[], mes: Date, titulo: string, semana?: string): ReporteMes {
    const elegida = semana ? agruparPorSemana(mes, []).find((s) => s.clave === semana) : undefined
    const empleados = calendario.map((e) => {
        const dias = e.dias.filter((d) => d.estado !== 'descanso' || d.checadas.length > 0)
        const resumen: Resumen = {
            dias: dias.length,
            asistencias: e.totales.asistencias,
            retardos: e.totales.retardos,
            faltas: e.totales.faltas,
            horasExtra: formatDuracion(extraQueCuenta(dias)),
        }

        // Semanas de lunes a domingo (las mismas de "Horas trabajadas"); las que no tienen días se omiten.
        const semanas: SemanaReporte[] = agruparPorSemana(mes, dias)
            .filter((s) => s.filas.length > 0)
            .map((s) => {
                const titulo = `Semana ${s.numero} (${rangoSemana(s)})`
                const diasSemana = s.filas.map((f) => f.dia)
                return {
                    clave: s.clave,
                    titulo,
                    dias: diasSemana.map((d) => filaDelDia(d, titulo)),
                    resumen: resumirDias(diasSemana),
                    minutosExtra: extraQueCuenta(diasSemana),
                }
            })

        if (semana) {
            const s = semanas.find((x) => x.clave === semana)
            const vacia: Resumen = { dias: 0, asistencias: 0, retardos: 0, faltas: 0, horasExtra: formatDuracion(0) }
            return { nombre: e.Nombre, area: e.Area?.trim() ?? '', resumen: s?.resumen ?? vacia, semanas: s ? [s] : [], dias: s?.dias ?? [] }
        }
        return { nombre: e.Nombre, area: e.Area?.trim() ?? '', resumen, semanas, dias: semanas.flatMap((s) => s.dias) }
    })

    empleados.sort((a, b) => a.nombre.localeCompare(b.nombre))
    // En el reporte de una semana no se listan los que no tienen ningún día en ella.
    if (semana) empleados.splice(0, empleados.length, ...empleados.filter((e) => e.dias.length > 0))
    const tituloSemana = elegida ? `Semana ${elegida.numero} (${rangoSemana(elegida)})` : undefined
    // Sin las semanas que todavía no empiezan (en el mes en curso).
    const hoy = format(new Date(), 'yyyy-MM-dd')
    const semanasDelMes = agruparPorSemana(mes, []).filter((s) => format(s.inicio, 'yyyy-MM-dd') <= hoy)
    const semanas = (elegida ? [elegida] : semanasDelMes).map((s) => ({
        clave: s.clave,
        titulo: `Semana ${s.numero} (${rangoSemana(s)})`,
        corto: `Sem ${s.numero} · ${rangoCorto(s)}`,
    }))
    return { mes, titulo, semana: tituloSemana, semanas, empleados }
}

/** Minutos de extra de un empleado en una semana (0 si no tuvo días esa semana). */
function extraDeSemana(e: EmpleadoReporte, clave: string) {
    return e.semanas.find((s) => s.clave === clave)?.minutosExtra ?? 0
}

/**
 * Tabla "Horas extra por semana": una fila por empleado, una columna por semana y el total (si hay más de una
 * semana). Con más de un empleado, al final una fila con el total de todos.
 */
function tablaExtraPorSemana(reporte: ReporteMes) {
    const conTotal = reporte.semanas.length > 1
    const encabezado = ['Empleado', ...reporte.semanas.map((s) => s.corto), ...(conTotal ? ['Total'] : [])]
    const fila = (minutos: number[]) => [...minutos, ...(conTotal ? [minutos.reduce((a, b) => a + b, 0)] : [])]
    const filas = reporte.empleados.map((e) => ({
        nombre: e.nombre,
        minutos: fila(reporte.semanas.map((s) => extraDeSemana(e, s.clave))),
    }))
    const total =
        reporte.empleados.length > 1
            ? fila(reporte.semanas.map((s) => reporte.empleados.reduce((m, e) => m + extraDeSemana(e, s.clave), 0)))
            : null
    return { encabezado, filas, total }
}

export function tieneRegistros(reporte: ReporteMes) {
    return reporte.empleados.some((e) => e.dias.length > 0)
}

/** "1 falta" / "2 faltas" */
function contar(n: number, singular: string, plural: string) {
    return `${n} ${n === 1 ? singular : plural}`
}

function descargarBlob(blob: Blob, nombreArchivo: string) {
    const url = URL.createObjectURL(blob)
    const enlace = document.createElement('a')
    enlace.href = url
    enlace.download = nombreArchivo
    enlace.click()
    URL.revokeObjectURL(url)
}

/**
 * CSV plano (una fila por día, con la semana a la que pertenece y el total de horas extra de esa semana),
 * pensado para importar en otros sistemas.
 */
export function descargarCSV(reporte: ReporteMes, nombreArchivo: string) {
    const escapar = (valor: string) => (/[",\n]/.test(valor) ? `"${valor.replace(/"/g, '""')}"` : valor)
    const lineas = [['Empleado', 'Área', 'Semana', ...COLUMNAS_DIA.map((c) => c.titulo), 'Horas extra de la semana'].join(',')]
    for (const e of reporte.empleados) {
        for (const s of e.semanas) {
            for (const d of s.dias) {
                lineas.push(
                    [e.nombre, e.area, d.semana, ...COLUMNAS_DIA.map((c) => d[c.campo]), formatDuracion(s.minutosExtra)]
                        .map(escapar)
                        .join(','),
                )
            }
        }
    }
    // El BOM hace que Excel abra el CSV como UTF-8 y respete acentos y ñ.
    descargarBlob(new Blob(['\uFEFF' + lineas.join('\r\n')], { type: 'text/csv;charset=utf-8' }), `${nombreArchivo}.csv`)
}

/**
 * Excel con cuatro hojas: "Resumen" (una fila por empleado), "Horas extra por semana" (una columna por semana),
 * "Por semana" (una fila por empleado y semana) y "Detalle" (una fila por día, con su semana y las horas de
 * entrada y salida del tiempo extra).
 */
export async function descargarExcel(reporte: ReporteMes, nombreArchivo: string) {
    const { default: writeXlsxFile } = await import('write-excel-file/browser')
    const negrita = (value: string) => ({ value, fontWeight: 'bold' as const })

    const resumen = [
        COLUMNAS_RESUMEN.map((c) => negrita(c.titulo)),
        ...reporte.empleados.map((e) => COLUMNAS_RESUMEN.map((c) => ({ value: c.valor(e) }))),
    ]
    const extra = tablaExtraPorSemana(reporte)
    const horasExtra = [
        extra.encabezado.map(negrita),
        ...extra.filas.map((f) => [{ value: f.nombre }, ...f.minutos.map((m) => ({ value: formatDuracion(m) }))]),
        ...(extra.total ? [[negrita('Total'), ...extra.total.map((m) => negrita(formatDuracion(m)))]] : []),
    ]
    const porSemana = [
        [negrita('Empleado'), negrita('Área'), negrita('Semana'), ...COLUMNAS_SEMANA.map((c) => negrita(c.titulo))],
        ...reporte.empleados.flatMap((e) =>
            e.semanas.map((s) => [
                { value: e.nombre },
                { value: e.area },
                { value: s.titulo },
                ...COLUMNAS_SEMANA.map((c) => ({ value: c.valor(s) })),
            ]),
        ),
    ]
    const detalle = [
        [negrita('Empleado'), negrita('Área'), negrita('Semana'), ...COLUMNAS_DIA.map((c) => negrita(c.titulo))],
        ...reporte.empleados.flatMap((e) =>
            e.dias.map((d) => [
                { value: e.nombre },
                { value: e.area },
                { value: d.semana },
                ...COLUMNAS_DIA.map((c) => ({ value: d[c.campo] })),
            ]),
        ),
    ]

    await writeXlsxFile([
        { sheet: 'Resumen', data: resumen, columns: COLUMNAS_RESUMEN.map((c) => ({ width: c.ancho })), stickyRowsCount: 1 },
        {
            sheet: 'Horas extra por semana',
            data: horasExtra,
            columns: [{ width: 28 }, ...extra.encabezado.slice(1).map(() => ({ width: 18 }))],
            stickyRowsCount: 1,
        },
        {
            sheet: 'Por semana',
            data: porSemana,
            columns: [{ width: 28 }, { width: 18 }, { width: 32 }, ...COLUMNAS_SEMANA.map((c) => ({ width: c.ancho }))],
            stickyRowsCount: 1,
        },
        {
            sheet: 'Detalle',
            data: detalle,
            columns: [{ width: 28 }, { width: 18 }, { width: 32 }, ...COLUMNAS_DIA.map((c) => ({ width: c.ancho }))],
            stickyRowsCount: 1,
        },
    ]).toFile(`${nombreArchivo}.xlsx`)
}

/**
 * PDF horizontal con la tabla de horas extra por semana, un resumen general (si hay más de un empleado) y después
 * una sección por empleado, con sus días separados por semana y el total de cada semana.
 */
export async function descargarPDF(reporte: ReporteMes, nombreArchivo: string) {
    const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])

    // Horizontal: con las horas del tiempo extra son 10 columnas.
    const doc = new jsPDF({ orientation: 'landscape' })
    const margen = 14
    const altoPagina = doc.internal.pageSize.getHeight()
    const finTabla = () => (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY
    const estiloTabla = {
        styles: { fontSize: 8.5, cellPadding: 2 },
        headStyles: { fillColor: [38, 38, 38] as [number, number, number] },
        alternateRowStyles: { fillColor: [245, 245, 245] as [number, number, number] },
        margin: { left: margen, right: margen },
    }

    doc.setFontSize(16)
    doc.text(reporte.titulo, margen, 18)
    doc.setFontSize(10)
    doc.setTextColor(110)
    const mes = nombreMes(reporte.mes)
    const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)
    doc.text(reporte.semana ? `Periodo: ${reporte.semana} · ${mayuscula(mes)}` : `Mes: ${mayuscula(mes)}`, margen, 25)
    doc.text(
        `Generado el ${new Date().toLocaleString('es-MX')} · El tiempo extra se cuenta desde su hora de salida hasta la salida extra.`,
        margen,
        30,
    )
    doc.setTextColor(0)
    let y = 38

    // Horas extra contabilizadas en cada semana, de todos los empleados del reporte.
    const extra = tablaExtraPorSemana(reporte)
    if (reporte.empleados.some((e) => e.dias.length > 0)) {
        doc.setFontSize(12)
        doc.text('Horas extra por semana', margen, y)
        const negrita = { fontStyle: 'bold' as const }
        const conTotal = reporte.semanas.length > 1
        autoTable(doc, {
            ...estiloTabla,
            startY: y + 3,
            head: [extra.encabezado],
            body: [
                ...extra.filas.map((f) => [f.nombre, ...f.minutos.map((m) => (m > 0 ? formatDuracion(m) : '—'))]),
                ...(extra.total
                    ? [['Total', ...extra.total.map((m) => (m > 0 ? formatDuracion(m) : '—'))].map((content) => ({ content, styles: negrita }))]
                    : []),
            ],
            // La columna del total del mes, en negritas.
            columnStyles: conTotal ? { [extra.encabezado.length - 1]: negrita } : {},
        })
        y = finTabla() + 12
    }

    if (reporte.empleados.length > 1) {
        if (y > altoPagina - 40) {
            doc.addPage()
            y = 18
        }
        doc.setFontSize(12)
        doc.text(reporte.semana ? 'Resumen de la semana' : 'Resumen del mes', margen, y)
        autoTable(doc, {
            ...estiloTabla,
            startY: y + 3,
            head: [COLUMNAS_RESUMEN.map((c) => c.titulo)],
            body: reporte.empleados.map((e) => COLUMNAS_RESUMEN.map((c) => c.valor(e))),
        })
        y = finTabla() + 12
    }

    for (const e of reporte.empleados) {
        // Si el encabezado de la sección no alcanza a entrar con al menos un par de filas, empieza en otra página.
        if (y > altoPagina - 40) {
            doc.addPage()
            y = 18
        }

        doc.setFontSize(12)
        doc.text(`${e.nombre} · ${e.area}`, margen, y)
        doc.setFontSize(9)
        doc.setTextColor(110)
        const r = e.resumen
        doc.text(
            [
                contar(r.dias, 'día', 'días'),
                contar(r.asistencias, 'asistencia', 'asistencias'),
                contar(r.retardos, 'retardo', 'retardos'),
                contar(r.faltas, 'falta', 'faltas'),
                `${r.horasExtra} extra`,
            ].join(' · '),
            margen,
            y + 5,
        )
        doc.setTextColor(0)

        if (e.dias.length === 0) {
            doc.setFontSize(9)
            doc.setTextColor(150)
            doc.text('Sin registros en este mes.', margen, y + 12)
            doc.setTextColor(0)
            y += 22
            continue
        }

        // Cada semana: una fila de título, sus días y una fila con el total de la semana.
        const columnas = COLUMNAS_DIA.length
        const gris = [225, 225, 225] as [number, number, number]
        const body = e.semanas.flatMap((s) => [
            [{ content: s.titulo, colSpan: columnas, styles: { fontStyle: 'bold' as const, fillColor: gris } }],
            ...s.dias.map((d) => COLUMNAS_DIA.map((c) => d[c.campo])),
            [
                {
                    content: [
                        `Total ${s.titulo.split(' (')[0].toLowerCase()}`,
                        contar(s.resumen.asistencias, 'asistencia', 'asistencias'),
                        contar(s.resumen.retardos, 'retardo', 'retardos'),
                        contar(s.resumen.faltas, 'falta', 'faltas'),
                        `${s.resumen.horasExtra} extra`,
                    ].join(' · '),
                    colSpan: columnas,
                    styles: { fontStyle: 'italic' as const, textColor: 90, fillColor: [255, 255, 255] as [number, number, number] },
                },
            ],
        ])
        autoTable(doc, {
            ...estiloTabla,
            startY: y + 8,
            head: [COLUMNAS_DIA.map((c) => c.titulo)],
            body,
        })
        y = finTabla() + 12
    }

    doc.save(`${nombreArchivo}.pdf`)
}
