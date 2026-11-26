import { useRef, useState } from 'react'
import { Chess } from 'chess.js'
import Board from '../components/Board.jsx'
import { useMoveAnimation } from '../lib/animations.js'
import { playMoveSound, playSound } from '../lib/sound.js'
import { checkDrills, mateDrills } from '../data/mates.js'
import { moveWords, withSan } from '../lib/moveText.js'
import { useShowSan } from '../lib/settings.js'

function DrillTrainer({ drill, goal, onSolved }) {
  const gameRef = useRef(null)
  if (gameRef.current === null) gameRef.current = new Chess(drill.fen)
  const [fen, setFen] = useState(gameRef.current.fen())
  const [selected, setSelected] = useState(null)
  const [lastMove, setLastMove] = useState(null)
  const [message, setMessage] = useState(null)
  const [solved, setSolved] = useState(false)
  const showSan = useShowSan()
  const { animations, animate, clear } = useMoveAnimation()

  const game = gameRef.current

  const targets = selected
    ? game.moves({ square: selected, verbose: true }).map((move) => move.to)
    : []

  function reset() {
    gameRef.current = new Chess(drill.fen)
    setFen(gameRef.current.fen())
    setSelected(null)
    setLastMove(null)
    setMessage(null)
    setSolved(false)
    clear()
  }

  function tryMove(from, to) {
    if (solved) return
    let move
    try {
      move = game.move({ from, to, promotion: 'q' })
    } catch {
      setSelected(null)
      return
    }
    const success = goal === 'mate' ? game.isCheckmate() : game.isCheck()
    if (!success) {
      game.undo()
      setFen(game.fen())
      setSelected(null)
      playSound('error')
      setMessage({
        tone: 'bad',
        text:
          goal === 'mate'
            ? 'Ese jaque no es mate: el rey todavía tiene una casilla o una captura.'
            : 'Esa jugada no da jaque. Busca la línea o el salto que apunta al rey.',
      })
      return
    }
    animate(move)
    playMoveSound(game, move)
    setFen(game.fen())
    setSelected(null)
    setLastMove(move)
    setSolved(true)
    setMessage({
      tone: 'good',
      text:
        goal === 'mate'
          ? `¡Mate con ${drill.piece.toLowerCase()}! Mueve ${withSan(moveWords(drill.fen, move.san), move.san, showSan)}.`
          : `¡Jaque con ${drill.piece.toLowerCase()}! Mueve ${withSan(moveWords(drill.fen, move.san), move.san, showSan)}.`,
    })
    onSolved?.()
  }

  function onSquare(square) {
    if (solved) return
    const piece = game.get(square)
    if (selected) {
      const legal = game.moves({ square: selected, verbose: true }).some((move) => move.to === square)
      if (legal) {
        tryMove(selected, square)
        return
      }
    }
    if (piece && piece.color === 'w') setSelected(square)
    else setSelected(null)
  }

  function showHint() {
    if (solved) return
    if (goal === 'mate') {
      setMessage({
        tone: 'hint',
        text: `Pista: ${withSan(moveWords(drill.fen, drill.solution), drill.solution, showSan)}.`,
      })
      return
    }
    for (const move of game.moves({ verbose: true })) {
      game.move(move)
      const check = game.isCheck()
      game.undo()
      if (check) {
        setMessage({
          tone: 'hint',
          text: `Pista: ${withSan(moveWords(game.fen(), move.san), move.san, showSan)}.`,
        })
        return
      }
    }
    setMessage({ tone: 'hint', text: 'No hay jaques disponibles en esta posición.' })
  }

  return (
    <div className="trainer">
      <div className="board-wrap">
        <Board
          fen={fen}
          orientation="w"
          selected={selected}
          targets={targets}
          lastMove={lastMove}
          animations={animations}
          onSquare={onSquare}
          interactive={!solved}
          label={drill.title}
        />
      </div>
      <div className="trainer-bar">
        <strong className={solved ? 'ok' : 'muted'}>
          {solved ? 'Reto completado' : goal === 'mate' ? 'Da mate en una jugada' : 'Da jaque con esa pieza'}
        </strong>
        <div className="trainer-actions">
          <button type="button" className="btn ghost small" onClick={showHint} disabled={solved}>
            Pista
          </button>
          <button type="button" className="btn ghost small" onClick={reset}>
            Reiniciar
          </button>
        </div>
      </div>
      <div className={`note ${message?.tone ?? ''}`}>
        {message?.text ?? 'Toca una pieza blanca y luego su casilla de destino.'}
      </div>
    </div>
  )
}

