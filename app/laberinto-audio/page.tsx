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

// Cell walls: true = wall exists
type Cell = { n: boolean; e: boolean; s: boolean; w: boolean }
type Grid = Cell[][]
type Phase = 'idle' | 'playing' | 'won' | 'lost'
type Dir = 'n' | 'e' | 's' | 'w'

interface Level {
  cols: number
  rows: number
  maxSteps: number
  baseScore: number
  stepPenalty: number
}

const LEVELS: Level[] = [
  { cols: 7,  rows: 7,  maxSteps: 80,  baseScore: 500,  stepPenalty: 4 },
  { cols: 11, rows: 11, maxSteps: 200, baseScore: 1000, stepPenalty: 4 },
  { cols: 15, rows: 15, maxSteps: 400, baseScore: 2000, stepPenalty: 4 },
]

const CANVAS_SIZE = 420

const DIR_DELTA: Record<Dir, [number, number]> = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] }
const DIR_OPP: Record<Dir, Dir> = { n: 's', s: 'n', e: 'w', w: 'e' }

// Textos en español y en inglés: el mismo juego se sirve en las dos rutas.
const TEXT = {
  es: {
    title: 'Laberinto de Audio',
    instructions:
      'Laberinto de Audio. Estás en la esquina superior izquierda. La salida está en la esquina inferior derecha. ' +
      'Teclas de flecha o W A S D para moverte. ' +
      'Barra espaciadora: brújula de audio, indica dirección y distancia a la salida. ' +
      'R: releer posición actual y salidas disponibles. ' +
      'H: repetir estas instrucciones. ' +
      'La brújula suena más aguda cuando estás cerca de la salida. ' +
      'El canal izquierdo o derecho indica si la salida está a tu izquierda o derecha. ' +
      'Cada 5 segundos escucharás un pulso automático de la brújula.',
    levels: ['Fácil', 'Medio', 'Difícil'],
    dirs: { n: 'norte', e: 'este', s: 'sur', w: 'oeste' },
    exits: (list: string) => (list ? `Salidas: ${list}` : 'Sin salidas'),
    position: (x: number, cols: number, y: number, rows: number, exits: string, dist: number) =>
      `Columna ${x} de ${cols}, fila ${y} de ${rows}. ${exits}. ` +
      (dist === 0 ? '¡Estás en la salida!' : `Distancia a la salida: ${dist}.`),
    begin: (level: string, cols: number, rows: number, position: string, max: number) =>
      `Laberinto ${level}, ${cols} por ${rows}. ${position} Máximo ${max} pasos. Pulsa H para instrucciones completas.`,
    wall: (dir: string) => `Pared al ${dir}.`,
    found: (steps: number, score: number) => `¡Salida encontrada! Pasos: ${steps}. Puntuación: ${score}.`,
    outOfSteps: (steps: number) => `Pasos agotados. Fin del laberinto. Usaste ${steps} pasos.`,
    compass: 'Brújula de audio.',
    choose: 'Seleccionar dificultad',
    option: (level: string, cols: number, rows: number, max: number) =>
      `${level} — laberinto ${cols}×${rows}, máximo ${max} pasos`,
    won: '¡Salida encontrada!',
    lost: '¡Pasos agotados!',
    finalScore: 'Puntuación',
    used: (steps: number, max: number) => `Pasos usados: ${steps} de ${max}`,
    failed: (max: number) => `Agotaste los ${max} pasos sin encontrar la salida.`,
    again: 'Jugar de nuevo',
    change: 'Cambiar dificultad',
    level: 'Nivel',
    remaining: 'Pasos restantes',
    area: 'Laberinto de Audio, zona de juego. Flechas para moverte, Espacio para la brújula, R para releer la posición.',
    hints: ['Flechas / WASD — moverse', 'Espacio — brújula', 'R — releer posición'],
    save: 'Guardar puntuación',
    saved: 'Guardado.',
    scoreSaved: 'Puntuación guardada.',
  },
  en: {
    title: 'Audio Maze',
    instructions:
      'Audio Maze. You start in the top left corner. The exit is in the bottom right corner. ' +
      'Arrow keys or W A S D to move. ' +
      'Space bar: audio compass, which tells you the direction and distance of the exit. ' +
      'R: read your current position and the open directions. ' +
      'H: repeat these instructions. ' +
      'The compass gets higher in pitch as you get closer to the exit. ' +
      'The left or right channel tells you whether the exit is to your left or right. ' +
      'The compass also plays by itself every 5 seconds.',
    levels: ['Easy', 'Medium', 'Hard'],
    dirs: { n: 'north', e: 'east', s: 'south', w: 'west' },
    exits: (list: string) => (list ? `Open: ${list}` : 'No way out'),
    position: (x: number, cols: number, y: number, rows: number, exits: string, dist: number) =>
      `Column ${x} of ${cols}, row ${y} of ${rows}. ${exits}. ` +
      (dist === 0 ? 'You are at the exit!' : `Distance to the exit: ${dist}.`),
    begin: (level: string, cols: number, rows: number, position: string, max: number) =>
      `${level} maze, ${cols} by ${rows}. ${position} Maximum ${max} steps. Press H for full instructions.`,
    wall: (dir: string) => `Wall to the ${dir}.`,
    found: (steps: number, score: number) => `You found the exit! Steps: ${steps}. Score: ${score}.`,
    outOfSteps: (steps: number) => `Out of steps. Game over. You used ${steps} steps.`,
    compass: 'Audio compass.',
    choose: 'Choose a difficulty',
    option: (level: string, cols: number, rows: number, max: number) =>
      `${level} — ${cols}×${rows} maze, maximum ${max} steps`,
    won: 'You found the exit!',
    lost: 'Out of steps!',
    finalScore: 'Score',
    used: (steps: number, max: number) => `Steps used: ${steps} of ${max}`,
    failed: (max: number) => `You used all ${max} steps without finding the exit.`,
    again: 'Play again',
    change: 'Change difficulty',
    level: 'Level',
    remaining: 'Steps left',
    area: 'Audio Maze, game area. Arrow keys to move, Space for the compass, R to read your position.',
    hints: ['Arrows / WASD — move', 'Space — compass', 'R — read position'],
    save: 'Save score',
    saved: 'Saved.',
    scoreSaved: 'Score saved.',
  },
}
type Text = (typeof TEXT)['es']

