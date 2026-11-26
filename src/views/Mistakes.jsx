import { useMemo, useState } from 'react'
import { Chess } from 'chess.js'
import Board from '../components/Board.jsx'
import { pawns } from '../lib/coach.js'
import { moveIdea } from '../lib/coachAnalysis.js'
import { capitalize, moveWords, withSan } from '../lib/moveText.js'
import { useShowSan } from '../lib/settings.js'
import {
  buildMistakePuzzles,
  dueMistakes,
  formatDue,
  gradePuzzle,
  nextDueAt,
  puzzleStats,
  readSchedules,
} from '../lib/mistakePuzzles.js'

const clean = (san) => (san ?? '').replace(/[+#!?]/g, '')

function lowerFirst(text) {
  if (!text) return ''
  return text.charAt(0).toLowerCase() + text.slice(1)
}

function upperFirst(text) {
  if (!text) return ''
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function shortDate(iso) {
  try {
    return new Date(iso).toLocaleDateString('es', { day: '2-digit', month: 'short' })
  } catch {
    return ''
  }
}

export default function Mistakes({ progress }) {
  const showSan = useShowSan()
  const [version, setVersion] = useState(0)
  const puzzles = useMemo(() => buildMistakePuzzles(), [version])
  const schedules = useMemo(() => readSchedules(), [version])
  const due = useMemo(() => dueMistakes(puzzles, schedules), [puzzles, schedules])
  const stats = useMemo(() => puzzleStats(puzzles, schedules), [puzzles, schedules])
  const [queue, setQueue] = useState(null)
  const [index, setIndex] = useState(0)
  const [finished, setFinished] = useState(false)

  function start(list) {
    if (list.length === 0) return
    setQueue(list.map((puzzle) => puzzle.id))
    setIndex(0)
    setFinished(false)
  }

  function exit() {
    setQueue(null)
    setVersion((value) => value + 1)
  }

  function next() {
    if (!queue) return
    if (index + 1 < queue.length) {
      setIndex(index + 1)
      return
    }
    setFinished(true)
    setQueue(null)
    setVersion((value) => value + 1)
  }

  if (queue) {
    const active = puzzles.find((puzzle) => puzzle.id === queue[index])
    if (!active) {
      return (
        <div className="view">
          <button type="button" className="back" onClick={exit}>
            ‹ Mis errores
          </button>
          <p className="tiny muted">Este puzzle ya no está disponible.</p>
        </div>
      )
    }
    return (
      <div className="view">
        <button type="button" className="back" onClick={exit}>
          ‹ Mis errores
        </button>
        <PuzzleTrainer
          key={active.id}
          puzzle={active}
          progress={progress}
          hasNext={index + 1 < queue.length}
          position={`${index + 1} de ${queue.length}`}
          onNext={next}
          onExit={exit}
        />
      </div>
    )
  }

  const nextAt = nextDueAt(puzzles, schedules)

  return (
    <div className="view">
      <header className="page-head">
        <p className="eyebrow">De tus propias partidas</p>
        <h1>Mis errores</h1>
        <p className="lead small">
          Cada error grave del análisis se convierte en una posición para resolver. Se repasan a
          1, 3, 7, 21 y 45 días: justo cuando estás a punto de olvidarlo.
        </p>
      </header>

      {puzzles.length === 0 ? (
        <section className="card prose">
          <h2>Todavía no hay errores guardados</h2>
          <p className="tiny muted">
            Juega una partida y abre «Análisis del coach» al terminar. Cuando el análisis
            termine, cada error grave tuyo aparecerá aquí como un puzzle para encontrar la
            jugada que debiste hacer.
          </p>
        </section>
      ) : (
        <>
          <section className="card mistake-stats">
            <div>
              <strong>{due.length}</strong>
              <span>pendientes hoy</span>
            </div>
            <div>
              <strong>{stats.total}</strong>
              <span>puzzles</span>
            </div>
            <div>
              <strong>{stats.learned}</strong>
              <span>superados</span>
            </div>
          </section>

          {finished && (
            <p className="reward">
              Sesión completada · {due.length === 0 ? 'todo al día' : `${due.length} por repasar`}
            </p>
          )}

          {due.length > 0 ? (
            <button type="button" className="btn primary wide" onClick={() => start(due)}>
              Practicar pendientes ({due.length})
            </button>
          ) : (
            <>
              <p className="tiny muted">
                Todo al día{nextAt ? ` · próximo repaso ${formatDue(nextAt)}` : ''}.
              </p>
              <button
                type="button"
                className="btn ghost wide"
                onClick={() => start(puzzles.filter((puzzle) => schedules[puzzle.id]))}
              >
                Repasar igualmente
              </button>
            </>
          )}

          <div className="list mistake-list">
            {puzzles.map((puzzle) => {
              const entry = schedules[puzzle.id]
              const status = !entry
                ? 'nuevo'
                : entry.due && entry.due > Date.now()
                  ? `repaso ${formatDue(entry.due)}`
                  : 'toca hoy'
              return (
                <button
                  type="button"
                  key={puzzle.id}
                  className="gambit-card mistake-row"
                  onClick={() => start([puzzle])}
                >
                  <div className="gambit-top">
                    <span className="gambit-name">
                      Jugada {puzzle.moveNo} · {puzzle.color === 'w' ? 'blancas' : 'negras'}
                    </span>
                    <span className={`report-tag ${puzzle.loss >= 500 ? 'bad' : 'warn'}`}>
                      −{pawns(puzzle.loss)} peones
                    </span>
                  </div>
                  <p className="gambit-idea">
                    De tu partida del {shortDate(puzzle.date)} · jugaste{' '}
                    {withSan(moveWords(puzzle.fen, puzzle.played), puzzle.played, showSan)}
                  </p>
                  <div className="gambit-meta">
                    <span>{puzzle.mode === 'coach' ? 'Coach' : 'Partida única'}</span>
                    <span className={status === 'nuevo' || status === 'toca hoy' ? 'ok' : ''}>
                      {status}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}

function PuzzleTrainer({ puzzle, progress, hasNext, position, onNext, onExit }) {
  const showSan = useShowSan()
  const [chess] = useState(() => new Chess(puzzle.fen))
  const [fen, setFen] = useState(puzzle.fen)
  const [selected, setSelected] = useState(null)
  const [attempts, setAttempts] = useState(0)
  const [result, setResult] = useState(null)
  const [message, setMessage] = useState('')

  const solution = useMemo(() => {
    try {
      const probe = new Chess(puzzle.fen)
      const move = probe.move(puzzle.solution)
      return {
        san: move?.san ?? puzzle.solution,
        from: move?.from ?? null,
        to: move?.to ?? null,
        text: moveWords(puzzle.fen, move?.san ?? puzzle.solution),
        idea: move ? moveIdea(probe, move) : '',
      }
    } catch {
      return { san: puzzle.solution, from: null, to: null, text: moveWords(puzzle.fen, puzzle.solution), idea: '' }
    }
  }, [puzzle])

  const side = puzzle.color === 'w' ? 'blancas' : 'negras'
  const targets = selected
    ? chess.moves({ square: selected, verbose: true }).map((move) => move.to)
    : []

  function finishSolved(firstTry) {
    const prefix = firstTry ? 'Correcto' : 'Bien'
    setResult('solved')
    setMessage(
      `${prefix}. Era ${withSan(solution.text, solution.san, showSan)}${solution.idea ? `: ${lowerFirst(solution.idea)}` : ''}.`,
    )
    gradePuzzle(puzzle.id, { solved: true, firstTry })
    progress.addMistake?.(puzzle.id)
  }

  function reveal() {
    if (result) return
    setResult('failed')
    setMessage(
      `La jugada era ${withSan(solution.text, solution.san, showSan)}${solution.idea ? `: ${lowerFirst(solution.idea)}` : ''}. ` +
        `Habías jugado ${withSan(moveWords(puzzle.fen, puzzle.played), puzzle.played, showSan)}, que costó ${pawns(puzzle.loss)} peones de evaluación.`,
    )
    gradePuzzle(puzzle.id, { solved: false, firstTry: false })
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
          played = probe.move({
            from: selected,
            to: square,
            promotion: legal.promotion ?? 'q',
          })
        } catch {
          played = null
        }
        if (!played) return

        if (clean(played.san) === clean(solution.san)) {
          chess.move({ from: selected, to: square, promotion: legal.promotion ?? 'q' })
          setFen(chess.fen())
          setSelected(null)
          finishSolved(attempts === 0)
          return
        }

        setSelected(null)
        const tries = attempts + 1
        setAttempts(tries)
        if (tries >= 2) {
          reveal()
        } else {
          setMessage(
            'Esa no es la mejor jugada. Revisa jaques, capturas y piezas sin defender, y prueba otra vez.',
          )
        }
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
    <>
      <header className="detail-head">
        <p className="eyebrow">
          Error grave · {side} · {position}
        </p>
        <h1>Encuentra la mejor jugada</h1>
        <p className="lead small">
          Jugada {puzzle.moveNo} de tu partida del {shortDate(puzzle.date)}. Jugaste{' '}
          {puzzle.played} y se escaparon {pawns(puzzle.loss)} peones: ahora te toca a ti.
        </p>
      </header>

      <div className="board-wrap">
        <Board
          fen={fen}
          orientation={puzzle.color}
          selected={selected}
          targets={targets}
          lastMove={result ? { from: solution.from, to: solution.to } : null}
          highlights={result ? [solution.from, solution.to].filter(Boolean) : []}
          interactive={!result}
          onSquare={onSquare}
          label="Puzzle de tu error"
        />
      </div>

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
          <button type="button" className="btn ghost small" onClick={onExit}>
            Salir
          </button>
        </div>
      )}

      {result && (
        <>
          <section className="card">
            <h2>La jugada correcta</h2>
            <p>
              <strong className="ok">{capitalize(solution.text)}</strong>
              {showSan && <span className="move-san"> ({solution.san})</span>}
              {solution.idea ? ` · ${upperFirst(solution.idea)}.` : '.'}
            </p>
            <p className="tiny muted">
              Lo que jugaste: {puzzle.played} (−{pawns(puzzle.loss)} peones).
            </p>
          </section>
          <button type="button" className="btn primary wide" onClick={onNext}>
            {hasNext ? 'Siguiente puzzle' : 'Terminar sesión'}
          </button>
          <button type="button" className="btn ghost wide" onClick={onExit}>
            Volver a mis errores
          </button>
        </>
      )}
    </>
  )
}
