import { useState } from 'react'
import { concepts } from '../data/content.js'
import { GM_LESSONS } from '../data/gmPrinciples.js'
import ConceptBoard from '../components/ConceptBoard.jsx'

export default function Concepts() {
  const [open, setOpen] = useState(concepts[0].n)

  return (
    <div className="view">
      <header className="page-head">
        <p className="eyebrow">Principios de maestro</p>
        <h1>Conceptos</h1>
        <p className="lead small">
          El cálculo gana partidas; los principios deciden cuáles merece la pena calcular.
        </p>
      </header>

      <div className="list">
        {concepts.map((c) => {
          const isOpen = open === c.n
          return (
            <article key={c.n} className={`concept ${isOpen ? 'open' : ''}`}>
              <button
                type="button"
                className="concept-head"
                onClick={() => setOpen(isOpen ? null : c.n)}
                aria-expanded={isOpen}
              >
                <span className="concept-n">{c.n}</span>
                <span className="concept-title">{c.title}</span>
                <span className="chev">{isOpen ? '−' : '+'}</span>
              </button>
              {isOpen && (
                <div className="concept-body">
                  <p>{c.body}</p>
                  {c.example && <ConceptBoard example={c.example} title={c.title} />}
                  <p className="drill">
                    <strong>Ejercicio:</strong> {c.drill}
                  </p>
                </div>
              )}
            </article>
          )
        })}
      </div>

      <section className="card prose">
        <h2>Lecciones de las escuelas</h2>
        <p>
          El coach usa estas ideas de los grandes maestros para explicarte cada posición:
          desarrollo, centro, seguridad del rey, profilaxis, iniciativa y técnica de finales.
        </p>
        <ul className="gm-lessons">
          {GM_LESSONS.map((lesson) => (
            <li key={lesson.id}>
              <strong>{lesson.author}</strong>
              <span>{lesson.text}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="card prose">
        <h2>El hábito del GM</h2>
        <p>
          Los grandes maestros no calculan más que tú por tener un don: han convertido los
          patrones en reflejos. Un gambito, una táctica y un principio al día construyen ese
          reflejo más rápido que jugar partidas rápidas sin revisar nada.
        </p>
      </section>
    </div>
  )
}