// ─── Maze generation ──────────────────────────────────────────────────────────

function generateMaze(cols: number, rows: number): Grid {
  const grid: Grid = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ({ n: true, e: true, s: true, w: true }))
  )
  const visited = Array.from({ length: rows }, () => new Array(cols).fill(false))

  function carve(x: number, y: number) {
    visited[y][x] = true
    const dirs: Dir[] = ['n', 'e', 's', 'w']
    dirs.sort(() => Math.random() - 0.5)
    for (const dir of dirs) {
      const [dx, dy] = DIR_DELTA[dir]
      const nx = x + dx, ny = y + dy
      if (nx >= 0 && nx < cols && ny >= 0 && ny < rows && !visited[ny][nx]) {
        grid[y][x][dir] = false
        grid[ny][nx][DIR_OPP[dir]] = false
        carve(nx, ny)
      }
    }
  }

  carve(0, 0)
  return grid
}

// ─── Canvas rendering ─────────────────────────────────────────────────────────

function drawMaze(
  canvas: HTMLCanvasElement,
  grid: Grid,
  pos: { x: number; y: number },
  cols: number,
  rows: number
) {
  const ctx = canvas.getContext('2d')!
  const cw = CANVAS_SIZE / cols
  const ch = CANVAS_SIZE / rows

  ctx.fillStyle = '#0a0a0a'
  ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE)

  // Goal cell background
  ctx.fillStyle = '#052e16'
  ctx.fillRect((cols - 1) * cw, (rows - 1) * ch, cw, ch)

  // Draw walls
  ctx.strokeStyle = '#ffd700'
  ctx.lineWidth = 1.5

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const cell = grid[y][x]
      const px = x * cw
      const py = y * ch
      ctx.beginPath()
      if (cell.n) { ctx.moveTo(px, py);      ctx.lineTo(px + cw, py) }
      if (cell.s) { ctx.moveTo(px, py + ch); ctx.lineTo(px + cw, py + ch) }
      if (cell.w) { ctx.moveTo(px, py);      ctx.lineTo(px, py + ch) }
      if (cell.e) { ctx.moveTo(px + cw, py); ctx.lineTo(px + cw, py + ch) }
      ctx.stroke()
    }
  }

  // Goal marker (green circle)
  const goalX = (cols - 1) * cw + cw / 2
  const goalY = (rows - 1) * ch + ch / 2
  ctx.fillStyle = '#22c55e'
  ctx.beginPath()
  ctx.arc(goalX, goalY, Math.min(cw, ch) * 0.28, 0, Math.PI * 2)
  ctx.fill()

  // Player (gold circle)
  ctx.fillStyle = '#ffd700'
  ctx.beginPath()
  ctx.arc(pos.x * cw + cw / 2, pos.y * ch + ch / 2, Math.min(cw, ch) * 0.32, 0, Math.PI * 2)
  ctx.fill()
}

// ─── Audio helpers ────────────────────────────────────────────────────────────

