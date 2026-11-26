import { useState } from 'react'
import { gambits } from '../data/content.js'
import Trainer from '../components/Trainer.jsx'

export default function Gambits({ progress }) {
  const [filter, setFilter] = useState('all')
  const [activeId, setActiveId] = useState(null)
  const [round, setRound] = useState(0)
  const [justDone, setJustDone] = useState(false)

  const active = gambits.find((g) => g.id === activeId) ?? null
  const list = gambits.filter((g) => filter === 'all' || g.side === filter)

  if (active) {
    const pairs = []
    for (let i = 0; i < active.line.length; i += 2) {
      pairs.push([active.line[i], active.line[i + 1]])
    }
    return (
      <div className="view">
        <button type="button" className="back" onClick={() => setActiveId(null)}>
          ‹ Gambitos
        </button>

        <header className="detail-head">
          <p className="eyebrow">
            {active.eco} · {active.level}
          </p>
          <h1>{active.name}</h1>
          <div className="badges">
            <span className={`badge ${active.side === 'w' ? 'light-badge' : 'dark-badge'}`}>
              {active.side === 'w' ? 'Juegan blancas' : 'Juegan negras'}
            </span>
            {progress.gambits.includes(active.id) && <span className="badge done-badge">Entrenado</span>}
          </div>
        </header>

        <section className="card prose">
          <h2>La idea</h2>
          <p>{active.idea}</p>
          <p className="clave">{active.clave}</p>
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Practica la línea</h2>
            <span className="tiny muted">Tú juegas {active.side === 'w' ? 'blancas' : 'negras'}</span>
          </div>
          <Trainer
            key={`${active.id}-${round}`}
            line={active.line}
            side={active.side}
            orientation={active.side}
            label={`Practica el ${active.name}`}
            onComplete={() => {
              progress.addGambit(active.id)
              setJustDone(true)
            }}
          />
          {justDone && (
            <p className="reward">Línea completada · +20 XP por aprender el gambito.</p>
          )}
          <button
            type="button"
            className="btn ghost small wide"
            onClick={() => {
              setRound((r) => r + 1)
              setJustDone(false)
            }}
          >
            Repetir desde el inicio
          </button>
        </section>

        <section className="card">
          <h2>La línea</h2>
          <ol className="moves">
            {pairs.map(([white, black], i) => (
              <li key={i}>
                <span className="num">{i + 1}.</span>
                <span>{white}</span>
                <span>{black ?? ''}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="card">
          <h2>Trampas y avisos</h2>
          <ul className="bullets">
            {active.trampas.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </section>
      </div>
    )
  }

  return (
    <div className="view">
      <header className="page-head">
        <p className="eyebrow">Laboratorio de aperturas</p>
        <h1>Gambitos</h1>
        <p className="lead small">
          Entrega material con intención: cada línea aquí se entrena moviendo las piezas.
        </p>
      </header>

      <div className="chips" role="tablist" aria-label="Filtrar gambitos">
        {[
          ['all', 'Todos'],
          ['w', 'Con blancas'],
          ['b', 'Con negras'],
        ].map(([id, label]) => (
          <button
            type="button"
            key={id}
            role="tab"
            aria-selected={filter === id}
            className={`chip ${filter === id ? 'active' : ''}`}
            onClick={() => setFilter(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="list">
        {list.map((g) => (
          <button
            type="button"
            key={g.id}
            className="gambit-card"
            onClick={() => {
              setActiveId(g.id)
              setJustDone(false)
            }}
          >
            <div className="gambit-top">
              <span className="gambit-name">{g.name}</span>
              <span className={`side-dot ${g.side}`} aria-label={g.side === 'w' ? 'blancas' : 'negras'} />
            </div>
            <p className="gambit-idea">{g.clave}</p>
            <div className="gambit-meta">
              <span>{g.level}</span>
              <span>{g.line.length} jugadas</span>
              {progress.gambits.includes(g.id) && <span className="done">✓ entrenado</span>}
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}
