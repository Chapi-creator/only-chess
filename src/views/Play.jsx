import { useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import Board from '../components/Board.jsx'
import CoachPanel from '../components/CoachPanel.jsx'
import { useMoveAnimation } from '../lib/animations.js'
import { isMuted, playMoveSound, playSound, setMuted as persistMuted } from '../lib/sound.js'
import { PLAY_LEVELS, cpFromInfo, stockfish, uciToSan } from '../lib/stockfish.js'
import { feedbackFor } from '../lib/coach.js'
import { botExplanation, buildBriefing } from '../lib/coachAnalysis.js'
import { clearSavedGame, readSavedGame, saveGame } from '../lib/saveGame.js'
import { addArchivedGame, addArchivedGames, readArchive } from '../lib/gameArchive.js'
import { estimateRating, levelLabel } from '../lib/rating.js'
import { buildPgnMany, copyText, downloadText, pgnToGames } from '../lib/pgn.js'
import GameReview from '../components/GameReview.jsx'
import { moveWords, withSan } from '../lib/moveText.js'
import { useShowSan } from '../lib/settings.js'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const STYLE_OPTIONS = [
  ['universal', 'Universal'],
  ['tactical', 'Táctico'],
  ['positional', 'Posicional'],
  ['attacking', 'Atacante'],
]
const LEVEL_IDS = Object.keys(PLAY_LEVELS)
const OUTCOME_LABEL = { win: 'Victoria', loss: 'Derrota', draw: 'Tablas' }
const shortDate = (iso) => {
  try {
    return new Date(iso).toLocaleDateString('es', { day: '2-digit', month: 'short' })
  } catch {
    return ''
  }
}
const COACH_DEPTH = 9
const POST_DEPTH = 8
const TIME_CONTROLS = [
  ['none', 'Sin reloj', 0, 0],
  ['bullet', 'Bala 1+0', 60, 0],
  ['blitz3', 'Blitz 3+2', 180, 2],
  ['blitz', 'Blitz 5+3', 300, 3],
  ['rapid', 'Rápido 15+10', 900, 10],
  ['classic', 'Clásico 90+30', 5400, 30],
]

const fmtClock = (ms) => {
  const total = Math.max(0, Math.ceil((ms ?? 0) / 1000))
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

const clean = (san) => (san ?? '').replace(/[+#!?]/g, '')

export default function Play({ progress }) {
  const showSan = useShowSan()
  const [phase, setPhase] = useState('setup')
  const [mode, setMode] = useState('coach')
  const [level, setLevel] = useState('auto')
  const [style, setStyle] = useState('universal')
  const [color, setColor] = useState('w')
  const [timeId, setTimeId] = useState('none')
  const [clock, setClock] = useState({ w: 0, b: 0 })
  const [fen, setFen] = useState(START)
  const [history, setHistory] = useState([])
  const historyWords = useMemo(() => {
    const simulation = new Chess()
    return history.map((san) => {
      const text = moveWords(simulation.fen(), san)
      try {
        simulation.move(san)
      } catch {
        // Si una jugada no se puede reproducir, se queda su descripción.
      }
      return text
    })
  }, [history])
  const [selected, setSelected] = useState(null)
  const [lastMove, setLastMove] = useState(null)
  const [thinking, setThinking] = useState(false)
  const [messages, setMessages] = useState([])
  const [briefing, setBriefing] = useState(null)
  const [botNote, setBotNote] = useState(null)
  const [result, setResult] = useState(null)
  const [saved, setSaved] = useState(() => readSavedGame())
  const [archive, setArchive] = useState(() => readArchive())
  const [review, setReview] = useState(null)
  const [pgnOpen, setPgnOpen] = useState(false)
  const [pgnText, setPgnText] = useState('')
  const [pgnColor, setPgnColor] = useState('w')
  const [pgnMessage, setPgnMessage] = useState('')
  const [pgnError, setPgnError] = useState('')
  const [muted, setMutedState] = useState(() => isMuted())
  const { animations, animate } = useMoveAnimation()

  const gameRef = useRef(null)
  const preRef = useRef(null)
  const tokenRef = useRef(0)
  const recordedRef = useRef(false)
  const clockRef = useRef({ w: 0, b: 0 })

  const game = gameRef.current
  const coaching = mode === 'coach'
  const botColor = color === 'w' ? 'b' : 'w'
  const timeControl = TIME_CONTROLS.find(([id]) => id === timeId) ?? TIME_CONTROLS[0]
  const timed = timeId !== 'none'
  const clockPaused = coaching && thinking
  const lastGame = archive[0] ?? null
  const estimate = useMemo(() => estimateRating(progress.games), [progress.games])
  const resolvedLevel = level === 'auto' ? estimate.level : level
  const autoLevel = estimate.level

  useEffect(() => {
    if (phase !== 'playing' || timeId === 'none' || clockPaused) return undefined
    let last = performance.now()
    let stopped = false
    const id = setInterval(() => {
      const now = performance.now()
      const delta = now - last
      last = now
      if (stopped || document.hidden) return
      const chess = gameRef.current
      if (!chess) return
      const turn = chess.turn()
      const remaining = Math.max(0, (clockRef.current[turn] ?? 0) - delta)
      clockRef.current = { ...clockRef.current, [turn]: remaining }
      setClock(clockRef.current)
      if (remaining <= 0) {
        stopped = true
        flag(turn)
      }
    }, 200)
    return () => {
      stopped = true
      clearInterval(id)
    }
  }, [phase, timeId, clockPaused])

  function pushMessage(message) {
    if (!message) return
    setMessages((list) => [...list.slice(-3), message])
  }

  function persist(chess, cfg = {}) {
    if (!chess) return
    saveGame({
      mode: cfg.mode ?? mode,
      level: cfg.level ?? resolvedLevel,
      style: cfg.style ?? style,
      color: cfg.color ?? color,
      time: cfg.time ?? timeId,
      clock: { w: clockRef.current.w, b: clockRef.current.b },
      moves: chess.history(),
    })
  }

  function addIncrement(side, control = timeControl) {
    const increment = (control?.[3] ?? 0) * 1000
    if (!increment) return
    clockRef.current = {
      ...clockRef.current,
      [side]: (clockRef.current[side] ?? 0) + increment,
    }
    setClock(clockRef.current)
  }

  function flag(side) {
    if (phase !== 'playing') return
    const userLost = side === color
    const date = new Date().toISOString()
    tokenRef.current += 1
    setThinking(false)
    record(userLost ? 'loss' : 'win', date)
    rememberGame({ date, outcome: userLost ? 'loss' : 'win' })
    clearSavedGame()
    setSaved(null)
    playSound('end')
    setResult({
      title: userLost ? 'Se te acabó el tiempo' : 'El rival se quedó sin tiempo',
      detail: userLost
        ? 'El reloj es parte del juego: piensa un plan en la apertura para no quedarte sin tiempo.'
        : 'Victoria por tiempo: el rival no supo gestionar su reloj.',
      tone: userLost ? 'loss' : 'win',
      date,
    })
    setPhase('finished')
    setBriefing(null)
  }

  function record(outcome, date) {
    if (recordedRef.current) return
    recordedRef.current = true
    progress.addResult({
      date,
      mode,
      level: resolvedLevel,
      color,
      outcome,
      moves: gameRef.current?.history().length ?? 0,
    })
  }

  function rememberGame({ date, outcome }) {
    const chess = gameRef.current
    if (!chess) return
    setArchive(
      addArchivedGame({
        id: date,
        date,
        mode,
        level: resolvedLevel,
        style,
        color,
        time: timeId,
        outcome,
        moves: chess.history(),
      }),
    )
  }

  function finishIfOver(chess) {
    if (chess.isCheckmate()) {
      const won = chess.turn() !== color
      const date = new Date().toISOString()
      record(won ? 'win' : 'loss', date)
      rememberGame({ date, outcome: won ? 'win' : 'loss' })
      clearSavedGame()
      setSaved(null)
      setResult({
        title: won ? '¡Has ganado!' : 'Has perdido',
        detail: won
          ? coaching
            ? 'Mate a favor. Analiza la partida para ver qué hiciste bien.'
            : 'Mate a favor. Partida limpia, sin ayudas.'
          : coaching
            ? 'El coach te dio mate. Analiza la partida y encuentra el momento exacto.'
            : 'El coach te dio mate. Otra partida y lo intentas de nuevo.',
        tone: won ? 'win' : 'loss',
        date,
      })
      setPhase('finished')
      setThinking(false)
      setBriefing(null)
      return true
    }
    if (
      chess.isDraw() ||
      chess.isStalemate() ||
      chess.isThreefoldRepetition() ||
      chess.isInsufficientMaterial()
    ) {
      const date = new Date().toISOString()
      record('draw', date)
      rememberGame({ date, outcome: 'draw' })
      clearSavedGame()
      setSaved(null)
      setResult({ title: 'Tablas', detail: 'La partida terminó en empate.', tone: 'draw', date })
      setPhase('finished')
      setThinking(false)
      setBriefing(null)
      return true
    }
    return false
  }

  async function refreshBriefing(chess, token, playerColor = color) {
    const snapshot = chess.fen()
    const info = await stockfish.analysePosition(snapshot, {
      depth: COACH_DEPTH,
      multipv: 3,
    })
    if (token !== tokenRef.current) return
    preRef.current = info ? { fen: snapshot, info } : null
    setBriefing(
      info
        ? buildBriefing({ fen: snapshot, info, color: playerColor, ply: chess.history().length })
        : null,
    )
    if (token === tokenRef.current) setThinking(false)
  }

  function randomMove(chess) {
    const legal = chess.moves({ verbose: true })
    return legal[Math.floor(Math.random() * legal.length)] ?? null
  }

  async function engineMove(chess, token, opts = {}) {
    const levelId = opts.level ?? resolvedLevel
    const styleId = opts.style ?? style
    const playerColor = opts.playerColor ?? color
    const activeMode = opts.mode ?? mode
    setThinking(true)
    let picked = null
    try {
      picked = await stockfish.play(chess.fen(), { level: levelId, style: styleId })
    } catch {
      picked = null
    }
    if (token !== tokenRef.current) return

    if (!picked) {
      picked = randomMove(chess)
      if (!picked) {
        setThinking(false)
        return
      }
      if (activeMode === 'coach') {
        pushMessage({
          tone: 'bad',
          title: 'Motor',
          text: 'El motor no respondió; hice una jugada legal para seguir. Puedes reintentar en la siguiente.',
        })
      }
    }

    const beforeFen = chess.fen()
    let played = null
    try {
      played = chess.move({ from: picked.from, to: picked.to, promotion: picked.promotion })
    } catch {
      played = null
    }
    if (!played) {
      setThinking(false)
      return
    }

    animate(played)
    playMoveSound(chess, played)
    setFen(chess.fen())
    setHistory(chess.history())
    setLastMove(played)
    persist(chess, {
      mode: activeMode,
      level: levelId,
      style: styleId,
      color: playerColor,
      time: opts.time ?? timeId,
    })
    addIncrement(playerColor === 'w' ? 'b' : 'w', opts.control)

    if (activeMode === 'coach') {
      setBotNote(
        botExplanation({
          fenBefore: beforeFen,
          fenAfter: chess.fen(),
          move: played,
          color: playerColor === 'w' ? 'b' : 'w',
          userColor: playerColor,
        }),
      )
    }

    if (finishIfOver(chess)) return
    if (activeMode === 'coach') await refreshBriefing(chess, token, playerColor)
    else if (token === tokenRef.current) setThinking(false)
  }

  async function startGame() {
    const token = tokenRef.current + 1
    tokenRef.current = token
    recordedRef.current = false
    clearSavedGame()
    setSaved(null)
    const chess = new Chess()
    gameRef.current = chess
    preRef.current = null
    setFen(chess.fen())
    setHistory([])
    setMessages([])
    setBriefing(null)
    setBotNote(null)
    setResult(null)
    setSelected(null)
    setLastMove(null)
    setThinking(true)
    setPhase('playing')

    const baseClock = timeId !== 'none' ? timeControl[2] * 1000 : 0
    clockRef.current = { w: baseClock, b: baseClock }
    setClock({ w: baseClock, b: baseClock })

    if (coaching) {
      setMessages([
        {
          tone: 'hint',
          title: 'Tu coach',
          text: 'Juega sin miedo. Tras cada jugada te diré si había algo mejor, qué buscaba el rival y de qué cuidarte.',
        },
      ])
    }

    try {
      await stockfish.start()
    } catch {
      pushMessage({
        tone: 'bad',
        title: 'Motor no disponible',
        text: 'No se pudo cargar Stockfish. Reinicia la app.',
      })
      setThinking(false)
      return
    }
    if (token !== tokenRef.current) return

    if (color === 'b') {
      await engineMove(chess, token)
    } else if (coaching) {
      await refreshBriefing(chess, token)
    } else {
      setThinking(false)
    }
  }

  async function resumeGame() {
    const data = saved
    if (!data) return
    const chess = new Chess()
    try {
      for (const san of data.moves) chess.move(san)
    } catch {
      clearSavedGame()
      setSaved(null)
      return
    }

    const token = tokenRef.current + 1
    tokenRef.current = token
    gameRef.current = chess
    preRef.current = null
    recordedRef.current = false
    setMode(data.mode)
    setLevel(data.level)
    setStyle(data.style)
    setColor(data.color)
    setTimeId(data.time)
    const control = TIME_CONTROLS.find(([id]) => id === data.time) ?? TIME_CONTROLS[0]
    const baseClock = data.time !== 'none' ? control[2] * 1000 : 0
    const restoredClock = data.clock ?? { w: baseClock, b: baseClock }
    clockRef.current = { ...restoredClock }
    setClock({ ...restoredClock })
    setFen(chess.fen())
    setHistory(chess.history())
    setSelected(null)
    setLastMove(null)
    setMessages([])
    setBriefing(null)
    setBotNote(null)
    setResult(null)
    setThinking(true)
    setPhase('playing')

    try {
      await stockfish.start()
    } catch {
      pushMessage({
        tone: 'bad',
        title: 'Motor no disponible',
        text: 'No se pudo cargar Stockfish. Reinicia la app.',
      })
      setThinking(false)
      return
    }
    if (token !== tokenRef.current) return

    if (chess.turn() === data.color) {
      if (data.mode === 'coach') await refreshBriefing(chess, token, data.color)
      else setThinking(false)
    } else {
      await engineMove(chess, token, {
        mode: data.mode,
        level: data.level,
        style: data.style,
        playerColor: data.color,
        time: data.time,
        control,
      })
    }
  }

  async function attempt(from, to) {
    const chess = gameRef.current
    if (!chess || phase !== 'playing' || thinking || chess.turn() !== color) return
    const beforeFen = chess.fen()
    const pre = preRef.current?.fen === beforeFen ? preRef.current.info : null
    let move
    try {
      move = chess.move({ from, to, promotion: 'q' })
    } catch {
      setSelected(null)
      return
    }

    animate(move)
    playMoveSound(chess, move)
    setSelected(null)
    setFen(chess.fen())
    const newHistory = chess.history()
    setHistory(newHistory)
    setLastMove(move)
    setBotNote(null)
    setBriefing(null)
    persist(chess)
    addIncrement(color)
    if (finishIfOver(chess)) return

    const token = tokenRef.current
    setThinking(true)

    if (!coaching) {
      await engineMove(chess, token)
      return
    }

    const post = await stockfish.analysePosition(chess.fen(), {
      depth: POST_DEPTH,
      multipv: 3,
    })
    if (token !== tokenRef.current) return

    if (pre && post) {
      const before = cpFromInfo(pre)
      const after = -cpFromInfo(post)
      const loss = Math.max(0, Math.min(1500, Math.round(before - after)))
      const bestSan = uciToSan(beforeFen, pre.bestMove)
      pushMessage(
        feedbackFor({
          loss,
          bestSan,
          userSan: move.san,
          userText: moveWords(beforeFen, move.san),
          bestText: bestSan ? moveWords(beforeFen, bestSan) : '',
          ply: newHistory.length - 1,
          isBest: clean(bestSan) === clean(move.san),
        }),
      )
    }

    await engineMove(chess, token)
  }

  function onSquare(square) {
    if (!game || phase !== 'playing' || thinking || game.turn() !== color) return
    const piece = game.get(square)
    if (selected) {
      const legal = game.moves({ square: selected, verbose: true }).some((m) => m.to === square)
      if (legal) {
        attempt(selected, square)
        return
      }
    }
    if (piece && piece.color === color) setSelected(square)
    else setSelected(null)
  }

  async function hint() {
    const chess = gameRef.current
    if (!chess || phase !== 'playing' || thinking || !coaching) return
    let info = preRef.current?.fen === chess.fen() ? preRef.current.info : null
    if (!info) info = await stockfish.analysePosition(chess.fen(), { depth: COACH_DEPTH })
    if (!info) {
      pushMessage({ tone: 'bad', title: 'Pista del coach', text: 'No pude calcular una jugada ahora mismo.' })
      return
    }
    const san = info.lines?.[0]?.san?.[0] ?? uciToSan(chess.fen(), info.bestMove)
    const idea = briefing?.best?.san === san ? briefing.best.idea : ''
    pushMessage({
      tone: 'hint',
      title: 'Pista del coach',
      text: san
        ? `Prueba ${withSan(moveWords(chess.fen(), san), san, showSan)}.${idea ? ` ${idea}.` : ' Es la jugada que la posición pide.'}`
        : 'No encontré una jugada clara.',
    })
  }

  function undo() {
    const chess = gameRef.current
    if (!chess || thinking || phase !== 'playing' || !coaching) return
    if (chess.history().length < 2) return
    tokenRef.current += 1
    chess.undo()
    chess.undo()
    setFen(chess.fen())
    setHistory(chess.history())
    setSelected(null)
    setLastMove(null)
    setMessages([])
    setBotNote(null)
    setBriefing(null)
    preRef.current = null
    persist(chess)
    const token = tokenRef.current
    setThinking(true)
    refreshBriefing(chess, token)
  }

  function toggleSound() {
    const next = !muted
    setMutedState(next)
    persistMuted(next)
    if (!next) playSound('move')
  }

  function resign() {
    if (!gameRef.current) return
    tokenRef.current += 1
    setThinking(false)
    const date = new Date().toISOString()
    record('loss', date)
    rememberGame({ date, outcome: 'loss' })
    clearSavedGame()
    setSaved(null)
    setResult({
      title: 'Te has rendido',
      detail: coaching
        ? 'Rendirse también enseña: analiza la partida y busca el error.'
        : 'Partida terminada. Vuelve a intentarlo cuando quieras.',
      tone: 'loss',
      date,
    })
    setPhase('finished')
    setBriefing(null)
  }

  function importPgn() {
    const text = pgnText.trim()
    if (!text) return
    const games = pgnToGames(text, pgnColor)
    if (games.length === 0) {
      setPgnError('No pude leer ninguna partida. Revisa que el PGN incluya las jugadas.')
      setPgnMessage('')
      return
    }
    setArchive(addArchivedGames(games))
    setPgnMessage(
      `Importadas ${games.length} ${games.length === 1 ? 'partida' : 'partidas'}. Ábrelas para que el coach las analice.`,
    )
    setPgnError('')
    setPgnText('')
    setPgnOpen(false)
  }

  async function onPgnFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const text = await file.text()
      setPgnText(text)
      setPgnError('')
      setPgnMessage(`Archivo cargado: ${file.name}. Elige tu color y pulsa Importar.`)
    } catch {
      setPgnError('No pude leer el archivo.')
    }
  }

  async function exportPgn() {
    if (archive.length === 0) return
    const text = buildPgnMany(archive)
    const downloaded = downloadText('only-chess-partidas.pgn', text)
    const copied = await copyText(text)
    setPgnMessage(
      copied
        ? `Exportadas ${archive.length} partidas: PGN descargado y copiado al portapapeles.`
        : downloaded
          ? `Exportadas ${archive.length} partidas en only-chess-partidas.pgn.`
          : 'No pude descargar el archivo. Prueba con «Importar PGN» para ver el formato.',
    )
    setPgnError('')
  }

  const targets = []
  if (game && selected) {
    game.moves({ square: selected, verbose: true }).forEach((move) => targets.push(move.to))
  }

  if (review) {
    return (
      <GameReview
        key={review.date}
        game={review}
        onClose={() => setReview(null)}
        onUpdated={(updated) => {
          setArchive((list) => list.map((item) => (item.id === updated.id ? updated : item)))
          setReview(updated)
          if (updated.analysis?.summary && !review?.analysis) {
            progress.attachReport(updated.date, updated.analysis.summary)
          }
        }}
      />
    )
  }

  if (phase === 'history') {
    return (
      <div className="view">
        <div className="game-top">
          <button type="button" className="back" onClick={() => setPhase('setup')}>
            ‹ Jugar
          </button>
          <span className="tiny muted">{archive.length} guardadas</span>
        </div>

        <header className="page-head">
          <p className="eyebrow">Archivo</p>
          <h1>Mis partidas</h1>
          <p className="lead small">
            Todas tus partidas quedan guardadas. Abre una y el coach la analiza jugada a
            jugada: qué jugaste, qué debiste jugar y dónde se te escapó la partida.
          </p>
        </header>

        <section className="card pgn-card">
          <div className="card-head">
            <h2>Importar y exportar</h2>
            <span className="tiny muted">PGN</span>
          </div>
          <p className="tiny muted">
            Carga partidas de Lichess o Chess.com para analizarlas con el coach, o guarda las
            tuyas en un archivo PGN.
          </p>
          <div className="pgn-actions">
            <button
              type="button"
              className="btn ghost small"
              onClick={() => {
                setPgnOpen(!pgnOpen)
                setPgnError('')
              }}
            >
              {pgnOpen ? 'Cerrar importación' : 'Importar PGN'}
            </button>
            <button
              type="button"
              className="btn ghost small"
              onClick={exportPgn}
              disabled={archive.length === 0}
            >
              Exportar todas ({archive.length})
            </button>
          </div>

          {pgnOpen && (
            <div className="pgn-import">
              <label className="btn ghost small pgn-file">
                Elegir archivo .pgn
                <input type="file" accept=".pgn,text/plain" onChange={onPgnFile} />
              </label>
              <textarea
                className="pgn-text"
                value={pgnText}
                onChange={(event) => setPgnText(event.target.value)}
                rows={6}
                placeholder={'[Event "Partida"]\n[White "..."]\n[Black "..."]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 ...'}
              />
              <span className="label">Juego con</span>
              <div className="chips">
                <button
                  type="button"
                  className={`chip ${pgnColor === 'w' ? 'active' : ''}`}
                  onClick={() => setPgnColor('w')}
                >
                  Blancas
                </button>
                <button
                  type="button"
                  className={`chip ${pgnColor === 'b' ? 'active' : ''}`}
                  onClick={() => setPgnColor('b')}
                >
                  Negras
                </button>
              </div>
              <button
                type="button"
                className="btn primary small wide"
                onClick={importPgn}
                disabled={!pgnText.trim()}
              >
                Importar
              </button>
            </div>
          )}

          {pgnMessage && <p className="tiny ok">{pgnMessage}</p>}
          {pgnError && <p className="tiny pgn-error">{pgnError}</p>}
        </section>

        {archive.length === 0 ? (
          <p className="tiny muted">Todavía no hay partidas guardadas.</p>
        ) : (
          <div className="archive-list">
            {archive.map((item) => (
              <button
                type="button"
                key={item.id}
                className="archive-row"
                onClick={() => setReview(item)}
              >
                <span className={`history-dot ${item.outcome}`} />
                <span className="archive-main">
                  <strong>
                    {item.title ??
                      `${OUTCOME_LABEL[item.outcome] ?? 'Partida'} · ${item.mode === 'coach' ? 'Coach' : 'Única'}${item.time !== 'none' ? ` · ${TIME_CONTROLS.find(([id]) => id === item.time)?.[1] ?? ''}` : ''}`}
                  </strong>
                  <span className="tiny muted">
                    {item.source === 'pgn'
                      ? `Importada · ${OUTCOME_LABEL[item.outcome] ?? ''} · `
                      : `${PLAY_LEVELS[item.level]?.label ?? 'Club'} · `}
                    {Math.ceil(item.moves.length / 2)}{' '}
                    {Math.ceil(item.moves.length / 2) === 1 ? 'jugada' : 'jugadas'} ·{' '}
                    {shortDate(item.date)}
                    {item.analysis ? ' · ✓ analizada' : ''}
                  </span>
                </span>
                <span className="chev">›</span>
              </button>
            ))}
          </div>
        )}
      </div>
    )
  }

  if (phase === 'setup') {
    return (
      <div className="view">
        <header className="page-head">
          <p className="eyebrow">Modo partida</p>
          <h1>{mode === 'coach' ? 'Juega contra tu coach' : 'Partida única'}</h1>
          <p className="lead small">
            {mode === 'coach'
              ? 'Un bot con motor Stockfish te responde y, después de cada jugada, te dice qué era mejor y por qué. También te avisa de sus amenazas antes de que lleguen.'
              : 'Una partida normal, sin pistas ni explicaciones: solo tú, el tablero y el bot. Sirve para medir tu nivel real.'}
          </p>
        </header>

        {saved && (
          <section className="card">
            <div className="card-head">
              <h2>Partida en curso</h2>
              <span className="tiny muted">
                {saved.mode === 'coach' ? 'Coach' : 'Partida única'} ·{' '}
                {PLAY_LEVELS[saved.level]?.label ?? 'Club'} ·{' '}
                {saved.time && saved.time !== 'none'
                  ? `${TIME_CONTROLS.find(([id]) => id === saved.time)?.[1] ?? ''} · `
                  : ''}
                {Math.ceil(saved.moves.length / 2)}{' '}
                {Math.ceil(saved.moves.length / 2) === 1 ? 'jugada' : 'jugadas'}
              </span>
            </div>
            <p className="tiny muted">
              Se guardó automáticamente. Puedes continuarla justo donde la dejaste.
            </p>
            <button type="button" className="btn primary wide" onClick={resumeGame}>
              Continuar partida
            </button>
            <button
              type="button"
              className="btn ghost wide"
              onClick={() => {
                clearSavedGame()
                setSaved(null)
              }}
            >
              Empezar de cero
            </button>
          </section>
        )}

        {lastGame && lastGame.moves.length > 0 && (
          <section className="card">
            <div className="card-head">
              <h2>Repasar última partida</h2>
              <span className="tiny muted">
                {lastGame.mode === 'coach' ? 'Coach' : 'Partida única'} ·{' '}
                {PLAY_LEVELS[lastGame.level]?.label ?? 'Club'}
              </span>
            </div>
            <p className="tiny muted">
              {lastGame.outcome === 'win'
                ? 'Victoria'
                : lastGame.outcome === 'draw'
                  ? 'Tablas'
                  : 'Derrota'}{' '}
              · {Math.ceil(lastGame.moves.length / 2)}{' '}
              {Math.ceil(lastGame.moves.length / 2) === 1 ? 'jugada' : 'jugadas'}
              {lastGame.analysis ? ' · analizada' : ''}
            </p>
            <button
              type="button"
              className="btn ghost wide"
              onClick={() => setReview(lastGame)}
            >
              Abrir visor
            </button>
            <button
              type="button"
              className="btn ghost wide"
              onClick={() => setPhase('history')}
            >
              Mis partidas ({archive.length})
            </button>
          </section>
        )}

        <section className="card">
          <div className="field">
            <span className="label">Modo</span>
            <div className="chips wrap">
              <button
                type="button"
                className={`chip ${mode === 'coach' ? 'active' : ''}`}
                onClick={() => setMode('coach')}
              >
                Con coach
              </button>
              <button
                type="button"
                className={`chip ${mode === 'single' ? 'active' : ''}`}
                onClick={() => setMode('single')}
              >
                Partida única
              </button>
            </div>
            <p className="tiny muted">
              {mode === 'coach'
                ? 'Análisis de cada jugada, amenazas del rival y plan recomendado. Ideal para aprender.'
                : 'Sin ayudas ni comentarios. Al terminar no hay informe: solo el resultado.'}
            </p>
          </div>

          <div className="field">
            <span className="label">Modalidad</span>
            <div className="chips wrap">
              {TIME_CONTROLS.map(([id, label]) => (
                <button
                  type="button"
                  key={id}
                  className={`chip ${timeId === id ? 'active' : ''}`}
                  onClick={() => setTimeId(id)}
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="tiny muted">
              {mode === 'coach'
                ? 'El reloj se pausa mientras el coach analiza: el tiempo de espera del motor no te consume minutos. Solo corre tu reloj cuando te toca pensar.'
                : 'Con reloj, cada jugada suma su incremento y perder el tiempo es derrota.'}
            </p>
          </div>

          <div className="field">
            <span className="label">Nivel del rival</span>
            <div className="chips wrap">
              <button
                type="button"
                className={`chip ${level === 'auto' ? 'active' : ''}`}
                onClick={() => setLevel('auto')}
              >
                Automático
              </button>
              {LEVEL_IDS.map((id) => (
                <button
                  type="button"
                  key={id}
                  className={`chip ${level === id ? 'active' : ''}`}
                  onClick={() => setLevel(id)}
                >
                  {PLAY_LEVELS[id].label}
                </button>
              ))}
            </div>
            <p className="tiny muted">
              {estimate.rating
                ? `Tu nivel estimado es ${estimate.rating} Elo: el rival automático juega en ${levelLabel(autoLevel)}.${estimate.provisional ? ' Aún es provisional, mejora con más partidas.' : ''}`
                : 'Juega y analiza partidas para calibrar tu nivel. Mientras tanto, el rival automático juega en Club.'}
            </p>
          </div>

          <div className="field">
            <span className="label">Estilo del rival</span>
            <div className="chips wrap">
              {STYLE_OPTIONS.map(([id, label]) => (
                <button
                  type="button"
                  key={id}
                  className={`chip ${style === id ? 'active' : ''}`}
                  onClick={() => setStyle(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <span className="label">Tu color</span>
            <div className="chips">
              <button
                type="button"
                className={`chip ${color === 'w' ? 'active' : ''}`}
                onClick={() => setColor('w')}
              >
                Blancas
              </button>
              <button
                type="button"
                className={`chip ${color === 'b' ? 'active' : ''}`}
                onClick={() => setColor('b')}
              >
                Negras
              </button>
            </div>
          </div>

          <button type="button" className="btn primary wide" onClick={startGame}>
            Empezar partida
          </button>
          <button type="button" className="btn ghost wide" onClick={toggleSound}>
            {muted ? 'Sonido: apagado' : 'Sonido: activado'}
          </button>
          <p className="tiny muted center">
            Motor local: Stockfish 19 (WASM). Funciona sin conexión y sin enviar tus partidas.
          </p>
        </section>

        <section className="card prose">
          <h2>{coaching ? 'Cómo te entrena' : 'Para qué sirve la partida única'}</h2>
          <p>
            {coaching
              ? 'Cada jugada se compara con la mejor del motor. Si pierdes más de un peón de evaluación, el coach te lo dice y te muestra la jugada correcta. Antes de que muevas, te explica qué busca el rival, qué puede responder y qué plan seguir.'
              : 'Jugar sin ayudas es la única forma de saber qué decisiones tomas por ti mismo. Elige un nivel exigente y comprueba cuánto aguantas sin pistas, deshacer ni comentarios.'}
          </p>
        </section>
      </div>
    )
  }

  const myTurn = game && phase === 'playing' && game.turn() === color && !thinking

  return (
    <div className="view">
      <div className="game-top">
        <button type="button" className="back" onClick={() => setPhase('setup')}>
          ‹ Ajustes
        </button>
        <span className="tiny muted">
          {coaching ? 'Coach' : 'Partida única'} · {levelLabel(resolvedLevel)}
          {level === 'auto' ? ' (auto)' : ''} ·{' '}
          {STYLE_OPTIONS.find(([id]) => id === style)?.[1]}
          {timed ? ` · ${timeControl[1]}` : ''}
        </span>
      </div>

      {timed &&
        (coaching ? (
          <>
            <div className="clocks solo">
              <div
                className={`clock ${game && game.turn() === color && phase === 'playing' ? 'active' : ''} ${clock[color] < 30000 ? 'low' : ''}`}
              >
                <span>Tu tiempo</span>
                <strong>{fmtClock(clock[color])}</strong>
              </div>
            </div>
            <p className="clock-note tiny muted left">
              En modo coach solo corre tu reloj: el rival no gasta tiempo.
            </p>
          </>
        ) : (
          <div className="clocks">
            <div
              className={`clock ${game && game.turn() === botColor && phase === 'playing' ? 'active' : ''} ${clock[botColor] < 30000 ? 'low' : ''}`}
            >
              <span>Rival</span>
              <strong>{fmtClock(clock[botColor])}</strong>
            </div>
            <div
              className={`clock ${game && game.turn() === color && phase === 'playing' ? 'active' : ''} ${clock[color] < 30000 ? 'low' : ''}`}
            >
              <span>Tú</span>
              <strong>{fmtClock(clock[color])}</strong>
            </div>
          </div>
        ))}

      {timed && clockPaused && phase === 'playing' && (
        <p className="clock-note tiny muted">Reloj en pausa · el coach está analizando</p>
      )}

      <div className="board-wrap">
        <Board
          fen={fen}
          orientation={color}
          selected={selected}
          targets={targets}
          lastMove={lastMove}
          animations={animations}
          onSquare={onSquare}
          interactive={myTurn}
          label={coaching ? 'Partida contra el coach' : 'Partida única contra el bot'}
        />
      </div>

      <div className="game-status">
        {phase === 'playing' &&
          (thinking
            ? coaching
              ? 'El coach está pensando…'
              : 'El rival está pensando…'
            : myTurn
              ? coaching
                ? 'Te toca mover · el análisis está listo'
                : 'Te toca mover'
              : 'Turno del rival')}
        {phase === 'finished' && result?.title}

      </div>

      {history.length > 0 && phase === 'playing' && (
        <div className="move-strip" aria-label="Jugadas de la partida">
          {history.map((san, index) => (
            <span key={`${index}-${san}`} className="move-chip">
              {index % 2 === 0 ? `${Math.floor(index / 2) + 1}.` : ''}{' '}
              {showSan ? san : historyWords[index] ?? san}
            </span>
          ))}
        </div>
      )}

      {phase === 'playing' && (
        <>
          {coaching && (
            <CoachPanel fen={fen} briefing={briefing} botNote={botNote} messages={messages} />
          )}
          {!coaching && messages.length > 0 && (
            <div className="coach-feed">
              {messages.map((message, index) => (
                <article key={`${index}-${message.title}`} className={`coach-msg ${message.tone}`}>
                  <strong>{message.title}</strong>
                  <p>{message.text}</p>
                </article>
              ))}
            </div>
          )}
          <div className="game-actions">
            {coaching && (
              <button type="button" className="btn ghost small" onClick={hint} disabled={!myTurn}>
                Pista
              </button>
            )}
            {coaching && (
              <button
                type="button"
                className="btn ghost small"
                onClick={undo}
                disabled={thinking || history.length < 2}
              >
                Deshacer
              </button>
            )}
            <button type="button" className="btn ghost small" onClick={resign}>
              Rendirse
            </button>
            <button type="button" className="btn ghost small" onClick={toggleSound}>
              {muted ? 'Sonido off' : 'Sonido on'}
            </button>
          </div>
        </>
      )}

      {phase === 'finished' && (
        <section className="card">
          <h2>{result?.title}</h2>
          <p className="muted small-text">{result?.detail}</p>
          {lastGame && lastGame.moves.length > 0 && (
            <button
              type="button"
              className="btn primary wide"
              onClick={() => setReview(lastGame)}
            >
              Análisis del coach
            </button>
          )}
          <button type="button" className="btn ghost wide" onClick={startGame}>
            {coaching ? 'Revancha' : 'Jugar otra partida'}
          </button>
          <button type="button" className="btn ghost wide" onClick={() => setPhase('setup')}>
            Cambiar nivel, estilo o modo
          </button>
        </section>
      )}

    </div>
  )
}
