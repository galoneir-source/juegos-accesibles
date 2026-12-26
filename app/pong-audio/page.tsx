'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import GameShell from '@/components/games/GameShell'
import Button from '@/components/ui/Button'
import { announceAssertive, announcePolite } from '@/lib/announce'
import { audio } from '@/lib/audio'
import { saveScore } from '@/app/actions/scores'
import { useLang } from '@/lib/lang'
import { mutedNotice } from '@/lib/muted-notice'
import GameArea from '@/components/games/GameArea'

type Phase = 'idle' | 'playing' | 'won' | 'lost'

const W = 560
const H = 320
const PADDLE_H = 72
const PADDLE_W = 12
const BALL_R = 7
const PADDLE_MARGIN = 16
const WIN_SCORE = 7
const PLAYER_SPEED = 5
// Ball ping intervals in ms: faster when ball approaches player
const PING_APPROACHING = 210
const PING_AWAY = 480

interface Level {
  ballSpeed: number
  aiLerp: number   // lerp factor per frame: low = slow reaction, high = sharp tracking
  baseScore: number
}

const LEVELS: Level[] = [
  { ballSpeed: 3.5, aiLerp: 0.025, baseScore: 100 },
  { ballSpeed: 5.0, aiLerp: 0.06,  baseScore: 200 },
  { ballSpeed: 7.0, aiLerp: 0.12,  baseScore: 400 },
]

// Textos en español y en inglés: el mismo juego se sirve en las dos rutas.
const TEXT = {
  es: {
    title: 'Pong de Audio',
    instructions:
      'Pong de Audio. Controla la paleta izquierda con las flechas arriba y abajo, o las teclas W y S. ' +
      'Escucha el sonido de la pelota: el canal izquierdo o derecho indica su posición horizontal, ' +
      'y el tono agudo o grave indica si está arriba o abajo en la pantalla. ' +
      'Cuando la pelota se acerca a tu paleta, el ping suena con más frecuencia. ' +
      `Marca ${WIN_SCORE} puntos antes que el rival para ganar. ` +
      'Barra espaciadora: escuchar posición de la pelota ahora mismo. ' +
      'H: repetir estas instrucciones.',
    levels: ['Fácil', 'Medio', 'Difícil'],
    begin: (level: string) => `Pong ${level}. Marca ${WIN_SCORE} puntos para ganar. La pelota viene hacia ti.`,
    lostMsg: (you: number, rival: number) => `Fin del juego. Has perdido. Resultado final: tú ${you}, rival ${rival}.`,
    wonMsg: (you: number, rival: number, pts: number) =>
      `¡Has ganado! Resultado: tú ${you}, rival ${rival}. Puntuación: ${pts}.`,
    rivalPoint: (you: number, rival: number) => `Punto para el rival. ${you} – ${rival}.`,
    yourPoint: (you: number, rival: number) => `¡Punto tuyo! ${you} – ${rival}.`,
    state: (you: number, rival: number, coming: boolean) =>
      `Tú ${you}, rival ${rival}. Pelota ${coming ? 'viene hacia ti' : 'va hacia el rival'}.`,
    choose: 'Seleccionar dificultad',
    won: '¡Has ganado!',
    lost: '¡Has perdido!',
    result: 'Resultado:',
    finalScore: 'Puntuación',
    again: 'Jugar de nuevo',
    change: 'Cambiar dificultad',
    board: (you: number, rival: number) => `Marcador: tú ${you}, rival ${rival}`,
    you: 'Tú',
    rival: 'Rival',
    goal: 'meta',
    area: 'Pong de Audio, zona de juego. Flechas arriba y abajo para mover la paleta, Espacio para escuchar la pelota, R para el estado, H para las instrucciones.',
    hints: ['↑↓ / W S — mover paleta', 'Espacio — escuchar pelota', 'R — leer estado', 'H — instrucciones'],
    save: 'Guardar puntuación',
    saved: 'Guardado.',
    scoreSaved: 'Puntuación guardada.',
  },
  en: {
    title: 'Audio Pong',
    instructions:
      'Audio Pong. Move the left paddle with the Up and Down arrows, or with W and S. ' +
      'Listen to the ball: the left or right channel tells you its horizontal position, ' +
      'and a high or low pitch tells you whether it is near the top or the bottom of the screen. ' +
      'When the ball is coming towards your paddle, it pings more often. ' +
      `Score ${WIN_SCORE} points before your opponent to win. ` +
      'Space bar: hear where the ball is right now. ' +
      'R: read the score. ' +
      'H: repeat these instructions.',
    levels: ['Easy', 'Medium', 'Hard'],
    begin: (level: string) => `Pong, ${level}. Score ${WIN_SCORE} points to win. The ball is coming towards you.`,
    lostMsg: (you: number, rival: number) => `Game over. You lose. Final score: you ${you}, opponent ${rival}.`,
    wonMsg: (you: number, rival: number, pts: number) =>
      `You win! Final score: you ${you}, opponent ${rival}. Points: ${pts}.`,
    rivalPoint: (you: number, rival: number) => `Point to your opponent. ${you} – ${rival}.`,
    yourPoint: (you: number, rival: number) => `Your point! ${you} – ${rival}.`,
    state: (you: number, rival: number, coming: boolean) =>
      `You ${you}, opponent ${rival}. The ball is ${coming ? 'coming towards you' : 'going towards your opponent'}.`,
    choose: 'Choose a difficulty',
    won: 'You win!',
    lost: 'You lose!',
    result: 'Final score:',
    finalScore: 'Points',
    again: 'Play again',
    change: 'Change difficulty',
    board: (you: number, rival: number) => `Score: you ${you}, opponent ${rival}`,
    you: 'You',
    rival: 'Opponent',
    goal: 'first to',
    area: 'Audio Pong, game area. Up and Down arrows to move the paddle, Space to hear the ball, R for status, H for instructions.',
    hints: ['↑↓ / W S — move paddle', 'Space — hear ball', 'R — read status', 'H — instructions'],
    save: 'Save score',
    saved: 'Saved.',
    scoreSaved: 'Score saved.',
  },
}

