'use client'

import { useState, useEffect, useRef } from 'react'
import GameShell from '@/components/games/GameShell'
import Button from '@/components/ui/Button'
import { announceAssertive, announcePolite } from '@/lib/announce'
import { audio } from '@/lib/audio'
import { saveScore } from '@/app/actions/scores'
import { useLang } from '@/lib/lang'
import { mutedNotice } from '@/lib/muted-notice'
import ToneAnnounceOption from '@/components/games/ToneAnnounceOption'
import { getAnnounceTones } from '@/lib/tone-announce'
import GameArea from '@/components/games/GameArea'

const INITIAL_LENGTH = 3
const MAX_LENGTH = 8

// Textos en español y en inglés: el mismo juego se sirve en las dos rutas.
const TEXT = {
  es: {
    title: 'Memory de Sonidos',
    instructions: 'Memory de Sonidos. Escucharás una secuencia de tonos. Luego debes repetirla en el mismo orden usando los botones numerados del 1 al 8, o presionando esas teclas en el teclado. Cada ronda añade un tono más. Tecla H repite instrucciones. Tecla R relee el nivel y la puntuación.',
    notes: ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si', 'Do alto'],
    listen: 'Escucha la secuencia.',
    repeat: 'Ahora repite la secuencia. Usa los botones 1 al 8 o las teclas 1 al 8.',
    wrong: (notes: string) => `Incorrecto. La secuencia era: ${notes}.`,
    allDone: (pts: number) => `¡Completaste todos los niveles! +${pts} puntos.`,
    nextLevel: (pts: number, level: number) => `¡Correcto! +${pts} puntos. Nivel ${level}. Escucha la nueva secuencia.`,
    progressSo: (done: number, total: number) => ` Llevas ${done} de ${total} tonos.`,
    state: (level: number, length: number, progress: string, score: number) =>
      `Nivel ${level}: secuencia de ${length} tonos.${progress} Puntos: ${score}.`,
    start: 'Comenzar',
    won: '¡Ganaste!',
    lost: '¡Fin del juego!',
    finalScore: 'Puntuación',
    reached: (level: number) => `Llegaste al nivel ${level}`,
    again: 'Jugar de nuevo',
    levelLine: (level: number) => `Nivel ${level} — secuencia de ${level} tonos`,
    listening: '🔊 Escuchando…',
    yourTurn: '⌨️ Tu turno',
    area: 'Memory de Sonidos, zona de juego. Teclas del 1 al 8 para repetir los tonos, R para el estado, H para las instrucciones.',
    group: 'Tonos musicales',
    tone: (n: number, note: string) => `Tono ${n}: ${note}`,
    progress: 'Progreso',
    preparing: 'Preparando siguiente ronda…',
    save: 'Guardar puntuación',
    saved: 'Guardado.',
    scoreSaved: 'Puntuación guardada.',
  },
  en: {
    title: 'Sound Memory',
    instructions: 'Sound Memory. You will hear a sequence of notes. Then repeat it in the same order with the buttons numbered 1 to 8, or with those keys on your keyboard. Each round adds one more note. H repeats these instructions. R reads the level and the score.',
    notes: ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'High C'],
    listen: 'Listen to the sequence.',
    repeat: 'Now repeat the sequence. Use buttons 1 to 8 or keys 1 to 8.',
    wrong: (notes: string) => `Wrong. The sequence was: ${notes}.`,
    allDone: (pts: number) => `You completed every level! +${pts} points.`,
    nextLevel: (pts: number, level: number) => `Correct! +${pts} points. Level ${level}. Listen to the new sequence.`,
    progressSo: (done: number, total: number) => ` You have played ${done} of ${total} notes.`,
    state: (level: number, length: number, progress: string, score: number) =>
      `Level ${level}: sequence of ${length} notes.${progress} Score: ${score}.`,
    start: 'Start',
    won: 'You win!',
    lost: 'Game over!',
    finalScore: 'Score',
    reached: (level: number) => `You reached level ${level}`,
    again: 'Play again',
    levelLine: (level: number) => `Level ${level} — sequence of ${level} notes`,
    listening: '🔊 Listening…',
    yourTurn: '⌨️ Your turn',
    area: 'Sound Memory, game area. Keys 1 to 8 to repeat the notes, R for status, H for instructions.',
    group: 'Musical notes',
    tone: (n: number, note: string) => `Note ${n}: ${note}`,
    progress: 'Progress',
    preparing: 'Preparing the next round…',
    save: 'Save score',
    saved: 'Saved.',
    scoreSaved: 'Score saved.',
  },
}

