import { useSyncExternalStore } from 'react'

/*
 * Preferencias de visualización de cada persona: tema (claro/oscuro) y tamaño del texto.
 * Se guardan en este navegador (localStorage), no en la cuenta: cada equipo puede tener las suyas.
 *
 * El tamaño escala la letra base de la página (html { font-size }). Como toda la interfaz está medida
 * en rem, crecen juntos el texto y los espacios, igual que el zoom del navegador: nada se encima ni se corta.
 *
 * index.html aplica lo guardado antes de que cargue React, para que no parpadee al abrir.
 * Si cambias CLAVE o los valores de TAMANOS, actualiza también ese script.
 */

export type Tema = 'claro' | 'oscuro' | 'sistema'
export type Tamano = 'chico' | 'normal' | 'grande' | 'muy_grande'
export type Preferencias = { tema: Tema; tamano: Tamano }

export const CLAVE = 'gv:preferencias'

/** Escala de la letra base (16 px = 100 %). */
export const TAMANOS: Record<Tamano, { etiqueta: string; escala: number }> = {
  chico: { etiqueta: 'Chico', escala: 0.9375 },
  normal: { etiqueta: 'Normal', escala: 1 },
  grande: { etiqueta: 'Grande', escala: 1.125 },
  muy_grande: { etiqueta: 'Muy grande', escala: 1.25 },
}

const PREDETERMINADAS: Preferencias = { tema: 'claro', tamano: 'normal' }

function leer(): Preferencias {
  try {
    const guardadas = JSON.parse(localStorage.getItem(CLAVE) ?? '{}') as Partial<Preferencias>
    return {
      tema: guardadas.tema && ['claro', 'oscuro', 'sistema'].includes(guardadas.tema) ? guardadas.tema : PREDETERMINADAS.tema,
      tamano: guardadas.tamano && guardadas.tamano in TAMANOS ? guardadas.tamano : PREDETERMINADAS.tamano,
    }
  } catch {
    return PREDETERMINADAS
  }
}

const sistemaOscuro = window.matchMedia('(prefers-color-scheme: dark)')
let actuales = leer()
const oyentes = new Set<() => void>()

/** Pone el tema y el tamaño en <html>. */
function aplicar({ tema, tamano }: Preferencias) {
  const raiz = document.documentElement
  const oscuro = tema === 'oscuro' || (tema === 'sistema' && sistemaOscuro.matches)
  raiz.classList.toggle('dark', oscuro)
  raiz.style.colorScheme = oscuro ? 'dark' : 'light'
  raiz.style.fontSize = `${TAMANOS[tamano].escala * 100}%`
}

aplicar(actuales)

// Con "Igual que el sistema", si el equipo cambia a oscuro (p. ej. al anochecer) la plataforma lo sigue.
sistemaOscuro.addEventListener('change', () => {
  if (actuales.tema === 'sistema') aplicar(actuales)
})

// Si se cambia en otra pestaña, esta también se actualiza.
window.addEventListener('storage', (e) => {
  if (e.key !== CLAVE) return
  actuales = leer()
  aplicar(actuales)
  oyentes.forEach((o) => o())
})

export function cambiarPreferencias(cambio: Partial<Preferencias>) {
  actuales = { ...actuales, ...cambio }
  localStorage.setItem(CLAVE, JSON.stringify(actuales))
  aplicar(actuales)
  oyentes.forEach((o) => o())
}

function suscribir(oyente: () => void) {
  oyentes.add(oyente)
  return () => oyentes.delete(oyente)
}

export function usePreferencias(): Preferencias {
  return useSyncExternalStore(suscribir, () => actuales)
}
