import { useSyncExternalStore } from 'react'

// Opción «Anunciar cada tono» de Memory de Sonidos y Secuencias: sin ella, el
// lector de pantalla calla mientras suena la secuencia, para que la voz no tape
// los tonos ni diga la respuesta. Se guarda en el navegador; por defecto, sí.
const KEY = 'juegos-anunciar-tonos'
const CHANGED = 'juegos-anunciar-tonos'

// Valor de esta visita si no se puede escribir en el almacenamiento.
let current: boolean | null = null

export function getAnnounceTones(): boolean {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved !== null) return saved !== 'no'
  } catch {
    // Sin acceso al almacenamiento (modo privado, bloqueado…).
  }
  return current ?? true
}

export function setAnnounceTones(on: boolean) {
  current = on
  try {
    localStorage.setItem(KEY, on ? 'si' : 'no')
  } catch {
    // Se aplica igualmente, aunque no se pueda guardar.
  }
  window.dispatchEvent(new Event(CHANGED))
}

function subscribe(callback: () => void) {
  window.addEventListener(CHANGED, callback)
  window.addEventListener('storage', callback)
  return () => {
    window.removeEventListener(CHANGED, callback)
    window.removeEventListener('storage', callback)
  }
}

export function useAnnounceTones(): boolean {
  // En el servidor no hay localStorage: se pinta marcada y se corrige al hidratar.
  return useSyncExternalStore(subscribe, getAnnounceTones, () => true)
}