export default function Mates({ progress }) {
  const [active, setActive] = useState(null)
  const [round, setRound] = useState(0)
  const [justSolved, setJustSolved] = useState(false)

  const drill = [...mateDrills, ...checkDrills].find((item) => item.id === active)
  const goal = drill ? (mateDrills.some((item) => item.id === drill.id) ? 'mate' : 'check') : null

  if (drill) {
    return (
      <div className="view">
        <button
          type="button"
          className="back"
          onClick={() => {
            setActive(null)
            setJustSolved(false)
          }}
        >
          ‹ Jaques y mates
        </button>

        <header className="detail-head">
          <p className="eyebrow">
            {goal === 'mate' ? 'Mate en 1' : 'Entrenamiento de jaque'} · {drill.piece}
          </p>
          <h1>{drill.title}</h1>
        </header>

        <section className="card">
          <DrillTrainer
            key={`${drill.id}-${round}`}
            drill={drill}
            goal={goal}
            onSolved={() => {
              progress.addMate(drill.id)
              setJustSolved(true)
            }}
          />
          {justSolved && <p className="reward">Reto completado · +15 XP</p>}
        </section>

        <section className="card prose">
          <h2>La idea</h2>
          <p>{drill.idea}</p>
        </section>

        <button
          type="button"
          className="btn ghost wide"
          onClick={() => {
            setRound((value) => value + 1)
            setJustSolved(false)
          }}
        >
          Repetir el reto
        </button>
      </div>
    )
  }

  return (
    <div className="view">
      <header className="page-head">
        <p className="eyebrow">Patrones de jaque y mate</p>
        <h1>Jaques y mates</h1>
        <p className="lead small">
          Aprende a dar jaque con cada pieza y a rematar con los cinco mates que todo
          jugador debe reconocer de memoria.
        </p>
      </header>

      <h2 className="subhead">Mates en una jugada</h2>
      <div className="list">
        {mateDrills.map((item) => (
          <button
            type="button"
            key={item.id}
            className="gambit-card"
            onClick={() => {
              setActive(item.id)
              setJustSolved(false)
            }}
          >
            <div className="gambit-top">
              <span className="gambit-name">{item.title}</span>
              <span className="piece-badge">{item.piece}</span>
            </div>
            <p className="gambit-idea">Remata con {item.piece.toLowerCase()}.</p>
            <div className="gambit-meta">
              <span>Mate en 1</span>
              {progress.mates.includes(item.id) && <span className="done">✓ resuelto</span>}
            </div>
          </button>
        ))}
      </div>

      <h2 className="subhead">Jaques con cada pieza</h2>
      <div className="list">
        {checkDrills.map((item) => (
          <button
            type="button"
            key={item.id}
            className="gambit-card"
            onClick={() => {
              setActive(item.id)
              setJustSolved(false)
            }}
          >
            <div className="gambit-top">
              <span className="gambit-name">{item.title}</span>
              <span className="piece-badge">{item.piece}</span>
            </div>
            <p className="gambit-idea">Encuentra una jugada que dé jaque.</p>
            <div className="gambit-meta">
              <span>Jaque</span>
              {progress.mates.includes(item.id) && <span className="done">✓ resuelto</span>}
            </div>
          </button>
        ))}
      </div>

      <p className="tiny muted center">
        Consejo: antes de calcular, pregunta siempre «¿tengo un jaque?». Es la primera de las
        tres preguntas del cálculo.
      </p>
    </div>
  )
}
