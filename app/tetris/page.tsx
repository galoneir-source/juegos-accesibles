'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import GameShell from '@/components/games/GameShell'
import Button from '@/components/ui/Button'
import { announceAssertive, announcePolite } from '@/lib/announce'
import { audio } from '@/lib/audio'
import { saveScore } from '@/app/actions/scores'
import GameArea from '@/components/games/GameArea'

// ── Canvas ────────────────────────────────────────────────────────────────────
const COLS = 10
const ROWS = 20
const CELL = 26
const BOARD_W = COLS * CELL    // 260
const BOARD_H = ROWS * CELL    // 520
const SIDEBAR = 150
const W = BOARD_W + SIDEBAR    // 410
const H = BOARD_H              // 520

// ── Tetrominoes ───────────────────────────────────────────────────────────────
type TetrominoType = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L'

const SHAPES: Record<TetrominoType, number[][]> = {
  I: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]],
  O: [[1,1],[1,1]],
  T: [[0,1,0],[1,1,1],[0,0,0]],
  S: [[0,1,1],[1,1,0],[0,0,0]],
  Z: [[1,1,0],[0,1,1],[0,0,0]],
  J: [[1,0,0],[1,1,1],[0,0,0]],
  L: [[0,0,1],[1,1,1],[0,0,0]],
}

const COLORS: Record<TetrominoType, string> = {
  I: '#00bcd4',
  O: '#ffd700',
  T: '#9c27b0',
  S: '#4caf50',
  Z: '#ef4444',
  J: '#2196f3',
  L: '#ff9800',
}

// Color index order matches PIECES array (1-based for board cells)
const PIECES: TetrominoType[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L']

const PIECE_NAMES: Record<TetrominoType, string> = {
  I: 'I barra larga',
  O: 'O cuadrado',
  T: 'T',
  S: 'S',
  Z: 'Z',
  J: 'J',
  L: 'L',
}

// Hacia dónde mira cada pieza tras 0, 1, 2 y 3 giros a la derecha.
const ORIENTATION: Record<TetrominoType, string[]> = {
  I: ['tumbada', 'de pie', 'tumbada', 'de pie'],
  O: ['', '', '', ''],
  T: ['pico arriba', 'pico a la derecha', 'pico abajo', 'pico a la izquierda'],
  S: ['tumbada', 'de pie', 'tumbada', 'de pie'],
  Z: ['tumbada', 'de pie', 'tumbada', 'de pie'],
  J: ['tumbada, gancho arriba a la izquierda', 'de pie, gancho arriba a la derecha', 'tumbada, gancho abajo a la derecha', 'de pie, gancho abajo a la izquierda'],
  L: ['tumbada, gancho arriba a la derecha', 'de pie, gancho abajo a la derecha', 'tumbada, gancho abajo a la izquierda', 'de pie, gancho arriba a la izquierda'],
}

const LINE_SCORES = [0, 100, 300, 500, 800]

function dropInterval(level: number): number {
  return Math.max(80, 800 - (level - 1) * 70)
}

type Phase = 'idle' | 'playing' | 'paused' | 'lost'

const INSTRUCTIONS =
  'Tetris. Las piezas caen desde arriba. ' +
  'Flechas izquierda y derecha para mover. Flecha arriba o X para rotar. ' +
  'Flecha abajo para bajar más rápido. Espacio para caída instantánea. ' +
  'Completa líneas horizontales para eliminarlas y sumar puntos. ' +
  'Cada 10 líneas subes de nivel y las piezas caen más rápido. ' +
  'Tecla E: barrido sonoro de columnas de izquierda a derecha, tono agudo es columna libre y tono grave es columna llena; también anuncia cuántas celdas libres hay bajo la pieza actual y cuántas filas caerá. ' +
  'Al mover o rotar se dicen las columnas que ocupa la pieza y hacia dónde mira, y al salir cada pieza, cuál es la siguiente. ' +
  'P: pausar. Escape: salir de la zona de juego y pausar. R: leer estado, con la pieza actual y la siguiente. H: repetir instrucciones.'

// ── Pure game logic (outside component) ───────────────────────────────────────

interface Piece {
  type: TetrominoType
  matrix: number[][]
  x: number
  y: number
  turns: number  // giros a la derecha, 0–3
}

function rotateCW(matrix: number[][]): number[][] {
  const N = matrix.length
  return Array.from({ length: N }, (_, i) =>
    Array.from({ length: N }, (_, j) => matrix[N - 1 - j][i])
  )
}

function fits(matrix: number[][], px: number, py: number, board: number[][]): boolean {
  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix[r].length; c++) {
      if (!matrix[r][c]) continue
      const nx = px + c
      const ny = py + r
      if (nx < 0 || nx >= COLS || ny >= ROWS) return false
      if (ny >= 0 && board[ny][nx]) return false
    }
  }
  return true
}

