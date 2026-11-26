import { useEffect, useMemo, useState } from 'react'
import { Chess } from 'chess.js'
import Board from './Board.jsx'
import { moveWords, withSan } from '../lib/moveText.js'
import { useShowSan } from '../lib/settings.js'

function buildLine(example) {
  const game = example.fen ? new Chess(example.fen) : new Chess()
  const positions = [game.fen()]
  const moves = []
  const notes = example.notes ?? []
  for (const san of example.line ?? []) {
    try {
      const move = game.move(san)
      moves.push({
        from: move.from,
        to: move.to,
        san: move.san,
        color: move.color,
        note: notes[moves.length] ?? '',
      })
      positions.push(game.fen())
    } catch {
      return { positions, moves, broken: true }
    }
  }
  return { positions, moves, broken: false }
}

export default function ConceptBoard({ example, title }) {
  const showSan = useShowSan()
  const { positions, moves, broken } = useMemo(() => buildLine(example), [example])
  const [ply, setPly] = useState(0)
  const [selected, setSelected] = useState(null)
  const [feedback, setFeedback] = useState('')
  const [hint, setHint] = useState(false)

  const total = moves.length
  const playable = total > 0 && !broken
  const expected = playable && ply < total ? moves[ply] : null
  const current = ply > 0 ? moves[ply - 1] : null

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'ArrowRight' && ply < total) {
        setPly((value) => Math.min(total, value + 1))
        setSelected(null)
        setFeedback('')
        setHint(false)
      }
      if (event.key === 'ArrowLeft' && ply > 0) {
        setPly((value) => value - 1)
        setSelected(null)
        setFeedback('')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ply, total])

  const targets = useMemo(() => {
    if (!selected || !playable) return []
    try {
      const chess = new Chess(positions[ply])
      return chess.moves({ square: selected, verbose: true }).map((move) => move.to)
    } catch {
      return []
    }
  }, [selected, positions, ply, playable])

  function next() {
    if (!playable || ply >= total) return
    setPly(ply + 1)
    setSelected(null)
    setFeedback('')
    setHint(false)
  }

  function previous() {
    if (ply === 0) return
    setPly(ply - 1)
    setSelected(null)
    setFeedback('')
    setHint(false)
  }

  function reset() {
    setPly(0)
    setSelected(null)
    setFeedback('')
    setHint(false)
  }

  function onSquare(square) {
    if (!expected) return
    const chess = new Chess(positions[ply])
    const piece = chess.get(square)
    const side = expected.color === 'w' ? 'blancas' : 'negras'

    if (selected) {
      const legal = chess.moves({ square: selected, verbose: true }).some((move) => move.to === square)
      if (legal) {
        if (selected === expected.from && square === expected.to) {
          next()
        } else {
          setFeedback(
            `Esa no es la jugada del concepto. Prueba ${withSan(
              moveWords(positions[ply], expected.san),
              expected.san,
              showSan,
            )}: ${expected.note}`,
          )
          setHint(true)
          setSelected(null)
        }
        return
      }
    }

    if (piece && piece.color === expected.color) {
      setSelected(square)
      setFeedback('')
      return
    }

    if (piece) {
      setFeedback(`Ahora mueven las ${side}.`)
      setSelected(null)
      return
    }

    setSelected(null)
  }

  if (positions.length === 0) return null

  const highlights = [
    ...(example.highlights ?? []),
    ...(hint && expected ? [expected.from, expected.to] : []),
  ]

  return (
    <figure className="concept-board">
      <div className="board-wrap">
        <Board
          fen={positions[ply]}
          orientation={example.orientation ?? 'w'}
          highlights={highlights}
          selected={selected}
          targets={targets}
          lastMove={current}
          interactive={Boolean(expected)}
          onSquare={onSquare}
          label={`Ejemplo jugable del concepto ${title}`}
        />
      </div>

      {playable && (
        <>
          <div className="concept-steps">
            <span className="concept-step-meta">
              {ply === 0 ? 'Posición inicial' : `Paso ${ply} de ${total}`}
              {ply > 0 && current
                ? ` · ${showSan ? current.san : moveWords(positions[ply - 1], current.san)}`
                : ''}
            </span>
            <span className="tiny muted">
              {ply === total
                ? 'Línea completada'
                : expected.color === 'w'
                  ? 'Mueven blancas'
                  : 'Mueven negras'}
            </span>
          </div>

          <div className="concept-controls">
            <button
              type="button"
              className="btn ghost small"
              onClick={previous}
              disabled={ply === 0}
            >
              ‹ Anterior
            </button>
            <button
              type="button"
              className="btn ghost small"
              onClick={next}
              disabled={ply >= total}
            >
              Siguiente ›
            </button>
            <button
              type="button"
              className="btn ghost small"
              onClick={reset}
              disabled={ply === 0 && !feedback}
            >
              Reiniciar
            </button>
          </div>

          {feedback && <p className="concept-feedback tiny">{feedback}</p>}

          {ply > 0 && current?.note && (
            <div className={`concept-note ${ply === total ? 'done' : ''}`}>
              <strong>
                {current.color === 'w'
                  ? `${Math.ceil(ply / 2)}.`
                  : `${Math.ceil(ply / 2)}…`}{' '}
                {showSan ? current.san : moveWords(positions[ply - 1], current.san)}
              </strong>
              <p>{current.note}</p>
            </div>
          )}

          {ply === 0 && (
            <div className="concept-note">
              <p>
                Juega tú la línea: toca la pieza y su casilla, o usa «Siguiente» para verla
                paso a paso.
              </p>
            </div>
          )}

          {ply === total && (
            <div className="concept-note done">
              <p>
                <strong>Fin de la línea.</strong> {example.caption}
              </p>
            </div>
          )}
        </>
      )}

      {!playable && <figcaption className="tiny muted">{example.caption}</figcaption>}
    </figure>
  )
}
