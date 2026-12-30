'use client'

import { useEffect, useRef } from 'react'
import Link from 'next/link'
import Button from '@/components/ui/Button'
import { announcePolite } from '@/lib/announce'
import { useLang } from '@/lib/lang'
import VolumeControl from '@/components/games/VolumeControl'
import TouchControls from '@/components/games/TouchControls'

const TEXT = {
  es: {
    heading: (title: string) => `${title} accesible para ciegos`,
    help: 'instrucciones', reread: 'releer estado', key: 'Tecla', score: 'Puntos', home: '/',
    listen: 'Escuchar instrucciones',
  },
  en: {
    heading: (title: string) => `${title} for blind players`,
    help: 'instructions', reread: 'read status', key: 'Key', score: 'Score', home: '/en',
    listen: 'Hear instructions',
  },
}

interface GameShellProps {
  title: string
  instructions: string
  score: number
  children: React.ReactNode
  onHelp?: () => void
  onReread?: () => void
  // El juego atiende el teclado por su cuenta: GameShell no escucha H ni R,
  // pero la barra sigue mostrando helpKey y rereadKey, que el juego debe
  // ajustar a las teclas que de verdad usa.
  disableKeyShortcuts?: boolean
  // Teclas de los atajos comunes. Los juegos que usan H o R para jugar (el
  // Ahorcado, que recibe cualquier letra, o la Generala, que tira con R) las
  // cambian aquí para que una pulsación no haga dos cosas a la vez. null: el
  // juego no tiene ese atajo y la barra no lo anuncia.
  helpKey?: string | null
  rereadKey?: string | null
}

export default function GameShell({
  title, instructions, score, children, onHelp, onReread, disableKeyShortcuts,
  helpKey = 'h', rereadKey = 'r',
}: GameShellProps) {
  const t = TEXT[useLang()]
  useEffect(() => {
    if (disableKeyShortcuts) return
    function handleKey(e: KeyboardEvent) {
      if ((e.target as HTMLElement).tagName === 'INPUT') return
      const key = e.key.toLowerCase()
      if (helpKey && key === helpKey) {
        onHelp?.()
        announcePolite(instructions)
      }
      if (rereadKey && key === rereadKey) {
        onReread?.()
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [instructions, onHelp, onReread, disableKeyShortcuts, helpKey, rereadKey])

  // Al cambiar de pantalla (fin de la partida, «Volver al inicio»…) desaparece
  // el elemento que tenía el foco y este caería en <body>: se lleva al título de
  // la pantalla nueva. Solo si el elemento se ha quitado de la página; si la
  // persona ha sacado el foco por su cuenta, no se toca.
  const mainRef = useRef<HTMLElement>(null)
  useEffect(() => {
    const main = mainRef.current
    if (!main) return
    // El foco puede estar ya dentro si se puso antes de que React arrancara.
    const initial = document.activeElement
    let last: HTMLElement | null = initial instanceof HTMLElement && main.contains(initial) ? initial : null
    let timer: ReturnType<typeof setTimeout> | undefined
    function onFocusIn(e: FocusEvent) { last = e.target as HTMLElement }
    function onFocusOut(e: FocusEvent) {
      const el = e.target as HTMLElement
      // Al terminar la tarea ya se sabe si salió porque lo quitaron.
      queueMicrotask(() => {
        if (last === el && el.isConnected && document.activeElement !== el) last = null
      })
    }
    const observer = new MutationObserver(() => {
      if (!last || last.isConnected) return
      last = null
      clearTimeout(timer)
      // Margen para los juegos que colocan el foco ellos mismos (hasta 100 ms).
      timer = setTimeout(() => {
        const active = document.activeElement
        if (active && active !== document.body) return
        const target = main!.querySelector<HTMLElement>('h2') ?? main!
        if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1')
        target.focus()
      }, 150)
    })
    main.addEventListener('focusin', onFocusIn)
    main.addEventListener('focusout', onFocusOut)
    observer.observe(main, { childList: true, subtree: true })
    return () => {
      clearTimeout(timer)
      observer.disconnect()
      main.removeEventListener('focusin', onFocusIn)
      main.removeEventListener('focusout', onFocusOut)
    }
  }, [])

  const shortcuts = [
    helpKey && { key: helpKey, label: t.help },
    rereadKey && { key: rereadKey, label: t.reread },
  ].filter((s) => !!s)

  return (
    <div className="min-h-screen flex flex-col">
      {/* La barra de atajos va dentro del <header> para que no quede fuera de
          toda región (axe: «region»). */}
      <header>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-6 py-4 border-b border-[#333]">
          <h1 className="text-xl font-bold text-[#ffd700]">{t.heading(title)}</h1>
          <div className="flex items-center gap-4">
            {/* Sin aria-live: cada juego dice la puntuación en sus propios
                anuncios y en su tecla de estado. Como región viva, «Puntos: N»
                sonaba suelto tras cada sala, salto o jugada, encima del
                mensaje del juego (revisado juego a juego el 2026-11-10). */}
            <span className="text-lg font-mono">
              {t.score}: <strong>{score}</strong>
            </span>
            <Link href={t.home} className="text-[#ffd700] underline hover:text-white text-sm">
              ← Lobby
            </Link>
          </div>
        </div>

        {shortcuts.length > 0 && (
          <div className="bg-[#111] px-6 py-2 text-sm text-[#888] border-b border-[#222]" role="note">
            {shortcuts.map((s, i) => (
              <span key={s.key}>
                {i > 0 && <>{' '}&nbsp;|&nbsp;{' '}</>}
                {t.key} <kbd className="bg-[#333] text-[#f0f0f0] px-1 rounded">{s.key.toUpperCase()}</kbd> = {s.label}
              </span>
            ))}
          </div>
        )}
      </header>

      <main ref={mainRef} id="main-content" className="flex-1 px-6 py-8 max-w-2xl mx-auto w-full">
        {children}
        <TouchControls />
      </main>

      <footer className="px-6 py-3 border-t border-[#333] flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
        <Button variant="ghost" size="sm" onClick={() => announcePolite(instructions)}>
          {t.listen}
        </Button>
        <VolumeControl />
      </footer>
    </div>
  )
}
