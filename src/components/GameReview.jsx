import { useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import Board from './Board.jsx'
import { classifyLoss, reasonFor } from '../lib/coach.js'
import { stockfish } from '../lib/stockfish.js'
import { updateArchivedGame } from '../lib/gameArchive.js'
import { buildPgn, copyText, downloadText } from '../lib/pgn.js'
import { buildAnalysis, summarize } from '../lib/gameAnalysis.js'
import { moveIdea } from '../lib/coachAnalysis.js'
import { capitalize, moveWords, withSan } from '../lib/moveText.js'
import { useShowSan } from '../lib/settings.js'

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const OUTCOMES = { win: 'Victoria', loss: 'Derrota', draw: 'Tablas' }

function formatEval(cp) {
  if (cp == null) return '—'
  if (cp >= 90000) return `+M${Math.round((100000 - cp) / 100)}`
  if (cp <= -90000) return `-M${Math.round((-100000 - cp) / 100)}`
  const pawns = cp / 100
  return `${pawns > 0 ? '+' : ''}${pawns.toFixed(1)}`
}

function evalTone(cp) {
  if (cp == null) return 'muted'
  if (cp >= 60) return 'good'
  if (cp <= -60) return 'bad'
  return 'muted'
}

function sameMove(a, b) {
  if (!a || !b) return false
  return a.replace(/[+#!?]/g, '') === b.replace(/[+#!?]/g, '')
}

function lowerFirst(text) {
  if (!text) return ''
  return text.charAt(0).toLowerCase() + text.slice(1)
}

export default function GameReview({ game, onClose, onUpdated }) {
  const showSan = useShowSan()
  const { fens, moves } = useMemo(() => {
    const chess = new Chess()
    const positions = [chess.fen()]
    const played = []
    for (const san of game.moves) {
      try {
        const move = chess.move(san)
        played.push({ san: move.san, from: move.from, to: move.to, color: move.color })
        positions.push(chess.fen())
      } catch {
        break
      }
    }
    return { fens: positions, moves: played }
  }, [game.moves])

  const [ply, setPly] = useState(game.analysis ? 1 : 0)
  const [analysis, setAnalysis] = useState(game.analysis ?? null)
  const [analyzing, setAnalyzing] = useState(false)
  const [pct, setPct] = useState(0)
  const [error, setError] = useState(null)
  const [exportMsg, setExportMsg] = useState('')
  const startedRef = useRef(false)
  const listRef = useRef(null)
  const currentRef = useRef(null)

  const total = moves.length
  const summary = useMemo(
    () => analysis?.summary ?? (analysis ? summarize(analysis.losses, moves.map((m) => m.san)) : null),
    [analysis, moves],
  )

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'ArrowLeft') setPly((value) => Math.max(0, value - 1))
      if (event.key === 'ArrowRight') setPly((value) => Math.min(total, value + 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [total])

  useEffect(() => {
    const chip = currentRef.current
    const box = listRef.current
    if (!chip || !box) return
    box.scrollLeft = chip.offsetLeft - box.clientWidth / 2 + chip.clientWidth / 2
  }, [ply])

  useEffect(() => {
    if (analysis?.best?.some(Boolean) || startedRef.current || total === 0) return
    startedRef.current = true
    analyze()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const current = ply > 0 ? moves[ply - 1] : null
  const evalCp = analysis?.evals?.[ply] ?? null
  const beforeCp = ply > 0 ? (analysis?.evals?.[ply - 1] ?? null) : null
  const moveLabel =
    ply === 0
      ? 'Posición inicial'
      : `${Math.ceil(ply / 2)}${ply % 2 === 1 ? '.' : '…'} ${
          showSan ? (current?.san ?? '') : capitalize(moveWords(fens[ply - 1], current?.san))
        }`

  const loss = ply > 0 ? (analysis?.losses?.[ply - 1] ?? null) : null
  const bestSan = ply > 0 ? (analysis?.best?.[ply - 1] ?? null) : null
  const isBest = ply > 0 && bestSan ? sameMove(bestSan, current?.san) : false
  const quality =
    ply > 0 ? (isBest ? { key: 'best', label: 'Mejor jugada', tone: 'good' } : classifyLoss(loss ?? 0)) : null

  const coach = useMemo(() => {
    if (!analysis || ply === 0 || !current) return null
    let idea = ''
    if (bestSan) {
      try {
        const chess = new Chess(fens[ply - 1])
        const move = chess.move(bestSan)
        if (move) idea = moveIdea(chess, move)
      } catch {
        idea = ''
      }
    }
    if (!idea && bestSan) idea = reasonFor(bestSan, ply - 1)
    const cost = ((loss ?? 0) / 100).toFixed(1)
    const good = isBest || (loss ?? 0) <= 12
    const playedText = moveWords(fens[ply - 1], current.san)
    const bestText = bestSan ? moveWords(fens[ply - 1], bestSan) : ''
    const text = good
      ? `Jugaste ${withSan(playedText, current.san, showSan)}. Era la mejor jugada de la posición.${idea ? ` ${idea.charAt(0).toUpperCase()}${idea.slice(1)}.` : ''}`
      : bestSan
        ? `Jugaste ${withSan(playedText, current.san, showSan)}. Lo mejor era ${withSan(bestText, bestSan, showSan)}${idea ? `: ${lowerFirst(idea)}` : ''}. Coste: ${cost} peones de evaluación.`
        : `Jugaste ${withSan(playedText, current.san, showSan)}. El coach no encontró una jugada claramente mejor, pero revisa las amenazas del rival.`
    return { text, idea, cost, playedText, bestText }
  }, [analysis, ply, current, bestSan, loss, isBest, fens, showSan])

  const blunderCount = useMemo(() => {
    if (!analysis) return 0
    return moves.filter(
      (move, index) =>
        move.color === game.color && (analysis.losses?.[index] ?? 0) >= 260,
    ).length
  }, [analysis, moves, game.color])

  const moments = useMemo(() => {
    if (!analysis) return []
    return moves
      .map((move, index) => ({ move, index }))
      .filter(({ move }) => move.color === game.color)
      .map(({ move, index }) => {
        const lost = analysis.losses?.[index] ?? 0
        const before = analysis.evals?.[index]
        const mover = move.color
        const beforeForMover = before == null ? 0 : mover === 'w' ? before : -before
        const label = sameMove(analysis.best?.[index], move.san)
          ? { key: 'best', label: 'Mejor jugada', tone: 'good' }
          : classifyLoss(lost)
        const opportunity = beforeForMover >= 50 && lost >= 150
        return {
          index,
          san: move.san,
          plain: moveWords(fens[index], move.san),
          bestPlain: analysis.best?.[index]
            ? moveWords(fens[index], analysis.best[index])
            : '',
          loss: lost,
          best: analysis.best?.[index] ?? null,
          tone: label.tone,
          title: opportunity ? 'Oportunidad perdida' : label.label,
        }
      })
      .filter((moment) => moment.loss >= 110)
      .sort((a, b) => b.loss - a.loss)
      .slice(0, 4)
  }, [analysis, moves, game.color, fens])

  async function analyze() {
    if (analyzing || total === 0) return
    setAnalyzing(true)
    setError(null)
    setPct(0)
    try {
      const results = await stockfish.analyseGame(fens, { depth: 8 }, (done, count) =>
        setPct(Math.round((done / count) * 100)),
      )
      if (!results.some(Boolean)) throw new Error('sin resultados')
      const built = buildAnalysis({ fens, moves: moves.map((move) => move.san), results })
      setAnalysis(built)
      setPly((value) => (value === 0 ? 1 : value))
      const list = updateArchivedGame(game.id, { analysis: built })
      const updated = list.find((item) => item.id === game.id) ?? { ...game, analysis: built }
      onUpdated?.(updated)
    } catch {
      setError('No pude completar el análisis. Inténtalo otra vez.')
    } finally {
      setAnalyzing(false)
    }
  }

  return (
    <div className="view">
      <div className="game-top">
        <button type="button" className="back" onClick={onClose}>
          ‹ Volver
        </button>
        <span className="tiny muted">
          {OUTCOMES[game.outcome] ?? 'Partida'} · {Math.ceil(total / 2)}{' '}
          {Math.ceil(total / 2) === 1 ? 'jugada' : 'jugadas'}
        </span>
      </div>

      <header className="review-head">
        <p className="eyebrow">Repaso del coach</p>
        <h2>
          {game.mode === 'coach'
            ? 'Partida con coach'
            : game.source === 'pgn'
              ? 'Partida importada'
              : 'Partida única'}{' '}
          · {OUTCOMES[game.outcome] ?? 'Partida'}
        </h2>
      </header>

      <div className="board-wrap">
        <Board
          fen={fens[ply] ?? fens[fens.length - 1] ?? START_FEN}
          orientation={game.color}
          lastMove={current}
          interactive={false}
          label="Repaso de la partida"
        />
      </div>

      <div className="review-eval">
        <span className={`eval-pill ${evalTone(evalCp)}`}>{formatEval(evalCp)}</span>
        {quality ? (
          <span className={`report-tag ${quality.tone}`}>{quality.label}</span>
        ) : (
          <span className="tiny muted">Evaluación</span>
        )}
        {loss != null && loss > 12 && (
          <span className="tiny muted">−{(loss / 100).toFixed(1)}</span>
        )}
        <span className="review-move">{moveLabel}</span>
      </div>

      <div className="review-nav">
        <button
          type="button"
          className="btn ghost small"
          onClick={() => setPly(0)}
          disabled={ply === 0}
          aria-label="Primera posición"
        >
          ⏮
        </button>
        <button
          type="button"
          className="btn ghost small"
          onClick={() => setPly((value) => Math.max(0, value - 1))}
          disabled={ply === 0}
          aria-label="Jugada anterior"
        >
          ‹ Anterior
        </button>
        <span className="tiny muted review-count">
          {ply} / {total}
        </span>
        <button
          type="button"
          className="btn ghost small"
          onClick={() => setPly((value) => Math.min(total, value + 1))}
          disabled={ply >= total}
          aria-label="Jugada siguiente"
        >
          Siguiente ›
        </button>
        <button
          type="button"
          className="btn ghost small"
          onClick={() => setPly(total)}
          disabled={ply >= total}
          aria-label="Última posición"
        >
          ⏭
        </button>
      </div>

      <div className="review-export">
        <button
          type="button"
          className="btn ghost small"
          onClick={async () => {
            const pgn = buildPgn(game)
            downloadText('only-chess-partida.pgn', pgn)
            const copied = await copyText(pgn)
            setExportMsg(copied ? 'PGN copiado al portapapeles.' : 'PGN generado.')
          }}
        >
          Exportar PGN
        </button>
        {exportMsg && <span className="tiny muted">{exportMsg}</span>}
      </div>

      <div className="review-list" ref={listRef}>
        <button
          type="button"
          className={`review-chip ${ply === 0 ? 'active' : ''}`}
          onClick={() => setPly(0)}
        >
          Inicio
        </button>
        {moves.map((move, index) => (
          <button
            type="button"
            key={`${index}-${move.san}`}
            ref={ply === index + 1 ? currentRef : null}
            className={`review-chip ${ply === index + 1 ? 'active' : ''}`}
            onClick={() => setPly(index + 1)}
          >
            {move.color === 'w' ? `${Math.floor(index / 2) + 1}.` : ''}{' '}
            {showSan ? move.san : capitalize(moveWords(fens[index], move.san))}
          </button>
        ))}
      </div>

      {analyzing && (
        <section className="card">
          <h2>El coach está analizando</h2>
          <p className="tiny muted">
            Calcula la mejor jugada de cada posición. Puedes moverte por el tablero mientras
            termina.
          </p>
          <div className="bar big" aria-hidden="true">
            <i style={{ width: `${pct}%` }} />
          </div>
          <p className="tiny muted">{pct}%</p>
        </section>
      )}

      {error && (
        <section className="card">
          <p className="tiny muted">{error}</p>
          <button type="button" className="btn primary wide" onClick={analyze}>
            Reintentar análisis
          </button>
        </section>
      )}

      {analysis && !analyzing && (
        <>
          {ply > 0 && coach ? (
            <section className={`review-coach ${quality?.tone ?? 'good'}`}>
              <div className="review-coach-head">
                <span className="eyebrow">El coach dice</span>
                <span className={`report-tag ${quality?.tone ?? 'good'}`}>{quality?.label}</span>
              </div>
              <p>{coach.text}</p>
              {!isBest && bestSan && (
                <p className="tiny muted">
                  Mejor jugada:{' '}
                  <strong className="ok">
                    {capitalize(moveWords(fens[ply - 1], bestSan))}
                  </strong>
                  {showSan && <span className="move-san"> ({bestSan})</span>}
                  {beforeCp != null && evalCp != null
                    ? ` · ${formatEval(beforeCp)} → ${formatEval(evalCp)}`
                    : ''}
                </p>
              )}
            </section>
          ) : (
            <section className="card">
              <h2>Posición inicial</h2>
              <p className="tiny muted">
                Avanza con las flechas para que el coach explique cada jugada y te diga qué
                debiste hacer.
              </p>
            </section>
          )}

          {moments.length > 0 && (
            <section className="card">
              <h2>Dónde tuviste oportunidades</h2>
              <div className="key-moments">
                {moments.map((moment) => (
                  <button
                    type="button"
                    key={moment.index}
                    className="key-moment"
                    onClick={() => setPly(moment.index + 1)}
                  >
                    <span className="key-moment-head">
                      <strong>
                        {Math.floor(moment.index / 2) + 1}
                        {moment.index % 2 === 0 ? '.' : '…'} {capitalize(moment.plain)}
                        {showSan && <span className="move-san"> ({moment.san})</span>}
                      </strong>
                      <span className={`report-tag ${moment.tone}`}>{moment.title}</span>
                    </span>
                    <span className="tiny muted">
                      Mejor: {moment.bestPlain ? capitalize(moment.bestPlain) : '—'}
                      {showSan && moment.best ? ` (${moment.best})` : ''} · −{(moment.loss / 100).toFixed(1)}{' '}
                      peones
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {summary && (
            <section className="card">
              <div className="report-hero">
                <div>
                  <p className="eyebrow">Precisión</p>
                  <strong className="accuracy">{summary.accuracy}%</strong>
                </div>
                <div className="report-counts">
                  <span>{summary.blunders} errores graves</span>
                  <span>{summary.mistakes} errores</span>
                  <span>{summary.inaccuracies} imprecisiones</span>
                </div>
              </div>
              <h2>Qué corregir</h2>
              <ul className="bullets">
                {summary.advice.map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ul>
              {blunderCount > 0 && (
                <p className="tiny muted">
                  Tus {blunderCount} {blunderCount === 1 ? 'error grave' : 'errores graves'}{' '}
                  {blunderCount === 1 ? 'queda' : 'quedan'} como{' '}
                  {blunderCount === 1 ? 'puzzle' : 'puzzles'} en Retos → Mis errores.
                </p>
              )}
            </section>
          )}
        </>
      )}
    </div>
  )
}
