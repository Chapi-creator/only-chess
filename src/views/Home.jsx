import { useState } from 'react'
import { gambits, puzzles } from '../data/content.js'
import { checkDrills, mateDrills } from '../data/mates.js'
import { levelFor } from '../lib/progress.js'
import { estimateRating, levelLabel } from '../lib/rating.js'
import { dailyStreak, todayKey } from '../lib/daily.js'
import { readDailySession } from '../lib/dailySession.js'
import { backupSummary, buildBackupText, parseBackup, restoreBackup } from '../lib/backup.js'
import { copyText, downloadText } from '../lib/pgn.js'
import { setShowSan, useShowSan } from '../lib/settings.js'
import Daily from './Daily.jsx'

const OUTCOMES = { win: 'Victoria', loss: 'Derrota', draw: 'Tablas' }
const cap = (text) => (text ? text[0].toUpperCase() + text.slice(1) : text)
const moveLabel = (moves) => {
  const count = Math.ceil((moves ?? 0) / 2)
  return `${count} jugada${count === 1 ? '' : 's'}`
}
const fmtDate = (iso) => {
  try {
    return new Date(iso).toLocaleDateString('es', { day: '2-digit', month: 'short' })
  } catch {
    return ''
  }
}

export default function Home({ progress, go, onShowTutorial }) {
  const showSan = useShowSan()
  const [dailyOpen, setDailyOpen] = useState(false)
  const [backupOpen, setBackupOpen] = useState(false)
  const [backupText, setBackupText] = useState('')
  const [backupMsg, setBackupMsg] = useState('')
  const [backupError, setBackupError] = useState('')
  const level = levelFor(progress.xp)
  const totalChallenges = gambits.length + puzzles.length + mateDrills.length + checkDrills.length
  const solvedChallenges =
    progress.gambits.length + progress.puzzles.length + progress.mates.length
  const bestAccuracy = progress.games.reduce(
    (best, game) => Math.max(best, game.accuracy ?? 0),
    0,
  )
  const played = progress.games.length
  const wins = progress.games.filter((game) => game.outcome === 'win').length
  const draws = progress.games.filter((game) => game.outcome === 'draw').length
  const recent = progress.games.slice(-5).reverse()
  const estimate = estimateRating(progress.games)
  const streak = dailyStreak(progress.daily)
  const today = todayKey()
  const todayDone = progress.daily.includes(today)
  const session = readDailySession(today)
  const dailyDoneCount = todayDone ? 4 : (session?.done ?? []).filter(Boolean).length

  if (dailyOpen) {
    return <Daily progress={progress} onExit={() => setDailyOpen(false)} />
  }

  async function exportBackup() {
    const text = buildBackupText()
    const downloaded = downloadText('only-chess-copia.json', text, 'application/json')
    const copied = await copyText(text)
    setBackupMsg(
      copied
        ? 'Copia exportada y copiada al portapapeles. Guárdala en un lugar seguro.'
        : downloaded
          ? 'Copia exportada en only-chess-copia.json.'
          : 'No pude descargar el archivo.',
    )
    setBackupError('')
  }

  async function onBackupFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const text = await file.text()
      setBackupText(text)
      setBackupError('')
      setBackupMsg(`Archivo cargado: ${file.name}. Revisa y pulsa Restaurar copia.`)
    } catch {
      setBackupError('No pude leer el archivo.')
    }
  }

  function restoreFromText() {
    try {
      const backup = parseBackup(backupText)
      const summary = backupSummary(backup)
      const ok = window.confirm(
        `Se reemplazará todo el progreso de este dispositivo por la copia: ${summary.games} partidas, ${summary.challenges} retos y ${summary.xp} XP. ¿Continuar?`,
      )
      if (!ok) return
      restoreBackup(backup)
      setBackupMsg('Copia restaurada. La app se reiniciará…')
      setBackupError('')
      setTimeout(() => window.location.reload(), 700)
    } catch (error) {
      setBackupError(error.message)
    }
  }

  return (
    <div className="view">
      <section className="hero">
        <div className="hero-glow" aria-hidden="true" />
        <p className="eyebrow">Only Chess · entrenador de bolsillo</p>
        <h1>
          Piensa como un <em>gran maestro</em>.
        </h1>
        <p className="lead">
          Juega contra un coach que explica cada error, entrena jaques y mates con cada
          pieza, y estudia estilos, modos y aperturas. Todo con un objetivo: pensar como
          ellos.
        </p>
        <div className="hero-actions">
          <button type="button" className="btn primary" onClick={() => go('play')}>
            Jugar contra el coach
          </button>
          <button type="button" className="btn ghost" onClick={() => go('challenges')}>
            Entrenar retos
          </button>
        </div>
      </section>

      <section className="card daily-card">
        <div className="daily-card-head">
          <div>
            <p className="eyebrow">Sesión diaria · 10–15 min</p>
            <h2>
              {todayDone
                ? 'Ya entrenaste hoy'
                : dailyDoneCount > 0
                  ? 'Sesión en curso'
                  : 'Entrena hoy'}
            </h2>
          </div>
          <span className="streak-badge">
            {streak} {streak === 1 ? 'día' : 'días'} de racha
          </span>
        </div>
        <ul className="daily-plan">
          <li>Táctica</li>
          <li>Mate en 1</li>
          <li>Apertura</li>
          <li>Un error tuyo</li>
        </ul>
        {!todayDone && dailyDoneCount > 0 && (
          <p className="tiny muted daily-progress">
            {dailyDoneCount} de 4 bloques completados · puedes retomarla donde la dejaste
          </p>
        )}
        <button type="button" className="btn primary wide" onClick={() => setDailyOpen(true)}>
          {todayDone
            ? 'Repetir la sesión'
            : dailyDoneCount > 0
              ? `Continuar sesión · ${dailyDoneCount} de 4`
              : 'Empezar sesión'}
        </button>
      </section>

      <section className="card xp-card">
        <div className="xp-head">
          <div>
            <p className="eyebrow">Tu nivel</p>
            <h2>{level.name}</h2>
          </div>
          <div className="xp-points">
            <strong>{progress.xp}</strong>
            <span>XP</span>
          </div>
        </div>
        <div className="bar" aria-hidden="true">
          <i style={{ width: `${level.percent}%` }} />
        </div>
        <p className="tiny muted">
          {level.next
            ? `${level.toNext} XP para ${level.next}`
            : 'Nivel máximo alcanzado: sigue puliendo el cálculo.'}
        </p>
      </section>

      <section className="card rating-card">
        <div className="rating-head">
          <div>
            <p className="eyebrow">Nivel de juego estimado</p>
            <h2>
              {estimate.rating ? `${estimate.rating.toLocaleString('es')} Elo` : 'Sin datos'}
            </h2>
          </div>
          <span className="rating-badge">{levelLabel(estimate.level)}</span>
        </div>
        <p className="tiny muted">
          {estimate.rating
            ? `Calculado con ${estimate.games} ${estimate.games === 1 ? 'partida' : 'partidas'}${estimate.accuracy != null ? ` y ${estimate.accuracy}% de precisión media` : ''}. El rival en modo automático juega a este nivel.${estimate.provisional ? ' Todavía es provisional.' : ''}`
            : 'Juega partidas y analízalas: con tus resultados y tu precisión calculo tu nivel y ajusto al rival automáticamente.'}
        </p>
      </section>

      <section className="stat-grid">
        <div className="stat">
          <strong>
            {progress.gambits.length}
            <span>/{gambits.length}</span>
          </strong>
          <p>Gambitos entrenados</p>
        </div>
        <div className="stat">
          <strong>
            {progress.mates.length}
            <span>/{mateDrills.length + checkDrills.length}</span>
          </strong>
          <p>Jaques y mates</p>
        </div>
        <div className="stat">
          <strong>{bestAccuracy ? `${bestAccuracy}%` : '—'}</strong>
          <p>Mejor precisión</p>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Últimas partidas</h2>
          {played > 0 && (
            <p className="tiny muted">
              {wins} victorias · {draws} tablas · {played} partidas
            </p>
          )}
        </div>
        {played === 0 ? (
          <p className="tiny muted">
            Juega tu primera partida y aquí verás el resultado, el nivel y la precisión de
            cada una.
          </p>
        ) : (
          <div className="history-list">
            {recent.map((game, index) => (
              <div key={`${game.date}-${index}`} className="history-row">
                <span
                  className={`history-dot ${game.outcome ?? 'neutral'}`}
                  aria-hidden="true"
                />
                <div>
                  <strong>{OUTCOMES[game.outcome] ?? 'Partida'}</strong>
                  <span className="tiny muted">
                    {game.mode === 'single' ? 'Partida única' : 'Coach'} ·{' '}
                    {cap(game.level) ?? 'Club'} · {moveLabel(game.moves)}
                    {game.date ? ` · ${fmtDate(game.date)}` : ''}
                  </span>
                </div>
                <span className="history-score">
                  {game.accuracy != null ? `${game.accuracy}%` : '—'}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Tu ruta de entrenamiento</h2>
          <p className="tiny muted">{Math.round((solvedChallenges / totalChallenges) * 100)}% de retos</p>
        </div>
        <article className="step" onClick={() => go('play')}>
          <span className="step-n">1</span>
          <div>
            <h3>Partida con coaching</h3>
            <p>Juega, recibe la corrección de cada jugada y analiza la partida completa al terminar.</p>
          </div>
          <span className="chev">›</span>
        </article>
        <article className="step" onClick={() => go('challenges')}>
          <span className="step-n">2</span>
          <div>
            <h3>Retos concretos</h3>
            <p>Gambitos jugables, tácticas y jaques o mates con dama, torre, alfil, caballo y peón.</p>
          </div>
          <span className="chev">›</span>
        </article>
        <article className="step" onClick={() => go('academy')}>
          <span className="step-n">3</span>
          <div>
            <h3>Academia</h3>
            <p>Principios, estilos de juego, modos, aperturas con plan, estructuras y finales esenciales.</p>
          </div>
          <span className="chev">›</span>
        </article>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Reglas de oro</h2>
        </div>
        <ul className="rules">
          <li>Un gambito se gana con tiempo, no con suerte: desarrolla antes de atacar.</li>
          <li>Si no ves la razón de una jugada, no la juegues: busca la pieza mal defendida.</li>
          <li>Con ventaja, simplifica. Con desventaja, complica.</li>
        </ul>
      </section>

      <section className="section settings-section">
        <div className="section-head">
          <h2>Ajustes</h2>
        </div>
        <section className="card settings-card">
          <div className="setting-row">
            <div>
              <strong>Mostrar notación</strong>
              <p className="tiny muted">
                Añade (Nf7), (Qh4#) junto a la explicación en palabras.
              </p>
            </div>
            <button
              type="button"
              className="btn ghost small"
              aria-pressed={showSan}
              onClick={() => setShowSan(!showSan)}
            >
              {showSan ? 'Activada' : 'Desactivada'}
            </button>
          </div>
          <div className="setting-row">
            <div>
              <strong>Tutorial para principiantes</strong>
              <p className="tiny muted">Piezas, casillas, jaque y mate en 2 minutos.</p>
            </div>
            <button type="button" className="btn ghost small" onClick={onShowTutorial}>
              Ver tutorial
            </button>
          </div>
        </section>
      </section>

      <section className="section backup-section">
        <div className="section-head">
          <h2>Copia de seguridad</h2>
        </div>
        <section className="card">
          <p className="tiny muted">
            Tus datos viven solo en este dispositivo. Exporta una copia con tu XP, retos,
            partidas, análisis y repasos para restaurarla en otro móvil o después de
            reinstalar.
          </p>
          <div className="pgn-actions">
            <button type="button" className="btn ghost small" onClick={exportBackup}>
              Exportar copia
            </button>
            <button
              type="button"
              className="btn ghost small"
              onClick={() => {
                setBackupOpen(!backupOpen)
                setBackupError('')
              }}
            >
              {backupOpen ? 'Cerrar importación' : 'Importar copia'}
            </button>
          </div>

          {backupOpen && (
            <div className="pgn-import">
              <label className="btn ghost small pgn-file">
                Elegir archivo .json
                <input type="file" accept=".json,application/json,text/plain" onChange={onBackupFile} />
              </label>
              <textarea
                className="pgn-text"
                value={backupText}
                onChange={(event) => setBackupText(event.target.value)}
                rows={6}
                placeholder={'{\n  "app": "only-chess",\n  "version": 1,\n  "data": { ... }\n}'}
              />
              <button
                type="button"
                className="btn primary small wide"
                onClick={restoreFromText}
                disabled={!backupText.trim()}
              >
                Restaurar copia
              </button>
            </div>
          )}

          {backupMsg && <p className="tiny ok">{backupMsg}</p>}
          {backupError && <p className="tiny pgn-error">{backupError}</p>}
        </section>
      </section>

      <footer className="foot">
        <p>Motor local Stockfish · tu progreso se guarda en este dispositivo.</p>
      </footer>
    </div>
  )
}
