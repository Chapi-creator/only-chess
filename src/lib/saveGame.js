const KEY = 'onlychess:game:v1'

function validMoves(moves) {
  return Array.isArray(moves) && moves.every((move) => typeof move === 'string')
}

export function readSavedGame() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const data = JSON.parse(raw)
    if (!data || !validMoves(data.moves) || data.moves.length === 0) return null
    return {
      mode: data.mode === 'single' ? 'single' : 'coach',
      level: typeof data.level === 'string' ? data.level : 'club',
      style: typeof data.style === 'string' ? data.style : 'universal',
      color: data.color === 'b' ? 'b' : 'w',
      time: typeof data.time === 'string' ? data.time : 'none',
      clock:
        data.clock && Number.isFinite(data.clock.w) && Number.isFinite(data.clock.b)
          ? { w: Math.max(0, data.clock.w), b: Math.max(0, data.clock.b) }
          : null,
      moves: data.moves.slice(0, 400),
      savedAt: Number(data.savedAt) || Date.now(),
    }
  } catch {
    return null
  }
}

export function saveGame(game) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...game, savedAt: Date.now() }))
  } catch {
    /* almacenamiento no disponible */
  }
}

export function clearSavedGame() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* almacenamiento no disponible */
  }
}
