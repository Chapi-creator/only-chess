const KEY = 'onlychess:games:v1'
const LEGACY_KEY = 'onlychess:lastgame:v1'
const LIMIT = 30

function lossesFromEvals(evals) {
  return evals.slice(0, -1).map((before, index) => {
    const after = evals[index + 1]
    if (before == null || after == null) return 0
    const mover = index % 2 === 0 ? 'w' : 'b'
    const fromMover = mover === 'w' ? before : -before
    const afterMover = mover === 'w' ? after : -after
    return Math.max(0, Math.min(1500, Math.round(fromMover - afterMover)))
  })
}

function normalize(data) {
  if (!data || !Array.isArray(data.moves)) return null
  const moves = data.moves.filter((move) => typeof move === 'string').slice(0, 400)
  if (moves.length === 0) return null

  let analysis = null
  const evals = data.analysis?.evals ?? data.evals
  if (Array.isArray(evals) && evals.length === moves.length + 1) {
    const cleanEvals = evals.map((value) => (typeof value === 'number' ? value : null))
    const losses =
      Array.isArray(data.analysis?.losses) && data.analysis.losses.length === moves.length
        ? data.analysis.losses.map((value) => (Number.isFinite(value) ? value : 0))
        : lossesFromEvals(cleanEvals)
    analysis = {
      evals: cleanEvals,
      best: moves.map((_, index) =>
        typeof data.analysis?.best?.[index] === 'string' ? data.analysis.best[index] : null,
      ),
      losses,
      summary: data.analysis?.summary ?? null,
    }
  }

  return {
    id:
      typeof data.id === 'string' && data.id
        ? data.id
        : typeof data.date === 'string'
          ? data.date
          : `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    date: typeof data.date === 'string' ? data.date : new Date().toISOString(),
    mode: data.mode === 'single' ? 'single' : 'coach',
    source: data.source === 'pgn' ? 'pgn' : 'app',
    title:
      typeof data.title === 'string' && data.title.trim() ? data.title.trim().slice(0, 80) : null,
    level: typeof data.level === 'string' ? data.level : 'club',
    style: typeof data.style === 'string' ? data.style : 'universal',
    color: data.color === 'b' ? 'b' : 'w',
    time: typeof data.time === 'string' ? data.time : 'none',
    outcome: ['win', 'loss', 'draw'].includes(data.outcome) ? data.outcome : 'loss',
    moves,
    analysis,
  }
}

function write(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, LIMIT)))
  } catch {
    /* almacenamiento no disponible */
  }
}

export function readArchive() {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const list = JSON.parse(raw)
      if (Array.isArray(list)) return list.map(normalize).filter(Boolean).slice(0, LIMIT)
    }
    const legacy = localStorage.getItem(LEGACY_KEY)
    if (!legacy) return []
    const migrated = normalize(JSON.parse(legacy))
    if (!migrated) return []
    write([migrated])
    return [migrated]
  } catch {
    return []
  }
}

export function addArchivedGame(game) {
  const entry = normalize(game)
  if (!entry) return readArchive()
  const next = [entry, ...readArchive().filter((item) => item.id !== entry.id)].slice(0, LIMIT)
  write(next)
  return next
}

export function addArchivedGames(games) {
  const entries = games.map(normalize).filter(Boolean)
  if (entries.length === 0) return readArchive()
  const existing = readArchive()
  const ids = new Set(entries.map((entry) => entry.id))
  const next = [...entries, ...existing.filter((game) => !ids.has(game.id))].slice(0, LIMIT)
  write(next)
  return next
}

export function updateArchivedGame(id, patch) {
  const next = readArchive().map((game) =>
    game.id === id ? normalize({ ...game, ...patch, id }) : game,
  )
  write(next)
  return next
}