function lockPiece(piece: Piece, board: number[][]): number[][] {
  const b = board.map(r => [...r])
  const idx = PIECES.indexOf(piece.type) + 1
  for (let r = 0; r < piece.matrix.length; r++) {
    for (let c = 0; c < piece.matrix[r].length; c++) {
      if (!piece.matrix[r][c]) continue
      const ny = piece.y + r
      const nx = piece.x + c
      if (ny >= 0 && ny < ROWS && nx >= 0 && nx < COLS) b[ny][nx] = idx
    }
  }
  return b
}

function clearLines(board: number[][]): { board: number[][]; cleared: number } {
  const kept = board.filter(row => row.some(c => c === 0))
  const cleared = ROWS - kept.length
  const empty = Array.from({ length: cleared }, () => Array(COLS).fill(0))
  return { board: [...empty, ...kept], cleared }
}

function tryRotate(piece: Piece, board: number[][]): Piece | null {
  const rotated = rotateCW(piece.matrix)
  for (const kick of [0, -1, 1, -2, 2]) {
    if (fits(rotated, piece.x + kick, piece.y, board))
      return { ...piece, matrix: rotated, x: piece.x + kick, turns: (piece.turns + 1) % 4 }
  }
  return null
}

function ghostY(piece: Piece, board: number[][]): number {
  let y = piece.y
  while (fits(piece.matrix, piece.x, y + 1, board)) y++
  return y
}

function randomType(): TetrominoType {
  return PIECES[Math.floor(Math.random() * PIECES.length)]
}

function spawnPiece(type: TetrominoType): Piece {
  const matrix = SHAPES[type].map(r => [...r])
  return { type, matrix, x: Math.floor((COLS - matrix[0].length) / 2), y: 0, turns: 0 }
}

// «columnas 4 a 6»: las que ocupa de verdad, no las de su matriz.
function columnsText(piece: Piece): string {
  const cols = piece.matrix.flatMap(row => row.flatMap((v, c) => (v ? [piece.x + c + 1] : [])))
  const from = Math.min(...cols)
  const to = Math.max(...cols)
  return from === to ? `columna ${from}` : `columnas ${from} a ${to}`
}

function pieceText(piece: Piece): string {
  const dir = ORIENTATION[piece.type][piece.turns]
  return `${PIECE_NAMES[piece.type]}${dir ? `, ${dir}` : ''}, ${columnsText(piece)}`
}

const capital = (s: string) => s[0].toUpperCase() + s.slice(1)

