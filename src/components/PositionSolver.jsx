import { useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import Board from './Board.jsx'
import { capitalize, moveWords, withSan } from '../lib/moveText.js'
import { useShowSan } from '../lib/settings.js'

const clean = (san) => (san ?? '').replace(/[+#!?]/g, '')

function lowerFirst(text) {
  if (!text) return ''
  return text.charAt(0).toLowerCase() + text.slice(1)
}

function withoutPeriod(text) {
  return (text ?? '').replace(/[.\s]+$/, '')
}

export default function PositionSolver({
  fen,
  solution,
  color,
  title,
  intro,
  idea = '',
  onDone,
}) {
  const showSan = useShowSan()
  const [chess] = useState(() => new Chess(fen))
  const [boardFen, setBoardFen] = useState(fen)
  const [selected, setSelected] = useState(null)
  const [attempts, setAttempts] = useState(0)
  const [result, setResult] = useState(null)
  const [message, setMessage] = useState('')
  const doneRef = useRef(false)

  const solvedMove = useMemo(() => {
    try {
      const probe = new Chess(fen)
      const move = probe.move(solution)
      return {
        san: move.san,
        from: move.from,
        to: move.to,
        text: moveWords(fen, move.san),
      }
    } catch {
      return { san: solution, from: null, to: null, text: moveWords(fen, solution) }
    }
  }, [fen, solution])

  const targets = selected
    ? chess.moves({ square: selected, verbose: true }).map((move) => move.to)
    : []

  useEffect(() => {
    if (!result || doneRef.current) return
    doneRef.current = true
    onDone?.()
  }, [result, onDone])

  function finish(type, text) {
    setResult(type)
    setMessage(text)
  }

  function reveal() {
    if (result) return
    finish(
      'failed',
      `La jugada era ${withSan(solvedMove.text, solvedMove.san, showSan)}${idea ? `: ${withoutPeriod(lowerFirst(idea))}` : ''}.`,
    )
  }

  function onSquare(square) {
    if (result) return
    const piece = chess.get(square)

    if (selected) {
      const legal = chess
        .moves({ square: selected, verbose: true })
        .find((move) => move.to === square)
      if (legal) {
        const probe = new Chess(chess.fen())
        let played = null
        try {
          played = probe.move({ from: selected, to: square, promotion: legal.promotion ?? 'q' })
        } catch {
          played = null
        }
        if (!played) return

        if (clean(played.san) === clean(solvedMove.san)) {
          chess.move({ from: selected, to: square, promotion: legal.promotion ?? 'q' })
          setBoardFen(chess.fen())
          setSelected(null)
          finish(
            'solved',
            `Correcto: ${withSan(solvedMove.text, solvedMove.san, showSan)}${idea ? ` · ${withoutPeriod(lowerFirst(idea))}` : ''}.`,
          )
          return
        }

        setSelected(null)
        const tries = attempts + 1
        setAttempts(tries)
        if (tries >= 2) reveal()
        else setMessage('Esa no es la jugada. Revisa jaques, capturas y piezas sin defender.')
        return
      }
    }

    if (piece && piece.color === chess.turn()) {
      setSelected(square)
      setMessage('')
      return
    }
    setSelected(null)
  }

  return (
    <div className="trainer">
      <div className="board-wrap">
        <Board
          fen={boardFen}
          orientation={color}
          selected={selected}
          targets={targets}
          lastMove={result ? { from: solvedMove.from, to: solvedMove.to } : null}
          highlights={result ? [solvedMove.from, solvedMove.to].filter(Boolean) : []}
          interactive={!result}
          onSquare={onSquare}
          label={title ?? 'Encuentra la jugada'}
        />
      </div>

      {intro && <p className="tiny muted">{intro}</p>}

      {message && (
        <p className={`mistake-feedback ${result === 'solved' ? 'good' : result === 'failed' ? 'bad' : ''}`}>
          {message}
        </p>
      )}

      {!result && (
        <div className="game-actions">
          <button type="button" className="btn ghost small" onClick={reveal}>
            Ver solución
          </button>
        </div>
      )}

      {result && (
        <section className="card">
          <h2>La jugada correcta</h2>
          <p>
            <strong className="ok">{capitalize(solvedMove.text)}</strong>
            {showSan && <span className="move-san"> ({solvedMove.san})</span>}
            {idea ? `. ${withoutPeriod(idea.charAt(0).toUpperCase() + idea.slice(1))}.` : '.'}
          </p>
        </section>
      )}
    </div>
  )
}
