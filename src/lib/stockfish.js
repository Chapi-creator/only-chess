import { Chess } from 'chess.js'

const ENGINE_PATH = `${import.meta.env.BASE_URL}engine/stockfish-19-lite-single.js`
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }

export const PLAY_LEVELS = {
  aprendiz: { label: 'Aprendiz', rating: 500, depth: 3, skill: 0, movetime: 500, blunderChance: 0.18 },
  club: { label: 'Club', rating: 900, depth: 6, skill: 5 },
  candidato: { label: 'Candidato', rating: 1200, depth: 10, skill: 11, movetime: 2500 },
  maestro: { label: 'Maestro', rating: 1600, depth: 13, skill: 17, movetime: 3500 },
  granmaestro: { label: 'Gran Maestro', rating: 2000, depth: 16, skill: 20, movetime: 5000 },
}

export function cpFromInfo(info) {
  if (!info || !info.score) return 0
  if (info.score.type === 'mate') {
    return info.score.value > 0
      ? 100000 - info.score.value * 100
      : -100000 - info.score.value * 100
  }
  return info.score.value
}

export function uciToSan(fen, uci) {
  if (!uci || uci === '(none)') return null
  try {
    const game = new Chess(fen)
    const move = game.move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci[4] ?? 'q',
    })
    return move ? move.san : null
  } catch {
    return null
  }
}

export function pvToSan(fen, pv = [], limit = 6) {
  const game = new Chess(fen)
  const list = []
  for (const uci of pv.slice(0, limit)) {
    try {
      const move = game.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci[4] ?? 'q',
      })
      if (!move) break
      list.push(move.san)
    } catch {
      break
    }
  }
  return list
}

class StockfishClient {
  constructor() {
    this.worker = null
    this.ready = null
    this.queue = []
    this.busy = false
    this.current = null
    this.timer = null
    this.guard = null
  }

  start() {
    if (this.ready) return this.ready
    this.ready = new Promise((resolve, reject) => {
      try {
        const worker = new Worker(ENGINE_PATH)
        this.worker = worker
        this.resolveReady = resolve
        this.rejectReady = reject
        worker.onmessage = (event) => this.handle(String(event.data))
        worker.onerror = (event) => {
          this.fail(new Error(event.message || 'No se pudo cargar el motor'))
        }
        worker.postMessage('uci')
      } catch (error) {
        this.reset()
        reject(error)
      }
    })
    return this.ready
  }

  reset() {
    clearTimeout(this.timer)
    clearTimeout(this.guard)
    this.worker = null
    this.ready = null
    this.busy = false
    this.current = null
  }

  fail(error) {
    this.rejectReady?.(error)
    if (this.current) {
      this.current.reject(error)
      this.current = null
    }
    this.queue.splice(0).forEach((job) => job.reject(error))
    this.reset()
  }

  handle(line) {
    if (line === 'uciok') {
      this.worker.postMessage('setoption name Threads value 1')
      this.worker.postMessage('setoption name Hash value 16')
      this.worker.postMessage('isready')
      return
    }
    if (line === 'readyok') {
      this.resolveReady?.()
      this.pump()
      return
    }
    if (!this.current) return

    if (line.startsWith('info') && line.includes(' pv ')) {
      const depth = Number(/ depth (\d+)/.exec(line)?.[1] ?? 0)
      const multipv = Number(/multipv (\d+)/.exec(line)?.[1] ?? 1)
      const match = /score (cp|mate) (-?\d+)/.exec(line)
      const pv = / pv (.+)$/.exec(line)?.[1]?.trim().split(/\s+/) ?? []
      if (!match) return
      const entry = { depth, score: { type: match[1], value: Number(match[2]) }, pv }
      const existing = this.current.lines.get(multipv)
      if (!existing || depth >= existing.depth) this.current.lines.set(multipv, entry)
      return
    }

    if (line.startsWith('bestmove')) {
      const bestMove = line.split(/\s+/)[1]
      const entry = this.current
      this.current = null
      clearTimeout(this.timer)
      clearTimeout(this.guard)
      const lines = [...entry.lines.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([, value]) => value)
      entry.resolve({
        bestMove,
        depth: lines[0]?.depth ?? 0,
        score: lines[0]?.score ?? { type: 'cp', value: 0 },
        pv: lines[0]?.pv ?? [],
        lines,
      })
      this.busy = false
      this.pump()
    }
  }

  pump() {
    if (this.busy || !this.worker || this.queue.length === 0) return
    this.busy = true
    const job = this.queue.shift()
    const entry = { lines: new Map(), resolve: job.resolve, reject: job.reject }
    this.current = entry
    this.timer = setTimeout(() => {
      try {
        this.worker?.postMessage('stop')
      } catch {
        /* el motor ya terminó */
      }
    }, 20000)
    this.guard = setTimeout(() => {
      if (this.current !== entry) return
      this.current = null
      this.busy = false
      clearTimeout(this.timer)
      entry.reject(new Error('El motor tardó demasiado'))
      this.pump()
    }, 26000)
    this.worker.postMessage(`setoption name MultiPV value ${job.multipv}`)
    this.worker.postMessage(`setoption name Skill Level value ${job.skill}`)
    this.worker.postMessage(`position fen ${job.fen}`)
    this.worker.postMessage(
      job.movetime ? `go movetime ${job.movetime}` : `go depth ${job.depth}`,
    )
  }

