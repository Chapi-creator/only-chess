const KEY = 'onlychess:daily-session:v1'

export function readDailySession(dateKey) {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (!parsed || parsed.date !== dateKey) return null
    const step = Math.min(Math.max(Number(parsed.step) || 0, 0), 3)
    const done = Array.isArray(parsed.done) ? parsed.done.map(Boolean) : []
    return { step, done }
  } catch {
    return null
  }
}

export function saveDailySession(dateKey, { step, done }) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ date: dateKey, step, done }))
  } catch {
    // Sin espacio: la sesión sigue funcionando, solo no se reanuda.
  }
}

export function clearDailySession() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Nada que limpiar.
  }
}
