import { Chess } from 'chess.js'
import { readArchive } from './gameArchive.js'

const KEY = 'onlychess:mistakes:v1'
const DAY = 24 * 60 * 60 * 1000

export const INTERVALS = [1, 3, 7, 21, 45]
export const BLUNDER_LOSS = 260

const clean = (san) => (san ?? '').replace(/[+#!?]/g, '')

export function buildMistakePuzzles(archive = readArchive()) {
  const puzzles = []

  for (const game of archive) {
    const analysis = game.analysis
    if (!analysis?.best || !analysis?.losses) continue

    const chess = new Chess()
    const fens = [chess.fen()]
    const moves = []
    for (const san of game.moves) {
      try {
        const move = chess.move(san)
        moves.push(move)
        fens.push(chess.fen())
      } catch {
        break
      }
    }

    for (let index = 0; index < moves.length; index += 1) {
      const mover = index % 2 === 0 ? 'w' : 'b'
      if (mover !== game.color) continue

      const loss = analysis.losses[index] ?? 0
      if (loss < BLUNDER_LOSS) continue

      const best = analysis.best[index]
      if (!best) continue

      let solution = null
      try {
        const probe = new Chess(fens[index])
        const move = probe.move(best)
        if (move) solution = move.san
      } catch {
        solution = null
      }
      if (!solution) continue
      if (clean(solution) === clean(moves[index].san)) continue

      puzzles.push({
        id: `${game.id}#${index}`,
        gameId: game.id,
        date: game.date,
        color: game.color,
        level: game.level,
        mode: game.mode,
        ply: index,
        moveNo: Math.floor(index / 2) + 1,
        fen: fens[index],
        solution,
        played: moves[index].san,
        loss,
      })
    }
  }

  return puzzles
}

export function readSchedules() {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

function writeSchedules(map) {
  try {
    localStorage.setItem(KEY, JSON.stringify(map))
  } catch {
    /* almacenamiento no disponible */
  }
}

export function scheduleFor(id, schedules = readSchedules()) {
  return schedules[id] ?? null
}

export function gradePuzzle(id, { solved, firstTry }, now = Date.now()) {
  const schedules = readSchedules()
  const previous = schedules[id] ?? { level: 0, reviews: 0, solved: 0, failed: 0 }
  const level = previous.level ?? 0
  let nextLevel = 0
  let due = now + INTERVALS[0] * DAY

  if (solved && firstTry) {
    due = now + INTERVALS[Math.min(level, INTERVALS.length - 1)] * DAY
    nextLevel = Math.min(level + 1, INTERVALS.length - 1)
  }

  const entry = {
    level: nextLevel,
    due,
    reviews: (previous.reviews ?? 0) + 1,
    solved: (previous.solved ?? 0) + (solved ? 1 : 0),
    failed: (previous.failed ?? 0) + (solved ? 0 : 1),
    last: now,
  }

  schedules[id] = entry
  writeSchedules(schedules)
  return entry
}

export function dueMistakes(puzzles, schedules, now = Date.now()) {
  return puzzles
    .filter((puzzle) => {
      const entry = schedules[puzzle.id]
      return !entry || !entry.due || entry.due <= now
    })
    .sort((a, b) => b.loss - a.loss)
}

export function nextDueAt(puzzles, schedules) {
  let soonest = null
  for (const puzzle of puzzles) {
    const entry = schedules[puzzle.id]
    if (!entry?.due) continue
    if (!soonest || entry.due < soonest) soonest = entry.due
  }
  return soonest
}

export function formatDue(timestamp) {
  if (!timestamp) return ''
  const days = Math.ceil((timestamp - Date.now()) / DAY)
  if (days <= 0) return 'hoy'
  if (days === 1) return 'mañana'
  return `en ${days} días`
}

export function puzzleStats(puzzles, schedules) {
  let learned = 0
  let reviews = 0
  for (const puzzle of puzzles) {
    const entry = schedules[puzzle.id]
    if (!entry) continue
    if ((entry.solved ?? 0) > 0) learned += 1
    reviews += entry.reviews ?? 0
  }
  return { total: puzzles.length, learned, reviews }
}
