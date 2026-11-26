import { useState } from 'react'
import Trainer from '../components/Trainer.jsx'
import Concepts from './Concepts.jsx'
import { endings, modes, openings, structures, styles } from '../data/library.js'

const TABS = [
  ['principios', 'Principios'],
  ['estilos', 'Estilos'],
  ['modos', 'Modos'],
  ['aperturas', 'Aperturas'],
  ['estructuras', 'Estructuras'],
  ['finales', 'Finales'],
]

function OpeningCard({ opening, practiced, onPractice }) {
  const [open, setOpen] = useState(false)
  const [practice, setPractice] = useState(false)

  return (
    <article className={`concept ${open ? 'open' : ''}`}>
      <button type="button" className="concept-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="concept-n">{opening.eco.split('–')[0]}</span>
        <span className="concept-title">{opening.name}</span>
        <span className="chev">{open ? '−' : '+'}</span>
      </button>
      {open && (
        <div className="concept-body">
          <p>{opening.idea}</p>
          <p className="drill">
            <strong>Plan:</strong> {opening.plan}
          </p>
          <p className="tiny muted">
            Juegan {opening.side === 'w' ? 'blancas' : 'negras'} · {opening.line.length} jugadas
          </p>
          <div className="opening-actions">
            <button
              type="button"
              className="btn ghost small"
              onClick={() => {
                setPractice(!practice)
                if (!practice) onPractice()
              }}
            >
              {practice ? 'Ocultar tablero' : 'Practicar esta apertura'}
            </button>
            {practiced && <span className="tiny ok">✓ practicada</span>}
          </div>
          {practice && (
            <div className="opening-practice">
              <Trainer
                line={opening.line}
                side={opening.side}
                orientation={opening.side}
                label={`Practica la ${opening.name}`}
                onComplete={onPractice}
              />
            </div>
          )}
        </div>
      )}
    </article>
  )
}

export default function Academy() {
  const [tab, setTab] = useState('principios')
  const [practiced, setPracticed] = useState([])
  const [openStyle, setOpenStyle] = useState(styles[0].id)

  return (
    <div className="view">
      <div className="chips wrap academy-tabs" role="tablist" aria-label="Contenido de academia">
        {TABS.map(([id, label]) => (
          <button
            type="button"
            key={id}
            role="tab"
            aria-selected={tab === id}
            className={`chip ${tab === id ? 'active' : ''}`}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'principios' && <Concepts />}

      {tab === 'estilos' && (
        <div className="view">
          <header className="page-head">
            <p className="eyebrow">Escuelas de ajedrez</p>
            <h1>Estilos de juego</h1>
            <p className="lead small">
              No existe un único camino a maestro. Reconoce tu estilo natural y entrena los
              que te faltan: los grandes dominan más de uno.
            </p>
          </header>
          <div className="list">
            {styles.map((style) => {
              const open = openStyle === style.id
              return (
                <article key={style.id} className={`concept ${open ? 'open' : ''}`}>
                  <button
                    type="button"
                    className="concept-head"
                    onClick={() => setOpenStyle(open ? null : style.id)}
                    aria-expanded={open}
                  >
                    <span className="concept-n">◆</span>
                    <span className="concept-title">{style.name}</span>
                    <span className="chev">{open ? '−' : '+'}</span>
                  </button>
                  {open && (
                    <div className="concept-body">
                      <p className="style-tagline">{style.tagline}</p>
                      <p>{style.body}</p>
                      <p className="tiny muted">
                        <strong>Fortalezas:</strong> {style.strengths.join(' · ')}
                      </p>
                      <p className="drill">
                        <strong>Entrenamiento:</strong> {style.training}
                      </p>
                      <p className="tiny muted">
                        <strong>Aperturas:</strong> {style.opening}
                      </p>
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        </div>
      )}

      {tab === 'modos' && (
        <div className="view">
          <header className="page-head">
            <p className="eyebrow">Ritmos de juego</p>
            <h1>Modos de juego</h1>
            <p className="lead small">
              Cada control de tiempo entrena una habilidad distinta. Elegir bien el formato es
              parte del entrenamiento.
            </p>
          </header>
          <div className="list">
            {modes.map((mode) => (
              <article key={mode.id} className="card mode-card">
                <div className="mode-head">
                  <h2>{mode.name}</h2>
                  <span className="clock-badge">{mode.clock}</span>
                </div>
                <p>{mode.body}</p>
                <p className="tiny muted">
                  <strong>Entrena:</strong> {mode.trains}
                </p>
                <p className="tiny muted">
                  <strong>Cuándo:</strong> {mode.when}
                </p>
              </article>
            ))}
          </div>
        </div>
      )}

      {tab === 'aperturas' && (
        <div className="view">
          <header className="page-head">
            <p className="eyebrow">Repertorio esencial</p>
            <h1>Aperturas</h1>
            <p className="lead small">
              Ocho aperturas con idea y plan, no solo jugadas. Cada una se puede entrenar en
              el tablero.
            </p>
          </header>
          <div className="list">
            {openings.map((opening) => (
              <OpeningCard
                key={opening.id}
                opening={opening}
                practiced={practiced.includes(opening.id)}
                onPractice={() =>
                  setPracticed((list) =>
                    list.includes(opening.id) ? list : [...list, opening.id],
                  )
                }
              />
            ))}
          </div>
        </div>
      )}

      {tab === 'estructuras' && (
        <div className="view">
          <header className="page-head">
            <p className="eyebrow">Formaciones de peones</p>
            <h1>Estructuras</h1>
            <p className="lead small">
              La formación de peones decide dónde se ataca y qué piezas valen más. Reconoce
              la estructura y el plan aparece casi solo.
            </p>
          </header>
          <div className="list">
            {structures.map((structure) => (
              <article key={structure.id} className="card prose">
                <h2>{structure.name}</h2>
                <p className="style-tagline">{structure.tagline}</p>
                <p>{structure.body}</p>
                <p className="drill">
                  <strong>Plan:</strong> {structure.plan}
                </p>
                <p className="tiny muted">
                  <strong>Aparece en:</strong> {structure.openings}
                </p>
              </article>
            ))}
          </div>
        </div>
      )}

      {tab === 'finales' && (
        <div className="view">
          <header className="page-head">
            <p className="eyebrow">La técnica que decide</p>
            <h1>Finales esenciales</h1>
            <p className="lead small">
              Los finales son donde se convierten las ventajas. Cuatro posiciones que hay que
              saber de memoria.
            </p>
          </header>
          <div className="list">
            {endings.map((ending) => (
              <article key={ending.id} className="card prose">
                <h2>{ending.name}</h2>
                <p className="style-tagline">{ending.tagline}</p>
                <p>{ending.body}</p>
              </article>
            ))}
          </div>
        </div>
      )}

      <footer className="foot">
        <p>
          Análisis con Stockfish 19 (GPLv3), compilado a WebAssembly por stockfish.js. Tu
          progreso se guarda en este dispositivo.
        </p>
      </footer>
    </div>
  )
}
