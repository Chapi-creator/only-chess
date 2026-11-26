import { useMemo, useState } from 'react'
import { Chess } from 'chess.js'
import { puzzles } from '../data/content.js'
import Trainer from '../components/Trainer.jsx'

const strip = (san) => san.replace(/[+#!?]/g, '')
const STARS = ['', '●', '●●', '●●●']

export default function Tactics({ progress }) {
  const [activeId, setActiveId] = useState(null)
  const [round, setRound] = useState(0)
  const [justDone, setJustDone] = useState(false)

  const active = puzzles.find((p) => p.id === activeId) ?? null

  const startSide = useMemo(() => {
    if (!active) return 'w'
    const game = new Chess()
    active.setup.forEach((m) => game.move(strip(m)))
    return game.turn()
  }, [active])

  if (active) {
    return (
      <div className="view">
        <button type="button" className="back" onClick={() => setActiveId(null)}>
          ‹ Tácticas
        </button>

        <header className="detail-head">
          <p className="eyebrow">
            {active.theme} · dificultad {STARS[active.difficulty]}
          </p>
          <h1>{active.title}</h1>
          <p className="lead small">{active.objective}</p>
        </header>

        <section className="card">
          <Trainer
            key={`${active.id}-${round}`}
            startMoves={active.setup}
            line={active.solution}
            side={startSide}
            orientation={startSide}
            label={`Táctica: ${active.title}`}
            onComplete={() => {
              progress.addPuzzle(active.id)
              setJustDone(true)
            }}
          />
          {justDone && <p className="reward">Táctica resuelta · +25 XP</p>}
          <button
            type="button"
            className="btn ghost small wide"
            onClick={() => {
              setRound((r) => r + 1)
              setJustDone(false)
            }}
          >
            Intentar de nuevo
          </button>
        </section>

        <section className="card prose">
          <h2>Por qué funciona</h2>
          <p>{active.lesson}</p>
        </section>
      </div>
    )
  }

  return (
    <div className="view">
      <header className="page-head">
        <p className="eyebrow">Entrenamiento diario</p>
        <h1>Tácticas</h1>
        <p className="lead small">
          Mates, sacrificios y secuencias forzadas. Calcula en tu cabeza y luego juega.
        </p>
      </header>

      <div className="list">
        {puzzles.map((p) => (
          <button
            type="button"
            key={p.id}
            className="gambit-card"
            onClick={() => {
              setActiveId(p.id)
              setJustDone(false)
            }}
          >
            <div className="gambit-top">
              <span className="gambit-name">{p.title}</span>
              <span className="stars">{STARS[p.difficulty]}</span>
            </div>
            <p className="gambit-idea">{p.objective}</p>
            <div className="gambit-meta">
              <span>{p.theme}</span>
              {progress.puzzles.includes(p.id) ? (
                <span className="done">✓ resuelta</span>
              ) : (
                <span>sin resolver</span>
              )}
            </div>
          </button>
        ))}
      </div>

      <p className="tiny muted center">
        Consejo: cuenta los jaques y las piezas sin defender antes de tocar el tablero.
      </p>
    </div>
  )
}
