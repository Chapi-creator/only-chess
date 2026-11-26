import { PLAY_LEVELS } from './stockfish.js'

export const LEVEL_RATING = {
  aprendiz: 500,
  club: 900,
  candidato: 1200,
  maestro: 1600,
  granmaestro: 2000,
}

const ACCURACY_POINTS = [
  [0, 300],
  [40, 500],
  [50, 700],
  [60, 950],
  [70, 1200],
  [80, 1500],
  [90, 1900],
  [100, 2300],
]

function ratingFromAccuracy(accuracy) {
  const value = Math.max(0, Math.min(100, accuracy))
  for (let index = 1; index < ACCURACY_POINTS.length; index += 1) {
    const [x1, y1] = ACCURACY_POINTS[index - 1]
    const [x2, y2] = ACCURACY_POINTS[index]
    if (value <= x2) {
      const ratio = (value - x1) / (x2 - x1)
      return y1 + ratio * (y2 - y1)
    }
  }
  return ACCURACY_POINTS[ACCURACY_POINTS.length - 1][1]
}

export function levelForRating(rating) {
  if (rating < 700) return 'aprendiz'
  if (rating < 1050) return 'club'
  if (rating < 1400) return 'candidato'
  if (rating < 1800) return 'maestro'
  return 'granmaestro'
}

export function estimateRating(games = []) {
  const recent = games.slice(-20)
  if (recent.length === 0) {
    return { rating: null, level: 'club', games: 0, provisional: true, accuracy: null }
  }

  let rating = 800
  let count = 0
  let accuracySum = 0
  let accuracyCount = 0

  for (const game of recent) {
    const opponent = LEVEL_RATING[game.level] ?? LEVEL_RATING.club
    const score = game.outcome === 'win' ? 1 : game.outcome === 'draw' ? 0.5 : 0
    const expected = 1 / (1 + 10 ** ((opponent - rating) / 400))
    const k = count < 5 ? 40 : 24
    rating += k * (score - expected)

    if (typeof game.accuracy === 'number') {
      const target = ratingFromAccuracy(game.accuracy)
      rating += (target - rating) * 0.12
      accuracySum += game.accuracy
      accuracyCount += 1
    }

    count += 1
  }

  rating = Math.max(300, Math.min(2400, Math.round(rating / 25) * 25))

  return {
    rating,
    level: levelForRating(rating),
    games: recent.length,
    provisional: recent.length < 5,
    accuracy: accuracyCount ? Math.round(accuracySum / accuracyCount) : null,
  }
}

export function levelLabel(levelId) {
  return PLAY_LEVELS[levelId]?.label ?? 'Club'
}
