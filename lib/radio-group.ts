import type { KeyboardEvent } from 'react'

const STEP: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }

// Flechas en un role="radiogroup" hecho con botones: eligen la opción anterior
// o siguiente y llevan el foco a ella. Las opciones deben tener tabIndex 0 solo
// en la elegida y -1 en las demás, como en un grupo de radio nativo.
export function handleRadioKeys(e: KeyboardEvent<HTMLElement>) {
  const step = STEP[e.key]
  if (!step) return
  const radios = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')]
  const i = radios.indexOf(document.activeElement as HTMLElement)
  if (i === -1) return
  e.preventDefault()
  const next = radios[(i + step + radios.length) % radios.length]
  next.click()
  next.focus()
}
