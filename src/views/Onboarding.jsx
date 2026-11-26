import { useState } from 'react'
import Board from '../components/Board.jsx'
import { setShowSan, useShowSan } from '../lib/settings.js'

const PIECES = [
  ['♟', 'Peón', 'Avanza una casilla hacia delante. Captura en diagonal.'],
  ['♞', 'Caballo', 'Salta en forma de L: dos casillas y una al costado.'],
  ['♝', 'Alfil', 'Se mueve en diagonal y nunca cambia de color de casilla.'],
  ['♜', 'Torre', 'Se mueve en línea recta: filas y columnas.'],
  ['♛', 'Dama', 'La más fuerte: combina torre y alfil.'],
  ['♚', 'Rey', 'Una casilla en cualquier dirección. No puede quedar en jaque.'],
]

const EMPTY_FEN = '8/8/8/8/8/8/8/8 w - - 0 1'
const MATE_FEN = 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3'

const STEPS = 5

export default function Onboarding({ onClose }) {
  const [step, setStep] = useState(0)
  const showSan = useShowSan()

  function finish() {
    onClose()
  }

  function next() {
    if (step + 1 >= STEPS) finish()
    else setStep(step + 1)
  }

  return (
    <div
      className="onboarding"
      role="dialog"
      aria-modal="true"
      aria-label="Tutorial para principiantes"
    >
      <div className="onboarding-panel">
        <header className="onboarding-top">
          <span className="tiny muted">
            Primeros pasos · {step + 1} de {STEPS}
          </span>
          <button type="button" className="back" onClick={finish}>
            Saltar
          </button>
        </header>

        <div className="onboarding-body">
          {step === 0 && (
            <section>
              <p className="eyebrow">Bienvenido a Only Chess</p>
              <h1>Aprende ajedrez desde cero</h1>
              <p className="lead small">
                No hace falta saber nada. En este tutorial vas a conocer las piezas, cómo se
                nombran las casillas y cuándo termina una partida. Después, el coach te explica
                cada jugada en palabras.
              </p>
              <ul className="onboarding-list">
                <li>Piezas y cómo se mueve cada una.</li>
                <li>Casillas: qué significa «e4».</li>
                <li>Jaque y jaque mate.</li>
                <li>Cómo leer una jugada, si querés la notación.</li>
              </ul>
            </section>
          )}

          {step === 1 && (
            <section>
              <p className="eyebrow">Las piezas</p>
              <h1>Quién hace qué</h1>
              <p className="muted small-text">
                Cada bando tiene las mismas piezas. Las blancas empiezan la partida.
              </p>
              <div className="piece-grid">
                {PIECES.map(([glyph, name, text]) => (
                  <article key={name} className="piece-card">
                    <span className="piece-glyph" aria-hidden="true">
                      {glyph}
                    </span>
                    <div>
                      <strong>{name}</strong>
                      <p className="tiny muted">{text}</p>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          {step === 2 && (
            <section>
              <p className="eyebrow">Las casillas</p>
              <h1>Cada casilla tiene nombre</h1>
              <p className="muted small-text">
                Las columnas se llaman de la <strong>a</strong> a la <strong>h</strong> y las
                filas del <strong>1</strong> al <strong>8</strong>. El nombre se lee columna +
                fila: la casilla marcada es <strong>e4</strong>.
              </p>
              <div className="mini-board">
                <Board
                  fen={EMPTY_FEN}
                  orientation="w"
                  highlights={['e4']}
                  interactive={false}
                  label="Tablero con la casilla e4 marcada"
                />
              </div>
              <p className="tiny muted center">
                e4 = columna e, fila 4. Así se nombra cualquier casilla, por ejemplo d5 o g7.
              </p>
            </section>
          )}

          {step === 3 && (
            <section>
              <p className="eyebrow">Cómo termina una partida</p>
              <h1>Jaque y jaque mate</h1>
              <p className="muted small-text">
                <strong>Jaque</strong> es cuando el rey está amenazado: hay que defenderlo,
                moverlo o capturar la pieza que ataca. <strong>Jaque mate</strong> es cuando no
                hay ninguna forma de salvarlo: la partida termina ahí.
              </p>
              <div className="mini-board">
                <Board
                  fen={MATE_FEN}
                  orientation="w"
                  highlights={['h4', 'e1']}
                  interactive={false}
                  label="Posición de jaque mate: la dama negra en h4 da mate al rey blanco"
                />
              </div>
              <p className="tiny muted center">
                La dama negra en h4 da jaque al rey blanco y no tiene escapatoria: es jaque
                mate.
              </p>
            </section>
          )}

          {step === 4 && (
            <section>
              <p className="eyebrow">Las jugadas</p>
              <h1>Primero en palabras</h1>
              <p className="muted small-text">
                En Only Chess las jugadas se explican con el nombre de la pieza y sus casillas:
              </p>
              <div className="notation-example">
                <strong>El caballo de g5 a f7 y da jaque mate</strong>
                {showSan && (
                  <span className="move-san notation-san">Notación: Nf7#</span>
                )}
              </div>
              <p className="tiny muted">
                La notación es el idioma corto del ajedrez: <strong>N</strong> es caballo,{' '}
                <strong>B</strong> alfil, <strong>R</strong> torre, <strong>Q</strong> dama y{' '}
                <strong>K</strong> rey. Es opcional: podés activarla cuando quieras.
              </p>
              <button
                type="button"
                className="btn ghost wide"
                aria-pressed={showSan}
                onClick={() => setShowSan(!showSan)}
              >
                {showSan ? 'Ocultar la notación' : 'Mostrar también la notación'}
              </button>
              <p className="tiny muted center">
                Puedes cambiarlo después en Inicio → Ajustes.
              </p>
            </section>
          )}
        </div>

        <footer className="onboarding-foot">
          <div className="onboarding-dots" aria-hidden="true">
            {Array.from({ length: STEPS }, (_, index) => (
              <i key={index} className={index === step ? 'active' : ''} />
            ))}
          </div>
          <div className="onboarding-actions">
            {step > 0 && (
              <button type="button" className="btn ghost small" onClick={() => setStep(step - 1)}>
                Atrás
              </button>
            )}
            <button type="button" className="btn primary" onClick={next}>
              {step + 1 >= STEPS ? 'Empezar a entrenar' : 'Siguiente'}
            </button>
          </div>
        </footer>
      </div>
    </div>
  )
}
