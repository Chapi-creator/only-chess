export function todayKey(date = new Date()) {
  const year = date.getFullYear()
  const month = `${date.getMonth() + 1}`.padStart(2, '0')
  const day = `${date.getDate()}`.padStart(2, '0')
  return `${year}-${month}-${day}`
}

function shiftKey(key, days) {
  const date = new Date(`${key}T12:00:00`)
  date.setDate(date.getDate() + days)
  return todayKey(date)
}

export function daySeed(key = todayKey()) {
  let hash = 0
  for (let index = 0; index < key.length; index += 1) {
    hash = (hash * 31 + key.charCodeAt(index)) % 1000003
  }
  return hash
}

export function dailyStreak(days = []) {
  const set = new Set(days)
  let cursor = todayKey()
  if (!set.has(cursor)) cursor = shiftKey(cursor, -1)
  let streak = 0
  while (set.has(cursor)) {
    streak += 1
    cursor = shiftKey(cursor, -1)
  }
  return streak
}

export function bestStreak(days = []) {
  const sorted = [...new Set(days)].sort()
  let best = 0
  let run = 0
  let previous = null
  for (const key of sorted) {
    run = previous && shiftKey(previous, 1) === key ? run + 1 : 1
    best = Math.max(best, run)
    previous = key
  }
  return best
}