function emptyBoard(): number[][] {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(0))
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function TetrisPage() {
  const [phase, setPhase] = useState<Phase>('idle')
  const [score, setScore] = useState(0)
  const [lines, setLines] = useState(0)
  const [level, setLevel] = useState(1)
  const [saved, setSaved] = useState(false)
  const [saveError, setSaveError] = useState('')

  const phaseRef = useRef<Phase>('idle')
  const scoreRef = useRef(0)
  const linesRef = useRef(0)
  const levelRef = useRef(1)

  const boardRef    = useRef<number[][]>(emptyBoard())
  const currentRef  = useRef<Piece | null>(null)
  const nextRef     = useRef<TetrominoType>('T')
  const lastDropRef = useRef(0)
  const rafRef      = useRef(0)
  const canvasRef   = useRef<HTMLCanvasElement>(null)

  const syncPhase = useCallback((p: Phase) => {
    phaseRef.current = p
    setPhase(p)
  }, [])

  // Spawn next piece; returns false if board is blocked (game over)
  function spawnNext(): boolean {
    const type  = nextRef.current
    nextRef.current = randomType()
    const piece = spawnPiece(type)
    if (!fits(piece.matrix, piece.x, piece.y, boardRef.current)) return false
    currentRef.current = piece
    announcePolite(`Pieza ${PIECE_NAMES[type]}. Siguiente: ${PIECE_NAMES[nextRef.current]}.`)
    return true
  }

  function drawCell(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
    ctx.fillStyle = color
    ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2)
    ctx.fillStyle = 'rgba(255,255,255,0.18)'
    ctx.fillRect(x + 1, y + 1, CELL - 2, 3)
    ctx.fillRect(x + 1, y + 1, 3, CELL - 2)
    ctx.fillStyle = 'rgba(0,0,0,0.2)'
    ctx.fillRect(x + 1, y + CELL - 4, CELL - 2, 3)
    ctx.fillRect(x + CELL - 4, y + 1, 3, CELL - 2)
  }

  // El bucle se reprograma a través de un ref: un useCallback no puede referenciarse a sí mismo.
  const tickRef = useRef<FrameRequestCallback>(() => {})

  const tick = useCallback(() => {
    if (phaseRef.current !== 'playing') return

    const now      = performance.now()
    const interval = dropInterval(levelRef.current)

    if (now - lastDropRef.current >= interval) {
      lastDropRef.current = now
      const piece = currentRef.current
      if (!piece) { rafRef.current = requestAnimationFrame(tickRef.current); return }

      if (fits(piece.matrix, piece.x, piece.y + 1, boardRef.current)) {
        currentRef.current = { ...piece, y: piece.y + 1 }
      } else {
        // Lock piece
        boardRef.current = lockPiece(piece, boardRef.current)
        const { board: newBoard, cleared } = clearLines(boardRef.current)
        boardRef.current = newBoard

        if (cleared > 0) {
          const pts = LINE_SCORES[cleared] * levelRef.current
          scoreRef.current += pts
          linesRef.current += cleared
          setScore(scoreRef.current)
          setLines(linesRef.current)
          audio.tetrisClear(cleared)
          const newLevel = Math.floor(linesRef.current / 10) + 1
          // Un solo anuncio: dos seguidos se pisan y se perdían las líneas.
          announceAssertive(
            (cleared === 4
              ? `¡Tetris! 4 líneas. +${pts} puntos. Total: ${scoreRef.current}.`
              : `${cleared} ${cleared === 1 ? 'línea' : 'líneas'}. +${pts} puntos.`) +
            (newLevel > levelRef.current ? ` ¡Nivel ${newLevel}!` : '')
          )
          if (newLevel > levelRef.current) {
            levelRef.current = newLevel
            setLevel(newLevel)
            audio.correct()
          }
        } else {
          audio.tetrisPlace()
        }

        if (!spawnNext()) {
          syncPhase('lost')
          audio.gameOver()
          announceAssertive(
            `Game over. Puntuación: ${scoreRef.current}. Líneas: ${linesRef.current}. Nivel: ${levelRef.current}.`
          )
          return
        }
      }
    }

    // ── Draw ──────────────────────────────────────────────────────────────────
    const canvas = canvasRef.current
    if (!canvas) { rafRef.current = requestAnimationFrame(tickRef.current); return }
    const ctx = canvas.getContext('2d')!

    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, W, H)

    // Board background
    ctx.fillStyle = '#080808'
    ctx.fillRect(0, 0, BOARD_W, BOARD_H)

    // Grid
    ctx.strokeStyle = '#151515'
    ctx.lineWidth = 0.5
    for (let r = 0; r <= ROWS; r++) {
      ctx.beginPath(); ctx.moveTo(0, r * CELL); ctx.lineTo(BOARD_W, r * CELL); ctx.stroke()
    }
    for (let c = 0; c <= COLS; c++) {
      ctx.beginPath(); ctx.moveTo(c * CELL, 0); ctx.lineTo(c * CELL, BOARD_H); ctx.stroke()
    }

    // Locked cells
    const colorList = ['', ...PIECES.map(p => COLORS[p])]
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const v = boardRef.current[r]?.[c]
        if (!v) continue
        drawCell(ctx, c * CELL, r * CELL, colorList[v])
      }
    }

    const piece = currentRef.current
    if (piece) {
      // Ghost
      const gy = ghostY(piece, boardRef.current)
      ctx.globalAlpha = 0.2
      ctx.fillStyle = COLORS[piece.type]
      for (let r = 0; r < piece.matrix.length; r++) {
        for (let c = 0; c < piece.matrix[r].length; c++) {
          if (!piece.matrix[r][c]) continue
          ctx.fillRect((piece.x + c) * CELL + 1, (gy + r) * CELL + 1, CELL - 2, CELL - 2)
        }
      }
      ctx.globalAlpha = 1

      // Active piece
      for (let r = 0; r < piece.matrix.length; r++) {
        for (let c = 0; c < piece.matrix[r].length; c++) {
          if (!piece.matrix[r][c]) continue
          drawCell(ctx, (piece.x + c) * CELL, (piece.y + r) * CELL, COLORS[piece.type])
        }
      }
    }

    // Sidebar
    const sx = BOARD_W + 12
    ctx.fillStyle = '#444'
    ctx.font = '10px monospace'
    ctx.textAlign = 'left'

    ctx.fillText('SIGUIENTE', sx, 18)
    const nm = SHAPES[nextRef.current]
    ctx.fillStyle = COLORS[nextRef.current]
    for (let r = 0; r < nm.length; r++) {
      for (let c = 0; c < nm[r].length; c++) {
        if (!nm[r][c]) continue
        ctx.fillRect(sx + 8 + c * 22, 26 + r * 22, 20, 20)
      }
    }

    ctx.fillStyle = '#444'
    ctx.fillText('PUNTOS', sx, 130)
    ctx.fillStyle = '#ffd700'
    ctx.font = 'bold 14px monospace'
    ctx.fillText(`${scoreRef.current}`, sx, 148)

    ctx.fillStyle = '#444'
    ctx.font = '10px monospace'
    ctx.fillText('LÍNEAS', sx, 174)
    ctx.fillStyle = '#f0f0f0'
    ctx.font = 'bold 14px monospace'
    ctx.fillText(`${linesRef.current}`, sx, 192)

    ctx.fillStyle = '#444'
    ctx.font = '10px monospace'
    ctx.fillText('NIVEL', sx, 218)
    ctx.fillStyle = '#22c55e'
    ctx.font = 'bold 14px monospace'
    ctx.fillText(`${levelRef.current}`, sx, 236)

    rafRef.current = requestAnimationFrame(tickRef.current)
  }, [syncPhase])

  useEffect(() => { tickRef.current = tick }, [tick])

  function startGame() {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)

    boardRef.current  = emptyBoard()
    scoreRef.current  = 0
    linesRef.current  = 0
    levelRef.current  = 1
    nextRef.current   = randomType()
    currentRef.current = null
    lastDropRef.current = performance.now()

    setScore(0); setLines(0); setLevel(1)
    setSaved(false); setSaveError('')
    syncPhase('playing')
    audio.start()

    spawnNext()
    rafRef.current = requestAnimationFrame(tick)
  }

  useEffect(() => () => { if (rafRef.current) cancelAnimationFrame(rafRef.current) }, [])

  // Column height scan: sweeps all 10 columns left→right with panned tones.
  // High pitch = column nearly empty; low pitch = column tall.
  // Also returns an array of free-cell counts per column.
  function scanColumns(): number[] {
    const board = boardRef.current
    const free: number[] = []
    for (let c = 0; c < COLS; c++) {
      let stackHeight = 0
      for (let r = 0; r < ROWS; r++) {
        if (board[r][c] !== 0) { stackHeight = ROWS - r; break }
      }
      free.push(ROWS - stackHeight)
      const pan  = (c / (COLS - 1)) * 2 - 1          // -1 (col 0) → +1 (col 9)
      const freq = 180 + (ROWS - stackHeight) * 32    // 180 Hz full → 820 Hz empty
      setTimeout(() => audio.tetrisColHeight(freq, pan), c * 75)
    }
    return free
  }

  // Describes what piece types are stacked in a column, read from bottom to top.
  // Holes (free cells between blocks) are also reported.
  // Returns 'vacía' if the column has no locked blocks.
  function describeColumn(col: number): string {
    const board = boardRef.current
    let topFilled = -1
    for (let r = 0; r < ROWS; r++) {
      if (board[r][col]) { topFilled = r; break }
    }
    if (topFilled === -1) return 'vacía'

    // Collect cells from bottom (row ROWS-1) up to the topmost block
    type Entry = { name: string; count: number }
    const groups: Entry[] = []
    for (let r = ROWS - 1; r >= topFilled; r--) {
      const v = board[r][col]
      const name = v ? PIECES[v - 1] : 'hueco'
      const last = groups[groups.length - 1]
      if (last && last.name === name) last.count++
      else groups.push({ name, count: 1 })
    }

    return 'de abajo: ' + groups.map(g =>
      g.count === 1 ? g.name : `${g.count} ${g.name}`
    ).join(', ')
  }

  function scanBoard() {
    const p = currentRef.current
    if (!p) return
    const free = scanColumns()
    // Columns occupied by the piece
    const pieceCols = new Set<number>()
    p.matrix.forEach((row) =>
      row.forEach((v, c) => { if (v) pieceCols.add(p.x + c) })
    )
    const colInfo = [...pieceCols].sort((a, b) => a - b)
      .map(c => {
        const freeStr  = `${free[c]} libre${free[c] !== 1 ? 's' : ''}`
        const contents = describeColumn(c)
        return `columna ${c + 1}: ${freeStr}${contents !== 'vacía' ? '; ' + contents : ''}`
      })
      .join('. ')
    const drop = ghostY(p, boardRef.current) - p.y
    announcePolite(`${pieceText(p)}. Caerá ${drop} fila${drop !== 1 ? 's' : ''}. ${colInfo}.`)
  }

  function readState() {
    const p = currentRef.current
    announcePolite(
      `Puntos: ${scoreRef.current}. Líneas: ${linesRef.current}. Nivel: ${levelRef.current}. ` +
      (p ? `Pieza: ${pieceText(p)}. ` : '') +
      `Siguiente: ${PIECE_NAMES[nextRef.current]}.`
    )
  }

  function pauseGame(message: string) {
    if (phaseRef.current !== 'playing') return
    cancelAnimationFrame(rafRef.current)
    syncPhase('paused')
    announcePolite(message)
  }

  // Playing controls
  useEffect(() => {
    if (phase !== 'playing') return

    function onKey(e: KeyboardEvent) {
      const piece = currentRef.current
      const board = boardRef.current

      switch (e.key) {
        case 'ArrowLeft':
          e.preventDefault()
          if (piece && fits(piece.matrix, piece.x - 1, piece.y, board)) {
            currentRef.current = { ...piece, x: piece.x - 1 }
            audio.tetrisMove()
            announcePolite(`${capital(columnsText(currentRef.current))}.`)
          } else if (piece) {
            audio.wall()
            announcePolite(`No cabe. ${capital(columnsText(piece))}.`)
          }
          break
        case 'ArrowRight':
          e.preventDefault()
          if (piece && fits(piece.matrix, piece.x + 1, piece.y, board)) {
            currentRef.current = { ...piece, x: piece.x + 1 }
            audio.tetrisMove()
            announcePolite(`${capital(columnsText(currentRef.current))}.`)
          } else if (piece) {
            audio.wall()
            announcePolite(`No cabe. ${capital(columnsText(piece))}.`)
          }
          break
        case 'ArrowDown':
          e.preventDefault()
          if (piece && fits(piece.matrix, piece.x, piece.y + 1, board)) {
            currentRef.current = { ...piece, y: piece.y + 1 }
            lastDropRef.current = performance.now()
          }
          break
        case 'ArrowUp':
        case 'x': case 'X': {
          e.preventDefault()
          if (!piece) break
          const rotated = tryRotate(piece, board)
          if (rotated) {
            currentRef.current = rotated
            audio.tetrisRotate()
            announcePolite(`${capital(ORIENTATION[rotated.type][rotated.turns] || 'cuadrado, igual')}. ${capital(columnsText(rotated))}.`)
          } else {
            audio.wall()
            announcePolite('No cabe girada.')
          }
          break
        }
        case ' ': {
          e.preventDefault()
          if (!piece) break
          const gy = ghostY(piece, board)
          currentRef.current = { ...piece, y: gy }
          lastDropRef.current = 0  // trigger lock on next tick
          audio.tetrisDrop()
          break
        }
        case 'p': case 'P':
          e.preventDefault()
          pauseGame('Pausado. Pulsa P para continuar.')
          break
        case 'e': case 'E': e.preventDefault(); scanBoard(); break
        case 'r': case 'R': readState(); break
        case 'h': case 'H':
          announcePolite(INSTRUCTIONS)
          break
      }
    }

    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, syncPhase]) // eslint-disable-line react-hooks/exhaustive-deps

  // Paused controls
  useEffect(() => {
    if (phase !== 'paused') return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'p' || e.key === 'P') {
        lastDropRef.current = performance.now()
        syncPhase('playing')
        announcePolite('Reanudado.')
        rafRef.current = requestAnimationFrame(tick)
      } else if (e.key === 'e' || e.key === 'E') scanBoard()
      else if (e.key === 'r' || e.key === 'R') readState()
      else if (e.key === 'h' || e.key === 'H') announcePolite(INSTRUCTIONS)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, syncPhase, tick]) // eslint-disable-line react-hooks/exhaustive-deps

  async function handleSave() {
    const result = await saveScore('tetris', scoreRef.current)
    if (result?.error) {
      setSaveError(result.error); announceAssertive(result.error)
    } else {
      setSaved(true); announcePolite('Puntuación guardada.')
    }
  }

  // ── Idle ──────────────────────────────────────────────────────────────────────
  if (phase === 'idle') {
    return (
      <GameShell title="Tetris" instructions={INSTRUCTIONS} score={0}>
        <div className="space-y-6">
          <h2 className="text-xl text-[#ffd700]">Tetris</h2>
          <p className="text-[#888] text-sm leading-relaxed">{INSTRUCTIONS}</p>
          <Button size="lg" onClick={startGame} className="w-full">Jugar</Button>
        </div>
      </GameShell>
    )
  }

  // ── Lost ──────────────────────────────────────────────────────────────────────
  if (phase === 'lost') {
    return (
      <GameShell title="Tetris" instructions={INSTRUCTIONS} score={score}>
        <div className="text-center space-y-6">
          <h2 className="text-2xl font-bold text-[#ef4444]">Game Over</h2>
          <p className="text-3xl font-mono font-bold" aria-live="polite">Puntuación: {score}</p>
          <p className="text-[#888]">Líneas: {lines} &nbsp;|&nbsp; Nivel: {level}</p>
          {!saved ? (
            <>
              <Button onClick={handleSave}>Guardar puntuación</Button>
              {saveError && <p role="alert" className="text-[#ef4444] text-sm">{saveError}</p>}
            </>
          ) : (
            <p role="status" className="text-[#22c55e]">Guardado.</p>
          )}
          <Button onClick={startGame}>Jugar de nuevo</Button>
        </div>
      </GameShell>
    )
  }

  // ── Playing / Paused ─────────────────────────────────────────────────────────
  return (
    <GameShell title="Tetris" instructions={INSTRUCTIONS} score={score} disableKeyShortcuts>
      <div className="space-y-3">
        {phase === 'paused' && (
          <p className="text-center text-[#ffd700] font-bold tracking-widest">
            — PAUSADO — Pulsa P para continuar
          </p>
        )}
        <GameArea
          label="Tetris, zona de juego. Flechas izquierda y derecha para mover, flecha arriba o X para rotar, flecha abajo para bajar, Espacio para dejar caer, P para pausa, R para el estado."
          onLeave={() => pauseGame('Juego en pausa. Para seguir, vuelve a la zona de juego con el tabulador y pulsa P.')}
          className="space-y-3"
        >
          <canvas
            ref={canvasRef}
            width={W}
            height={H}
            aria-hidden="true"
            className="block mx-auto border border-[#333] rounded bg-black"
            style={{ maxWidth: '100%' }}
          />
          <p className="text-xs text-[#999] text-center">
            ← → mover &nbsp;|&nbsp; ↑ / X rotar &nbsp;|&nbsp; ↓ bajar &nbsp;|&nbsp; Espacio caída &nbsp;|&nbsp; P pausa &nbsp;|&nbsp; R estado
          </p>
        </GameArea>
      </div>
    </GameShell>
  )
}
