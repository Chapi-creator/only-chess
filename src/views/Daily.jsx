import { useMemo, useState } from 'react'
import { Chess } from 'chess.js'
import Trainer from '../components/Trainer.jsx'
import PositionSolver from '../components/PositionSolver.jsx'
import { puzzles } from '../data/content.js'
import { mateDrills } from '../data/mates.js'
import { openings } from '../data/library.js'
import { buildMistakePuzzles, dueMistakes, readSchedules } from '../lib/mistakePuzzles.js'
import { moveIdea } from '../lib/coachAnalysis.js'
import { pawns } from '../lib/coach.js'
import { dailyStreak, daySeed, todayKey } from '../lib/daily.js'

const STRIP = /[+#!?]/g

const STEPS = [
  { id: 'tactic', label: 'Táctica' },
  { id: 'mate', label: 'Mate' },
  { id: 'opening', label: 'Apertura' },
  { id: 'mistake', label: 'Tu error' },
]

export default function Daily({ progress, onExit }) {
  const today = todayKey()
  const seed = daySeed(today)

  const tactic = puzzles[seed % puzzles.length]
  const mate = mateDrills[Math.floor(seed / 7) % mateDrills.length]
  const opening = openings[Math.floor(seed / 13) % openings.length]

  const mistakes = useMemo(() => {
    const all = buildMistakePuzzles()
    return dueMistakes(all, readSchedules())
  }, [])
  const mistake = mistakes.length ? mistakes[Math.floor(seed / 17) % mistakes.length] : null

  const mistakeIdea = useMemo(() => {
    if (!mistake) return ''
    try {
      const chess = new Chess(mistake.fen)
      const move = chess.move(mistake.solution)
      return move ? moveIdea(chess, move) : ''
    } catch {
      return ''
    }
  }, [mistake])

  const tacticSide = useMemo(() => {
    const chess = new Chess()
    tactic.setup.forEach((san) => chess.move(san.replace(STRIP, '')))
    return chess.turn()
  }, [tactic])

  const [step, setStep] = useState(0)
  const [ready, setReady] = useState(false)
  const [finished, setFinished] = useState(false)

  const current = STEPS[step]
  const streak = dailyStreak(progress.daily)
  const doneToday = progress.daily.includes(today)
  const shownStreak = finished && !doneToday ? dailyStreak([...progress.daily, today]) : streak

  function next() {
    if (step + 1 >= STEPS.length) {
      setFinished(true)
      progress.addDaily(today)
      return
    }
    setStep(step + 1)
    setReady(false)
  }

  function restart() {
    setStep(0)
    setReady(false)
    setFinished(false)
  }

  if (finished) {
    return (
      <div className="view">
        <button type="button" className="back" onClick={onExit}>
          ‹ Inicio
        </button>

        <header className="page-head">
          <p className="eyebrow">Sesión de hoy</p>
          <h1>Sesión completada</h1>
          <p className="lead small">
            Táctica, mate, apertura y un error tuyo. Quince minutos hoy valen más que tres horas
            el domingo.
          </p>
        </header>

        <section className="card daily-done">
          <div>
            <strong className="accuracy">{shownStreak}</strong>
            <span>{shownStreak === 1 ? 'día de racha' : 'días de racha'}</span>
          </div>
          <p className="reward">Sesión diaria completada · +30 XP</p>
        </section>

        <button type="button" className="btn primary wide" onClick={onExit}>
          Volver al inicio
        </button>
        <button type="button" className="btn ghost wide" onClick={restart}>
          Repetir la sesión
        </button>
      </div>
    )
  }

  return (
    <div className="view">
      <div className="game-top">
        <button type="button" className="back" onClick={onExit}>
          ‹ Inicio
        </button>
        <span className="tiny muted">Paso {step + 1} de {STEPS.length}</span>
      </div>

      <header className="page-head daily-head">
        <p className="eyebrow">Sesión de hoy · 10–15 min</p>
        <h1>Entrenamiento guiado</h1>
        <div className="daily-steps">
          {STEPS.map((item, index) => (
            <span
              key={item.id}
              className={`daily-step ${index < step ? 'done' : ''} ${index === step ? 'active' : ''}`}
            >
              {item.label}
            </span>
          ))}
        </div>
        <div className="bar big" aria-hidden="true">
          <i style={{ width: `${(step / STEPS.length) * 100}%` }} />
        </div>
      </header>

      {current.id === 'tactic' && (
        <section className="card">
          <div className="card-head">
            <h2>{tactic.title}</h2>
            <span className="tiny muted">{tactic.theme}</span>
          </div>
          <p className="tiny muted">{tactic.objective}</p>
          <Trainer
            key={tactic.id}
            startMoves={tactic.setup}
            line={tactic.solution}
            side={tacticSide}
            orientation={tacticSide}
            label={`Táctica: ${tactic.title}`}
            onComplete={() => setReady(true)}
          />
          <p className="daily-why">{tactic.lesson}</p>
          {ready && (
            <button type="button" className="btn primary wide" onClick={next}>
              Continuar
            </button>
          )}
        </section>
      )}

      {current.id === 'mate' && (
        <section className="card">
          <div className="card-head">
            <h2>{mate.title}</h2>
            <span className="tiny muted">{mate.piece}</span>
          </div>
          <p className="tiny muted">Encuentra el mate en una jugada.</p>
          <PositionSolver
            key={mate.id}
            fen={mate.fen}
            solution={mate.solution}
            color={mate.fen.split(' ')[1] ?? 'w'}
            title={`Mate: ${mate.title}`}
            idea={mate.idea}
            onDone={() => setReady(true)}
          />
          {ready && (
            <button type="button" className="btn primary wide" onClick={next}>
              Continuar
            </button>
          )}
        </section>
      )}

      {current.id === 'opening' && (
        <section className="card">
          <div className="card-head">
            <h2>{opening.name}</h2>
            <span className="tiny muted">{opening.eco}</span>
          </div>
          <p className="tiny muted">{opening.idea}</p>
          <p className="drill">
            <strong>Plan:</strong> {opening.plan}
          </p>
          <Trainer
            key={opening.id}
            line={opening.line}
            side={opening.side}
            orientation={opening.side}
            label={`Apertura: ${opening.name}`}
            onComplete={() => setReady(true)}
          />
          {ready && (
            <button type="button" className="btn primary wide" onClick={next}>
              Continuar
            </button>
          )}
        </section>
      )}

      {current.id === 'mistake' &&
        (mistake ? (
          <section className="card">
            <div className="card-head">
              <h2>Tu error, otra vez</h2>
              <span className="report-tag bad">−{pawns(mistake.loss)} peones</span>
            </div>
            <p className="tiny muted">
              Jugada {mistake.moveNo} de tu partida. Jugaste {mistake.played}: encuentra ahora la
              jugada que debías hacer.
            </p>
            <PositionSolver
              key={mistake.id}
              fen={mistake.fen}
              solution={mistake.solution}
              color={mistake.color}
              title="Puzzle de tu error"
              idea={mistakeIdea}
              onDone={() => setReady(true)}
            />
            {ready && (
              <button type="button" className="btn primary wide" onClick={next}>
                Continuar
              </button>
            )}
          </section>
        ) : (
          <section className="card prose">
            <h2>Sin errores pendientes</h2>
            <p className="tiny muted">
              Cuando analices una partida con errores graves, aquí aparecerá uno para repasar.
              Hoy puedes terminar la sesión con los otros tres bloques.
            </p>
            <button type="button" className="btn primary wide" onClick={next}>
              Terminar sesión
            </button>
          </section>
        ))}
    </div>
  )
}