type Phase = 'idle' | 'playing' | 'waiting' | 'input' | 'win' | 'lose'

export default function MemorySonidosPage() {
  const lang = useLang()
  const t = TEXT[lang]
  const [phase, setPhase] = useState<Phase>('idle')
  const [sequence, setSequence] = useState<number[]>([])
  const [inputSeq, setInputSeq] = useState<number[]>([])
  const [score, setScore] = useState(0)
  const [level, setLevel] = useState(INITIAL_LENGTH)
  const [saved, setSaved] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [activeBtn, setActiveBtn] = useState<number | null>(null)
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  function generateSequence(len: number) {
    return Array.from({ length: len }, () => Math.floor(Math.random() * 8))
  }

  async function playSequence(seq: number[], notice = '') {
    setPhase('playing')
    // Sin anuncios, un poco más de margen para que el aviso acabe antes del primer tono.
    // En silencio, más: la primera nota no debe cortar `notice`.
    const announceTones = getAnnounceTones()
    announcePolite(notice + t.listen)
    for (let i = 0; i < seq.length; i++) {
      await new Promise(r => setTimeout(r, i > 0 ? 700 : notice ? 3500 : announceTones ? 800 : 1500))
      setActiveBtn(seq[i])
      audio.memoryTone(seq[i])
      if (announceTones) announcePolite(`${t.notes[seq[i]]}.`)
      await new Promise(r => setTimeout(r, 500))
      setActiveBtn(null)
    }
    await new Promise(r => setTimeout(r, 600))
    setPhase('input')
    announcePolite(t.repeat)
  }

  function startGame() {
    const seq = generateSequence(INITIAL_LENGTH)
    setSequence(seq)
    setInputSeq([])
    setLevel(INITIAL_LENGTH)
    setScore(0)
    setSaved(false)
    setSaveError('')
    playSequence(seq, mutedNotice(lang))
  }

  function pressSound(idx: number) {
    if (phase !== 'input') return
    audio.memoryTone(idx)
    setActiveBtn(idx)
    timeoutRef.current = setTimeout(() => setActiveBtn(null), 300)

    const next = [...inputSeq, idx]
    setInputSeq(next)

    if (next[next.length - 1] !== sequence[next.length - 1]) {
      audio.gameOver()
      setPhase('lose')
      announceAssertive(t.wrong(sequence.map(i => t.notes[i]).join(', ')))
      return
    }

    if (next.length === sequence.length) {
      const pts = level * 10
      setScore(s => s + pts)
      audio.correct()
      if (level >= MAX_LENGTH) {
        setPhase('win')
        announceAssertive(t.allDone(pts))
      } else {
        const newLevel = level + 1
        setLevel(newLevel)
        const newSeq = [...sequence, Math.floor(Math.random() * 8)]
        setSequence(newSeq)
        setInputSeq([])
        // Hasta que suene la secuencia no se aceptan notas: un fallo en esta pausa
        // terminaba la partida y la ronda siguiente empezaba igualmente.
        setPhase('waiting')
        announcePolite(t.nextLevel(pts, newLevel))
        setTimeout(() => playSequence(newSeq), 1500)
      }
    }
  }

  useEffect(() => {
    if (phase !== 'input') return
    function handleKey(e: KeyboardEvent) {
      const n = parseInt(e.key) - 1
      if (n >= 0 && n <= 7) pressSound(n)
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [phase, inputSeq, sequence]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => { if (timeoutRef.current) clearTimeout(timeoutRef.current) }, [])

  function readState() {
    const progress = phase === 'input' ? t.progressSo(inputSeq.length, sequence.length) : ''
    announcePolite(t.state(level, sequence.length, progress, score))
  }

  async function handleSave() {
    const result = await saveScore('memory', score, lang)
    if (result?.error) {
      setSaveError(result.error)
      announceAssertive(result.error)
    } else {
      setSaved(true)
      announcePolite(t.scoreSaved)
    }
  }

  if (phase === 'idle') {
    return (
      <GameShell title={t.title} instructions={t.instructions} score={0}>
        <div className="text-center space-y-6">
          <h2 className="text-xl text-[#ffd700]">{t.title}</h2>
          <p className="text-[#888]">{t.instructions}</p>
          <Button size="lg" onClick={startGame}>{t.start}</Button>
          <ToneAnnounceOption />
        </div>
      </GameShell>
    )
  }

  const isEnd = phase === 'win' || phase === 'lose'

  if (isEnd) {
    return (
      <GameShell title={t.title} instructions={t.instructions} score={score}>
        <div className="text-center space-y-6">
          <h2 className="text-2xl" style={{ color: phase === 'win' ? '#22c55e' : '#ef4444' }}>
            {phase === 'win' ? t.won : t.lost}
          </h2>
          <p className="text-3xl font-mono font-bold" aria-live="polite">{t.finalScore}: {score}</p>
          <p className="text-[#888]">{t.reached(level)}</p>
          {!saved ? (
            <>
              <Button onClick={handleSave}>{t.save}</Button>
              {saveError && <p role="alert" className="text-[#ef4444] text-sm">{saveError}</p>}
            </>
          ) : (
            <p role="status" className="text-[#22c55e]">{t.saved}</p>
          )}
          <Button variant="secondary" onClick={startGame}>{t.again}</Button>
          <ToneAnnounceOption />
        </div>
      </GameShell>
    )
  }

  return (
    <GameShell title={t.title} instructions={t.instructions} score={score} onReread={readState}>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <p className="text-sm text-[#888]">{t.levelLine(level)}</p>
          <p aria-live="polite" className="text-sm font-medium">
            {phase === 'playing' ? t.listening : phase === 'input' ? t.yourTurn : ''}
          </p>
        </div>

        <GameArea label={t.area}>
          <div className="grid grid-cols-4 gap-3" role="group" aria-label={t.group}>
            {t.notes.map((name, i) => (
              <Button
                key={i}
                variant="secondary"
                size="lg"
                disabled={phase !== 'input'}
                onClick={() => pressSound(i)}
                aria-label={t.tone(i + 1, name)}
                className={`flex flex-col items-center gap-1 h-20 ${activeBtn === i ? '!bg-[#ffd700] !text-black !border-[#ffd700]' : ''}`}
              >
                <span className="text-2xl font-bold text-[#ffd700]">{i + 1}</span>{' '}
                <span className="text-xs">{name}</span>
              </Button>
            ))}
          </div>
        </GameArea>

        {phase === 'input' && (
          <div>
            <p className="text-sm text-[#888] mb-1">{t.progress}: {inputSeq.length} / {sequence.length}</p>
            <div className="flex gap-2 flex-wrap">
              {inputSeq.map((s, i) => (
                <span key={i} className="px-2 py-1 bg-[#ffd700] text-black text-sm rounded font-bold">{t.notes[s]}</span>
              ))}
            </div>
          </div>
        )}

        {phase === 'waiting' && (
          <p className="text-center text-[#888]">{t.preparing}</p>
        )}
      </div>
    </GameShell>
  )
}