function calcCompass(x: number, y: number, lv: Level): { pan: number; freq: number } {
  const dx = (lv.cols - 1) - x
  const dy = (lv.rows - 1) - y
  const maxDist = (lv.cols - 1) + (lv.rows - 1)
  const dist = Math.abs(dx) + Math.abs(dy)
  const distRatio = 1 - dist / maxDist        // 0 = far, 1 = near
  const freq = 200 + distRatio * 700          // 200 Hz (far) → 900 Hz (near)
  const pan = dx / Math.max(lv.cols - 1, 1)  // −1 (goal left) → +1 (goal right)
  return { pan, freq }
}

// ─── Component ────────────────────────────────────────────────────────────────

interface GameState {
  pos: { x: number; y: number }
  steps: number
  levelIdx: number
  grid: Grid | null
  phase: Phase
}

function getExitList(cell: Cell, t: Text): string {
  return t.exits((['n', 'e', 's', 'w'] as Dir[]).filter(d => !cell[d]).map(d => t.dirs[d]).join(', '))
}

function posDesc(x: number, y: number, g: Grid, lv: Level, t: Text): string {
  const dist = Math.abs(x - (lv.cols - 1)) + Math.abs(y - (lv.rows - 1))
  return t.position(x + 1, lv.cols, y + 1, lv.rows, getExitList(g[y][x], t), dist)
}