  async go(fen, { depth = 10, skill = 20, multipv = 1, movetime = null } = {}) {
    await this.start()
    return new Promise((resolve, reject) => {
      this.queue.push({ fen, depth, skill, multipv, movetime, resolve, reject })
      this.pump()
    })
  }

  async analyse(fen, depth = 8) {
    try {
      return await this.go(fen, { depth, skill: 20, multipv: 1 })
    } catch {
      return null
    }
  }

  async analysePosition(fen, { depth = 9, multipv = 3 } = {}) {
    try {
      const info = await this.go(fen, { depth, skill: 20, multipv })
      if (!info) return null
      return {
        ...info,
        lines: info.lines.map((line) => ({ ...line, san: pvToSan(fen, line.pv, 6) })),
      }
    } catch {
      return null
    }
  }

  async play(fen, { level = 'club', style = 'universal' } = {}) {
    const config = PLAY_LEVELS[level] ?? PLAY_LEVELS.club
    let info = null
    try {
      info = await this.go(fen, {
        depth: config.depth,
        skill: config.skill,
        multipv: 4,
        movetime: config.movetime ?? null,
      })
    } catch {
      return null
    }
    if (!info) return null

    const game = new Chess(fen)
    const legal = game.moves({ verbose: true })
    if (legal.length === 0) return null

    const candidates = (info.lines ?? [])
      .map((line) => ({ uci: line.pv?.[0], score: cpFromInfo(line) }))
      .filter((candidate) => candidate.uci && candidate.uci !== '(none)')

    // Los niveles bajos fallan como un humano: eligen una de sus alternativas
    // peores, no una jugada legal al azar que regala la dama.
    if (config.blunderChance && Math.random() < config.blunderChance && candidates.length > 1) {
      const weaker = candidates.slice(1)
      const choice = weaker[Math.floor(Math.random() * weaker.length)]
      const move = game.move({
        from: choice.uci.slice(0, 2),
        to: choice.uci.slice(2, 4),
        promotion: choice.uci[4] ?? 'q',
      })
      if (move) return move
    }

    const uci = pickByStyle(game, candidates, style) ?? info.bestMove ?? candidates[0]?.uci
    if (uci) {
      const move = game.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci[4] ?? 'q',
      })
      if (move) return move
    }
    return legal[Math.floor(Math.random() * legal.length)]
  }

  async analyseGame(fens, { depth = 8 } = {}, onProgress) {
    const results = []
    for (let i = 0; i < fens.length; i += 1) {
      results.push(await this.analyse(fens[i], depth))
      onProgress?.(i + 1, fens.length)
    }
    return results
  }
}

function findKing(game, color) {
  for (const row of game.board()) {
    for (const square of row) {
      if (square && square.type === 'k' && square.color === color) {
        return {
          file: square.square.charCodeAt(0) - 97,
          rank: Number(square.square[1]) - 1,
        }
      }
    }
  }
  return null
}

function styleBonus(game, move, style) {
  if (style === 'universal' || !move) return 0
  const file = move.to.charCodeAt(0) - 97
  const rank = Number(move.to[1]) - 1
  const centrality = 6 - Math.abs(3.5 - file) - Math.abs(3.5 - rank)

  if (style === 'tactical') {
    let bonus = move.captured ? 25 + VALUE[move.captured] * 12 : 0
    if (move.san.includes('+')) bonus += 30
    return bonus
  }

  if (style === 'attacking') {
    const king = findKing(game, move.color === 'w' ? 'b' : 'w')
    const distance = king
      ? Math.abs(king.file - file) + Math.abs(king.rank - rank)
      : 7
    return (14 - distance * 2) * 6 + centrality * 4 + (move.san.includes('+') ? 25 : 0)
  }

  // Posicional: centro, enroque, desarrollo y peones centrales.
  let bonus = centrality * 8
  if (move.san.startsWith('O-O')) bonus += 25
  const homeRank = move.color === 'w' ? 1 : 8
  if (['n', 'b'].includes(move.piece) && Number(move.from[1]) === homeRank) bonus += 18
  if (move.piece === 'q' && Number(move.from[1]) === homeRank && game.history().length < 12) {
    bonus -= 12
  }
  if (move.piece === 'p' && ['d4', 'e4', 'd5', 'e5'].includes(move.to)) bonus += 10
  return bonus
}

function pickByStyle(game, candidates, style) {
  if (style === 'universal' || candidates.length < 2) return null
  const bestScore = Math.max(...candidates.map((candidate) => candidate.score))
  const margin = style === 'positional' ? 80 : 120
  const pool = candidates.filter((candidate) => candidate.score >= bestScore - margin)
  let best = null
  let bestBonus = -Infinity
  for (const { uci } of pool) {
    const move = game.move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci[4] ?? 'q',
    })
    if (!move) continue
    const bonus = styleBonus(game, move, style)
    game.undo()
    if (bonus > bestBonus) {
      bestBonus = bonus
      best = uci
    }
  }
  return best
}

export const stockfish = new StockfishClient()