export default function PongAudioPage() {
  const lang = useLang()
  const t = TEXT[lang]
  const [phase, setPhase] = useState<Phase>('idle')
  const [levelIdx, setLevelIdx] = useState(0)
  const [playerScore, setPlayerScore] = useState(0)
  const [aiScore, setAiScore] = useState(0)
  const [finalScore, setFinalScore] = useState(0)
  const [saved, setSaved] = useState(false)
  const [saveError, setSaveError] = useState('')

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rafRef = useRef(0)
  const lastPingRef = useRef(0)
  const paddleAtEdgeRef = useRef<'top' | 'bottom' | null>(null)
  const lastPaddlePingRef = useRef(0)

  // All mutable game state lives in refs so the rAF loop never closes over stale values
  const ballRef = useRef({ x: W / 2, y: H / 2, vx: 0, vy: 0 })
  const playerYRef = useRef(H / 2)
  const aiYRef = useRef(H / 2)
  const playerScoreRef = useRef(0)
  const aiScoreRef = useRef(0)
  const phaseRef = useRef<Phase>('idle')
  const levelIdxRef = useRef(0)
  const maxSpeedRef = useRef(3.5)
  const keysRef = useRef({ up: false, down: false })

  const syncPhase = useCallback((p: Phase) => {
    phaseRef.current = p
    setPhase(p)
  }, [])

  // El bucle se reprograma a través de un ref: un useCallback no puede referenciarse a sí mismo.
  const tickRef = useRef<FrameRequestCallback>(() => {})

  const tick = useCallback(() => {
    if (phaseRef.current !== 'playing') return

    const lv = LEVELS[levelIdxRef.current]
    const ball = ballRef.current

    function resetBall(serveTowardPlayer: boolean) {
      const speed = lv.ballSpeed
      const angleAbs = Math.PI / 9 + Math.random() * (Math.PI / 12)  // 20–35 deg
      const vertSign = Math.random() < 0.5 ? 1 : -1
      const horizDir = serveTowardPlayer ? -1 : 1
      ballRef.current = {
        x: W / 2,
        y: H / 2,
        vx: horizDir * speed * Math.cos(angleAbs),
        vy: vertSign * speed * Math.sin(angleAbs),
      }
      maxSpeedRef.current = speed
    }

    // ── Move player paddle ────────────────────────────────────────────────────
    if (keysRef.current.up) {
      const newY = Math.max(PADDLE_H / 2, playerYRef.current - PLAYER_SPEED)
      playerYRef.current = newY
      if (newY === PADDLE_H / 2 && paddleAtEdgeRef.current !== 'top') {
        audio.pongEdge(true)
        paddleAtEdgeRef.current = 'top'
      } else if (newY > PADDLE_H / 2) {
        paddleAtEdgeRef.current = null
      }
    }
    if (keysRef.current.down) {
      const newY = Math.min(H - PADDLE_H / 2, playerYRef.current + PLAYER_SPEED)
      playerYRef.current = newY
      if (newY === H - PADDLE_H / 2 && paddleAtEdgeRef.current !== 'bottom') {
        audio.pongEdge(false)
        paddleAtEdgeRef.current = 'bottom'
      } else if (newY < H - PADDLE_H / 2) {
        paddleAtEdgeRef.current = null
      }
    }

    // Tono de posición de paleta: suena cada 80 ms mientras el jugador se mueve
    if (keysRef.current.up || keysRef.current.down) {
      const now = performance.now()
      if (now - lastPaddlePingRef.current >= 80) {
        const height = (playerYRef.current - PADDLE_H / 2) / (H - PADDLE_H) // 0 = arriba, 1 = abajo
        const freq = 800 - height * 600  // 800 Hz (arriba) → 200 Hz (abajo)
        audio.pongPaddlePos(freq)
        lastPaddlePingRef.current = now
      }
    }

    // ── Move ball ─────────────────────────────────────────────────────────────
    ball.x += ball.vx
    ball.y += ball.vy

    // Top/bottom walls
    if (ball.y - BALL_R <= 0) {
      ball.y = BALL_R
      ball.vy = Math.abs(ball.vy)
      audio.pongWall()
    } else if (ball.y + BALL_R >= H) {
      ball.y = H - BALL_R
      ball.vy = -Math.abs(ball.vy)
      audio.pongWall()
    }

    // ── Paddle collisions ─────────────────────────────────────────────────────
    const playerRight = PADDLE_MARGIN + PADDLE_W
    if (ball.vx < 0 && ball.x - BALL_R <= playerRight && ball.x >= PADDLE_MARGIN - 2) {
      const pY = playerYRef.current
      if (ball.y >= pY - PADDLE_H / 2 - BALL_R && ball.y <= pY + PADDLE_H / 2 + BALL_R) {
        const offset = Math.max(-1, Math.min(1, (ball.y - pY) / (PADDLE_H / 2)))
        const speed = Math.min(Math.hypot(ball.vx, ball.vy) * 1.04, maxSpeedRef.current * 1.5)
        const angle = offset * (Math.PI / 3)
        ball.vx = speed * Math.cos(angle)
        ball.vy = speed * Math.sin(angle)
        ball.x = playerRight + BALL_R
        audio.pongPaddle(true)
      }
    }

    const aiLeft = W - PADDLE_MARGIN - PADDLE_W
    if (ball.vx > 0 && ball.x + BALL_R >= aiLeft && ball.x <= W - PADDLE_MARGIN + 2) {
      const aY = aiYRef.current
      if (ball.y >= aY - PADDLE_H / 2 - BALL_R && ball.y <= aY + PADDLE_H / 2 + BALL_R) {
        const offset = Math.max(-1, Math.min(1, (ball.y - aY) / (PADDLE_H / 2)))
        const speed = Math.min(Math.hypot(ball.vx, ball.vy) * 1.04, maxSpeedRef.current * 1.5)
        const angle = offset * (Math.PI / 3)
        ball.vx = -speed * Math.cos(angle)
        ball.vy = speed * Math.sin(angle)
        ball.x = aiLeft - BALL_R
        audio.pongPaddle(false)
      }
    }

    // ── Scoring ───────────────────────────────────────────────────────────────
    if (ball.x + BALL_R < 0) {
      // AI scores
      const ns = aiScoreRef.current + 1
      aiScoreRef.current = ns
      setAiScore(ns)
      if (ns >= WIN_SCORE) {
        syncPhase('lost')
        audio.gameOver()
        announceAssertive(t.lostMsg(playerScoreRef.current, ns))
        return
      }
      audio.incorrect()
      announceAssertive(t.rivalPoint(playerScoreRef.current, ns))
      resetBall(false)
    } else if (ball.x - BALL_R > W) {
      // Player scores
      const ns = playerScoreRef.current + 1
      playerScoreRef.current = ns
      setPlayerScore(ns)
      if (ns >= WIN_SCORE) {
        const pts = lv.baseScore + Math.max(0, ns - aiScoreRef.current) * 30
        setFinalScore(pts)
        syncPhase('won')
        audio.correct()
        announceAssertive(t.wonMsg(ns, aiScoreRef.current, pts))
        return
      }
      audio.correct()
      announceAssertive(t.yourPoint(ns, aiScoreRef.current))
      resetBall(true)
    }

    // ── AI movement (lerp toward ball) ────────────────────────────────────────
    aiYRef.current += (ballRef.current.y - aiYRef.current) * lv.aiLerp
    aiYRef.current = Math.max(PADDLE_H / 2, Math.min(H - PADDLE_H / 2, aiYRef.current))

    // ── Ball position ping ────────────────────────────────────────────────────
    const now = performance.now()
    const approaching = ballRef.current.vx < 0
    const pingInterval = approaching ? PING_APPROACHING : PING_AWAY
    if (now - lastPingRef.current >= pingInterval) {
      const b = ballRef.current
      const pan = (b.x / W) * 2 - 1
      const freqY = 750 - (b.y / H) * 450  // top = 750 Hz, bottom = 300 Hz
      audio.pongBall(pan, freqY)
      lastPingRef.current = now
    }

    // ── Draw canvas (visual aid, aria-hidden) ─────────────────────────────────
    const canvas = canvasRef.current
    if (canvas) {
      const ctx = canvas.getContext('2d')!
      const b = ballRef.current
      const pY = playerYRef.current
      const aY = aiYRef.current

      ctx.fillStyle = '#0a0a0a'
      ctx.fillRect(0, 0, W, H)

      ctx.setLineDash([6, 8])
      ctx.strokeStyle = '#2a2a2a'
      ctx.lineWidth = 2
      ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.stroke()
      ctx.setLineDash([])

      ctx.font = 'bold 26px monospace'
      ctx.textAlign = 'center'
      ctx.fillStyle = '#ffd700'
      ctx.fillText(`${playerScoreRef.current}`, W / 2 - 55, 34)
      ctx.fillStyle = '#ef4444'
      ctx.fillText(`${aiScoreRef.current}`, W / 2 + 55, 34)

      ctx.fillStyle = '#ffd700'
      ctx.fillRect(PADDLE_MARGIN, pY - PADDLE_H / 2, PADDLE_W, PADDLE_H)

      ctx.fillStyle = '#ef4444'
      ctx.fillRect(W - PADDLE_MARGIN - PADDLE_W, aY - PADDLE_H / 2, PADDLE_W, PADDLE_H)

      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2)
      ctx.fill()
    }

    rafRef.current = requestAnimationFrame(tickRef.current)
  }, [syncPhase, t])

  useEffect(() => { tickRef.current = tick }, [tick])

  function startGame(lIdx: number) {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    const lv = LEVELS[lIdx]
    levelIdxRef.current = lIdx
    playerScoreRef.current = 0
    aiScoreRef.current = 0
    playerYRef.current = H / 2
    aiYRef.current = H / 2
    maxSpeedRef.current = lv.ballSpeed
    keysRef.current = { up: false, down: false }
    paddleAtEdgeRef.current = null
    lastPaddlePingRef.current = 0

    // startGame solo se ejecuta desde onClick, nunca durante el render.
    // eslint-disable-next-line react-hooks/purity
    const angleAbs = Math.PI / 9 + Math.random() * (Math.PI / 12)
    // eslint-disable-next-line react-hooks/purity
    const vertSign = Math.random() < 0.5 ? 1 : -1
    ballRef.current = {
      x: W / 2, y: H / 2,
      vx: -lv.ballSpeed * Math.cos(angleAbs),
      vy: vertSign * lv.ballSpeed * Math.sin(angleAbs),
    }

    setLevelIdx(lIdx)
    setPlayerScore(0)
    setAiScore(0)
    setFinalScore(0)
    setSaved(false)
    setSaveError('')
    syncPhase('playing')
    audio.start()
    // startGame solo se ejecuta desde onClick, nunca durante el render.
    // eslint-disable-next-line react-hooks/purity
    lastPingRef.current = performance.now()
    announcePolite(mutedNotice(lang) + t.begin(t.levels[lIdx]))
    rafRef.current = requestAnimationFrame(tick)
  }

  // Cleanup rAF on unmount
  useEffect(() => {
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current) }
  }, [])

  // Keyboard controls while playing
  useEffect(() => {
    if (phase !== 'playing') return

    function onKey(e: KeyboardEvent) {
      const down = e.type === 'keydown'
      switch (e.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
          e.preventDefault()
          keysRef.current.up = down
          break
        case 'ArrowDown':
        case 's':
        case 'S':
          e.preventDefault()
          keysRef.current.down = down
          break
        case ' ':
          if (!down) break
          e.preventDefault()
          {
            const b = ballRef.current
            const pan = (b.x / W) * 2 - 1
            const freqY = 750 - (b.y / H) * 450
            audio.pongBall(pan, freqY)
            lastPingRef.current = performance.now()
          }
          break
        case 'h':
        case 'H':
          if (!down) break
          announcePolite(t.instructions)
          break
        case 'r':
        case 'R':
          if (!down) break
          announcePolite(t.state(playerScoreRef.current, aiScoreRef.current, ballRef.current.vx < 0))
          break
      }
    }

    window.addEventListener('keydown', onKey)
    window.addEventListener('keyup', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keyup', onKey)
    }
  }, [phase, t])

  async function handleSave() {
    const result = await saveScore('pong', finalScore, lang)
    if (result?.error) {
      setSaveError(result.error)
      announceAssertive(result.error)
    } else {
      setSaved(true)
      announcePolite(t.scoreSaved)
    }
  }

  // ── Idle screen ───────────────────────────────────────────────────────────────
  if (phase === 'idle') {
    return (
      <GameShell title={t.title} instructions={t.instructions} score={0}>
        <div className="space-y-6">
          <h2 className="text-xl text-[#ffd700]">{t.title}</h2>
          <p className="text-[#888] text-sm leading-relaxed">{t.instructions}</p>
          <div className="space-y-3" role="group" aria-label={t.choose}>
            {LEVELS.map((_, i) => (
              <Button key={i} size="lg" onClick={() => startGame(i)} className="w-full text-left">
                {t.levels[i]}
              </Button>
            ))}
          </div>
        </div>
      </GameShell>
    )
  }

  // ── End screen ────────────────────────────────────────────────────────────────
  if (phase === 'won' || phase === 'lost') {
    return (
      <GameShell title={t.title} instructions={t.instructions} score={finalScore}>
        <div className="text-center space-y-6">
          <h2
            className="text-2xl font-bold"
            style={{ color: phase === 'won' ? '#22c55e' : '#ef4444' }}
          >
            {phase === 'won' ? t.won : t.lost}
          </h2>

          <p className="text-xl font-mono" aria-live="polite">
            {t.result}{' '}
            <span className="text-[#ffd700]">{playerScore}</span>
            {' – '}
            <span className="text-[#ef4444]">{aiScore}</span>
          </p>

          {phase === 'won' && (
            <>
              <p className="text-3xl font-mono font-bold" aria-live="polite">
                {t.finalScore}: {finalScore}
              </p>
              {!saved ? (
                <>
                  <Button onClick={handleSave}>{t.save}</Button>
                  {saveError && (
                    <p role="alert" className="text-[#ef4444] text-sm">{saveError}</p>
                  )}
                </>
              ) : (
                <p role="status" className="text-[#22c55e]">{t.saved}</p>
              )}
            </>
          )}

          <div className="flex flex-col gap-3 items-center">
            <Button onClick={() => startGame(levelIdx)}>
              {t.again} ({t.levels[levelIdx]})
            </Button>
            <Button variant="secondary" onClick={() => syncPhase('idle')}>
              {t.change}
            </Button>
          </div>
        </div>
      </GameShell>
    )
  }

  // ── Playing screen ────────────────────────────────────────────────────────────
  return (
    <GameShell title={t.title} instructions={t.instructions} score={0} disableKeyShortcuts>
      <div className="space-y-4">
        <div
          className="flex justify-between text-lg font-mono"
          aria-live="polite"
        >
          <span className="sr-only">{t.board(playerScore, aiScore)}</span>
          <span className="text-[#ffd700]" aria-hidden="true">
            {t.you}: <strong>{playerScore}</strong>
          </span>
          <span className="text-[#999] text-sm self-center" aria-hidden="true">— {t.goal}: {WIN_SCORE} —</span>
          <span className="text-[#ef4444]" aria-hidden="true">
            {t.rival}: <strong>{aiScore}</strong>
          </span>
        </div>

        <GameArea label={t.area} className="space-y-3">
          <canvas
            ref={canvasRef}
            width={W}
            height={H}
            aria-hidden="true"
            className="w-full max-w-[560px] border border-[#333] rounded block mx-auto bg-[#0a0a0a]"
          />

          <p className="text-xs text-[#999] text-center">
            {t.hints.join('\u00a0 | \u00a0')}
          </p>
        </GameArea>
      </div>
    </GameShell>
  )
}