export default function LaberintoAudioPage() {
  const lang = useLang()
  const t = TEXT[lang]
  const [phase, setPhase]     = useState<Phase>('idle')
  const [levelIdx, setLevelIdx] = useState(0)
  const [grid, setGrid]       = useState<Grid | null>(null)
  const [pos, setPos]         = useState({ x: 0, y: 0 })
  const [steps, setSteps]     = useState(0)
  const [score, setScore]     = useState(0)
  const [saved, setSaved]     = useState(false)
  const [saveError, setSaveError] = useState('')

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const pulseRef  = useRef<ReturnType<typeof setInterval> | null>(null)
  // Ref mirror avoids stale closures in event handlers
  const stateRef  = useRef<GameState>({ pos: { x: 0, y: 0 }, steps: 0, levelIdx: 0, grid: null, phase: 'idle' })

  useEffect(() => {
    stateRef.current = { pos, steps, levelIdx, grid, phase }
  }, [pos, steps, levelIdx, grid, phase])

  // Redraw canvas whenever relevant state changes
  useEffect(() => {
    if (!grid || !canvasRef.current) return
    const lv = LEVELS[levelIdx]
    drawMaze(canvasRef.current, grid, pos, lv.cols, lv.rows)
  }, [grid, pos, levelIdx])

  // ── Helpers ──────────────────────────────────────────────────────────────

  // ── Actions ───────────────────────────────────────────────────────────────

  function startGame(lIdx: number) {
    const lv = LEVELS[lIdx]
    const newGrid = generateMaze(lv.cols, lv.rows)
    setGrid(newGrid)
    setPos({ x: 0, y: 0 })
    setSteps(0)
    setScore(0)
    setSaved(false)
    setSaveError('')
    setLevelIdx(lIdx)
    setPhase('playing')
    audio.start()
    announcePolite(mutedNotice(lang) + t.begin(t.levels[lIdx], lv.cols, lv.rows, posDesc(0, 0, newGrid, lv, t), lv.maxSteps))
  }

  const handleMove = useCallback((dir: Dir) => {
    const { pos: p, steps: st, levelIdx: lIdx, grid: g, phase: ph } = stateRef.current
    if (ph !== 'playing' || !g) return

    const lv = LEVELS[lIdx]
    const cell = g[p.y][p.x]

    if (cell[dir]) {
      audio.wall()
      announceAssertive(t.wall(t.dirs[dir]))
      return
    }

    const [dx, dy] = DIR_DELTA[dir]
    const np = { x: p.x + dx, y: p.y + dy }
    const ns = st + 1
    setPos(np)
    setSteps(ns)
    audio.step()

    if (np.x === lv.cols - 1 && np.y === lv.rows - 1) {
      const finalScore = Math.max(0, lv.baseScore - ns * lv.stepPenalty)
      setScore(finalScore)
      setPhase('won')
      audio.correct()
      announceAssertive(t.found(ns, finalScore))
      return
    }

    if (ns >= lv.maxSteps) {
      setPhase('lost')
      audio.gameOver()
      announceAssertive(t.outOfSteps(ns))
      return
    }

    announcePolite(posDesc(np.x, np.y, g, lv, t))
    const { pan, freq } = calcCompass(np.x, np.y, lv)
    audio.compass(pan, freq, 0.28)
  }, [t])

  // ── Keyboard handler ──────────────────────────────────────────────────────

  useEffect(() => {
    if (phase !== 'playing') return

    function handleKey(e: KeyboardEvent) {
      if ((e.target as HTMLElement).tagName === 'INPUT') return
      const { pos: p, grid: g, levelIdx: lIdx } = stateRef.current
      const lv = LEVELS[lIdx]

      switch (e.key) {
        case 'ArrowUp':    case 'w': case 'W': e.preventDefault(); handleMove('n'); break
        case 'ArrowRight': case 'd': case 'D': e.preventDefault(); handleMove('e'); break
        case 'ArrowDown':  case 's': case 'S': e.preventDefault(); handleMove('s'); break
        case 'ArrowLeft':  case 'a': case 'A': e.preventDefault(); handleMove('w'); break
        case ' ':
          e.preventDefault()
          {
            const { pan, freq } = calcCompass(p.x, p.y, lv)
            audio.compass(pan, freq)
            announcePolite(t.compass)
          }
          break
        case 'r': case 'R':
          if (g) announcePolite(posDesc(p.x, p.y, g, lv, t))
          break
      }
    }

    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [phase, handleMove, t])

  // ── Periodic compass pulse ────────────────────────────────────────────────

  useEffect(() => {
    if (phase !== 'playing') {
      if (pulseRef.current) { clearInterval(pulseRef.current); pulseRef.current = null }
      return
    }
    pulseRef.current = setInterval(() => {
      const { pos: p, levelIdx: lIdx, phase: ph } = stateRef.current
      if (ph !== 'playing') return
      const { pan, freq } = calcCompass(p.x, p.y, LEVELS[lIdx])
      audio.compass(pan, freq, 0.12)
    }, 5000)
    return () => { if (pulseRef.current) { clearInterval(pulseRef.current); pulseRef.current = null } }
  }, [phase])

  // ── Score save ────────────────────────────────────────────────────────────

  async function handleSave() {
    const result = await saveScore('laberinto', score, lang)
    if (result?.error) {
      setSaveError(result.error)
      announceAssertive(result.error)
    } else {
      setSaved(true)
      announcePolite(t.scoreSaved)
    }
  }

  // ── Render ────────────────────────────────────────────────────────────────

  const lv = LEVELS[levelIdx]

  if (phase === 'idle') {
    return (
      <GameShell title={t.title} instructions={t.instructions} score={0}>
        <div className="space-y-6">
          <h2 className="text-xl text-[#ffd700]">{t.title}</h2>
          <p className="text-[#888] text-sm leading-relaxed">{t.instructions}</p>
          <div className="space-y-3" role="group" aria-label={t.choose}>
            {LEVELS.map((l, i) => (
              <Button key={i} size="lg" onClick={() => startGame(i)} className="w-full text-left">
                {t.option(t.levels[i], l.cols, l.rows, l.maxSteps)}
              </Button>
            ))}
          </div>
        </div>
      </GameShell>
    )
  }

  if (phase === 'won' || phase === 'lost') {
    return (
      <GameShell title={t.title} instructions={t.instructions} score={score}>
        <div className="text-center space-y-6">
          <h2
            className="text-2xl font-bold"
            style={{ color: phase === 'won' ? '#22c55e' : '#ef4444' }}
          >
            {phase === 'won' ? t.won : t.lost}
          </h2>

          {phase === 'won' && (
            <>
              <p className="text-3xl font-mono font-bold" aria-live="polite">
                {t.finalScore}: {score}
              </p>
              <p className="text-[#888]">{t.used(steps, lv.maxSteps)}</p>
              {!saved ? (
                <>
                  <Button onClick={handleSave}>{t.save}</Button>
                  {saveError && <p role="alert" className="text-[#ef4444] text-sm">{saveError}</p>}
                </>
              ) : (
                <p role="status" className="text-[#22c55e]">{t.saved}</p>
              )}
            </>
          )}

          {phase === 'lost' && (
            <p className="text-[#888]">
              {t.failed(lv.maxSteps)}
            </p>
          )}

          <div className="flex flex-col gap-3 items-center">
            <Button onClick={() => startGame(levelIdx)}>
              {t.again} ({t.levels[levelIdx]})
            </Button>
            <Button variant="secondary" onClick={() => setPhase('idle')}>
              {t.change}
            </Button>
          </div>
        </div>
      </GameShell>
    )
  }

  return (
    <GameShell title={t.title} instructions={t.instructions} score={score}>
      <div className="space-y-4">
        <div className="flex justify-between text-sm text-[#888]" aria-live="polite">
          <span>{t.level}: <strong className="text-white">{t.levels[levelIdx]}</strong></span>
          <span>{t.remaining}: <strong className="text-white">{lv.maxSteps - steps}</strong></span>
        </div>

        <GameArea label={t.area} className="space-y-3">
          <canvas
            ref={canvasRef}
            width={CANVAS_SIZE}
            height={CANVAS_SIZE}
            aria-hidden="true"
            className="w-full max-w-[420px] border border-[#333] rounded block mx-auto"
          />

          <p className="text-xs text-[#999] text-center">
            {t.hints.join('\u00a0 | \u00a0')}
          </p>
        </GameArea>
      </div>
    </GameShell>
  )
}
