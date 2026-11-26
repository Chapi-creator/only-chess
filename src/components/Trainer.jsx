import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import Board from './Board.jsx'
import { useMoveAnimation } from '../lib/animations.js'
import { playMoveSound, playSound } from '../lib/sound.js'
import { moveWords, withSan } from '../lib/moveText.js'
import { useShowSan } from '../lib/settings.js'

const strip = (san) => san.replace(/[+#!?]/g, '')

function newGame(startMoves) {
  const game = new Chess()
  startMoves.forEach((san) => game.move(strip(san)))
  return game
}

export default function Trainer({
  startMoves = [],
  line,
  side,
  onComplete,
  orientation,
  label = 'Practica la línea',
}) {
  const showSan = useShowSan()
  const gameRef = useRef(null)
  if (gameRef.current === null) gameRef.current = newGame(startMoves)

  const [fen, setFen] = useState(gameRef.current.fen())
  const [ply, setPly] = useState(0)
  const [selected, setSelected] = useState(null)
  const [lastMove, setLastMove] = useState(null)
  const [message, setMessage] = useState(null)
  const [done, setDone] = useState(false)
  const [userPlies, setUserPlies] = useState(0)
  const completedRef = useRef(false)
  const { animations, animate, clear } = useMoveAnimation()

  const game = gameRef.current
  const userTurn = !done && game.turn() === side

  const targets = useMemo(() => {
    if (!selected) return []
    try {
      return game.moves({ square: selected, verbose: true }).map((m) => m.to)
    } catch {
      return []
    }
  }, [selected, fen, game])

  const playerTotal = useMemo(() => {
    const sim = newGame(startMoves)
    let total = 0
    for (const san of line) {
      if (sim.turn() === side) total += 1
      sim.move(strip(san))
    }
    return total
  }, [line, side, startMoves])

  const reset = useCallback(() => {
    gameRef.current = newGame(startMoves)
    completedRef.current = false
    setFen(gameRef.current.fen())
    setPly(0)
    setSelected(null)
    setLastMove(null)
    setMessage(null)
    setDone(false)
    setUserPlies(0)
    clear()
  }, [startMoves, clear])

  // Respuesta automática del rival según la línea.
  useEffect(() => {
    if (done || ply >= line.length) return
    if (game.turn() === side) return
    const timer = setTimeout(() => {
      try {
        const move = game.move(strip(line[ply]))
        setLastMove(move)
        animate(move)
        playMoveSound(game, move)
        setFen(game.fen())
        setPly((p) => p + 1)
      } catch {
        setMessage({ type: 'bad', text: 'La línea de estudio tiene un error. Reinicia.' })
      }
    }, 620)
    return () => clearTimeout(timer)
  }, [ply, fen, done, line, side, game])

  // Fin de la línea.
  useEffect(() => {
    if (done || ply < line.length) return
    setDone(true)
    if (!completedRef.current) {
      completedRef.current = true
      onComplete?.()
    }
  }, [ply, line.length, done, onComplete])

  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(null), 2600)
    return () => clearTimeout(timer)
  }, [message])

  function attempt(from, to) {
    try {
      const move = game.move({ from, to, promotion: 'q' })
      const expected = strip(line[ply])
      if (strip(move.san) !== expected) {
        game.undo()
        setFen(game.fen())
        setSelected(null)
        playSound('error')
        setMessage({ type: 'bad', text: 'Esa no es la idea de la línea. Inténtalo otra vez.' })
        return
      }
      setLastMove(move)
      animate(move)
      playMoveSound(game, move)
      setFen(game.fen())
      setSelected(null)
      setPly((p) => p + 1)
      setUserPlies((n) => n + 1)
      setMessage({ type: 'good', text: '¡Correcto!' })
    } catch {
      setSelected(null)
    }
  }

  function onSquare(square) {
    if (!userTurn) return
    const piece = game.get(square)
    if (selected) {
      const legal = game
        .moves({ square: selected, verbose: true })
        .some((m) => m.to === square)
      if (legal) {
        attempt(selected, square)
        return
      }
    }
    if (piece && piece.color === side) setSelected(square)
    else setSelected(null)
  }

  function hint() {
    if (done || ply >= line.length) return
    if (game.turn() !== side) return
    setMessage({
      type: 'hint',
      text: `Pista: ${withSan(moveWords(game.fen(), line[ply]), line[ply], showSan)}.`,
    })
  }

  return (
    <div className="trainer">
      <div className="board-wrap">
        <Board
          fen={fen}
          orientation={orientation ?? side}
          selected={selected}
          targets={targets}
          lastMove={lastMove}
          animations={animations}
          onSquare={onSquare}
          interactive={userTurn}
          label={label}
        />
      </div>

      <div className="trainer-bar">
        <div className="trainer-status">
          {done ? (
            <strong className="ok">Línea completada</strong>
          ) : userTurn ? (
            <strong>Te toca mover</strong>
          ) : (
            <strong className="muted">El rival responde…</strong>
          )}
          <span className="tiny muted">
            {userPlies}/{playerTotal} jugadas
          </span>
        </div>
        <div className="trainer-actions">
          <button type="button" className="btn ghost small" onClick={hint} disabled={!userTurn}>
            Pista
          </button>
          <button type="button" className="btn ghost small" onClick={reset}>
            Reiniciar
          </button>
        </div>
      </div>

      <div className={`note ${message ? message.type : ''}`} role="status">
        {message ? message.text : 'Toca una pieza y luego su casilla de destino.'}
      </div>
    </div>
  )
}
