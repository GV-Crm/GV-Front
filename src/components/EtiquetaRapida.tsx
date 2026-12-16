import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

/*
 * Etiqueta rápida para los botones que solo tienen ícono. Basta con ponerles `data-ayuda="Descargar"`.
 *
 * - Sale al pasar el mouse (después de un instante) o al llegar con el teclado (Tab), a diferencia
 *   del `title` del navegador, que tarda un segundo y no funciona con el teclado.
 * - Se dibuja sobre todo lo demás (en document.body), así no la corta ninguna tabla ni tarjeta.
 * - Los lectores de pantalla usan el aria-label del botón, no esta etiqueta.
 *
 * Va montada una sola vez en App.
 */

type Etiqueta = { texto: string; x: number; y: number; abajo: boolean }

const ESPERA_MS = 250

function EtiquetaRapida() {
  const [etiqueta, setEtiqueta] = useState<Etiqueta | null>(null)

  useEffect(() => {
    let temporizador: number | undefined
    let actual: HTMLElement | null = null

    const mostrar = (el: HTMLElement) => {
      const texto = el.dataset.ayuda
      if (!texto) return
      const caja = el.getBoundingClientRect()
      // Arriba del botón; si no cabe (muy arriba en la pantalla), abajo.
      const abajo = caja.top < 40
      // El centro se aleja un poco de las orillas para que no se salga de la ventana.
      const x = Math.min(Math.max(caja.left + caja.width / 2, 80), window.innerWidth - 80)
      setEtiqueta({ texto, x, y: abajo ? caja.bottom + 6 : caja.top - 6, abajo })
    }
    const esconder = () => {
      window.clearTimeout(temporizador)
      actual = null
      setEtiqueta(null)
    }
    const objetivo = (e: Event) => (e.target instanceof Element ? e.target.closest<HTMLElement>('[data-ayuda]') : null)

    const alEntrar = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      const el = objetivo(e)
      if (el === actual) return
      esconder()
      if (!el) return
      actual = el
      temporizador = window.setTimeout(() => mostrar(el), ESPERA_MS)
    }
    const alEnfocar = (e: FocusEvent) => {
      const el = objetivo(e)
      // Solo con el teclado (no al hacer clic).
      if (!el || !el.matches(':focus-visible')) return
      window.clearTimeout(temporizador)
      actual = el
      mostrar(el)
    }

    document.addEventListener('pointerover', alEntrar)
    document.addEventListener('focusin', alEnfocar)
    document.addEventListener('focusout', esconder)
    document.addEventListener('pointerdown', esconder)
    window.addEventListener('scroll', esconder, true)
    return () => {
      esconder()
      document.removeEventListener('pointerover', alEntrar)
      document.removeEventListener('focusin', alEnfocar)
      document.removeEventListener('focusout', esconder)
      document.removeEventListener('pointerdown', esconder)
      window.removeEventListener('scroll', esconder, true)
    }
  }, [])

  if (!etiqueta) return null
  return createPortal(
    <div
      aria-hidden
      style={{ left: etiqueta.x, top: etiqueta.y }}
      className={
        'pointer-events-none fixed z-[200] -translate-x-1/2 rounded-md bg-foreground px-2 py-1 text-xs font-medium whitespace-nowrap text-background shadow-md motion-safe:animate-in motion-safe:fade-in motion-safe:duration-100 ' +
        (etiqueta.abajo ? '' : '-translate-y-full')
      }
    >
      {etiqueta.texto}
    </div>,
    document.body,
  )
}

export default EtiquetaRapida
