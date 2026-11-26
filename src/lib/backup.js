const PROGRESS_KEY = 'gambit-lab:progress:v2'
const GAMES_KEY = 'onlychess:games:v1'
const MISTAKES_KEY = 'onlychess:mistakes:v1'
const SAVED_GAME_KEY = 'onlychess:game:v1'
const DAILY_SESSION_KEY = 'onlychess:daily-session:v1'
const MAX_SIZE = 4_000_000

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function asArray(value) {
  return Array.isArray(value) ? value : []
}

export function buildBackup() {
  return {
    app: 'only-chess',
    kind: 'progress-backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: {
      progress: readJson(PROGRESS_KEY, {
        xp: 0,
        gambits: [],
        puzzles: [],
        mates: [],
        games: [],
        mistakes: [],
        daily: [],
      }),
      games: readJson(GAMES_KEY, []),
      mistakes: readJson(MISTAKES_KEY, {}),
      savedGame: readJson(SAVED_GAME_KEY, null),
      dailySession: readJson(DAILY_SESSION_KEY, null),
    },
  }
}

export function buildBackupText() {
  return JSON.stringify(buildBackup(), null, 2)
}

function normalizeProgress(progress) {
  if (!progress || typeof progress !== 'object') {
    throw new Error('La copia no contiene datos de progreso.')
  }
  return {
    xp: Number(progress.xp) || 0,
    gambits: asArray(progress.gambits).filter((id) => typeof id === 'string'),
    puzzles: asArray(progress.puzzles).filter((id) => typeof id === 'string'),
    mates: asArray(progress.mates).filter((id) => typeof id === 'string'),
    games: asArray(progress.games).filter((game) => game && typeof game === 'object'),
    mistakes: asArray(progress.mistakes).filter((id) => typeof id === 'string'),
    daily: asArray(progress.daily).filter((key) => typeof key === 'string'),
  }
}

function normalizeGames(games) {
  if (!Array.isArray(games)) throw new Error('La copia no contiene partidas válidas.')
  return games.filter(
    (game) => game && typeof game === 'object' && Array.isArray(game.moves) && game.moves.length > 0,
  )
}

function normalizeMistakes(mistakes) {
  if (!mistakes || typeof mistakes !== 'object' || Array.isArray(mistakes)) return {}
  return mistakes
}

function normalizeDailySession(session) {
  if (!session || typeof session !== 'object' || Array.isArray(session)) return null
  if (typeof session.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(session.date)) {
    return null
  }
  const step = Math.min(Math.max(Number(session.step) || 0, 0), 3)
  const done = Array.isArray(session.done)
    ? session.done.slice(0, 4).map((value) => Boolean(value))
    : []
  return { date: session.date, step, done }
}

export function parseBackup(text) {
  const raw = (text ?? '').trim()
  if (!raw) throw new Error('Pega el contenido de una copia o elige el archivo.')
  if (raw.length > MAX_SIZE) throw new Error('La copia es demasiado grande.')

  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error('El texto no es un archivo de copia válido.')
  }

  const data = parsed?.data ?? parsed
  if (!data || typeof data !== 'object') {
    throw new Error('La copia no tiene el formato de Only Chess.')
  }
  if (parsed?.app && parsed.app !== 'only-chess') {
    throw new Error('Ese archivo pertenece a otra aplicación.')
  }

  return {
    app: 'only-chess',
    version: 1,
    exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : null,
    data: {
      progress: normalizeProgress(data.progress),
      games: normalizeGames(data.games),
      mistakes: normalizeMistakes(data.mistakes),
      savedGame:
        data.savedGame && typeof data.savedGame === 'object' ? data.savedGame : null,
      dailySession: normalizeDailySession(data.dailySession),
    },
  }
}

export function backupSummary(backup) {
  const progress = backup.data.progress
  return {
    xp: progress.xp,
    games: backup.data.games.length,
    challenges:
      progress.gambits.length + progress.puzzles.length + progress.mates.length,
    daily: progress.daily.length,
    reviews: Object.keys(backup.data.mistakes).length,
    exportedAt: backup.exportedAt,
  }
}

export function restoreBackup(backup) {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(backup.data.progress))
    localStorage.setItem(GAMES_KEY, JSON.stringify(backup.data.games))
    localStorage.setItem(MISTAKES_KEY, JSON.stringify(backup.data.mistakes))
    if (backup.data.savedGame) {
      localStorage.setItem(SAVED_GAME_KEY, JSON.stringify(backup.data.savedGame))
    } else {
      localStorage.removeItem(SAVED_GAME_KEY)
    }
    if (backup.data.dailySession) {
      localStorage.setItem(DAILY_SESSION_KEY, JSON.stringify(backup.data.dailySession))
    } else {
      localStorage.removeItem(DAILY_SESSION_KEY)
    }
    return true
  } catch {
    throw new Error('No se pudo guardar la copia en este dispositivo (espacio insuficiente).')
  }
}
