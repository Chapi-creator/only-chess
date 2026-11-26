import { useCallback, useEffect, useState } from 'react'

const KEY = 'gambit-lab:progress:v2'
const LEGACY_KEY = 'gambit-lab:progress:v1'

const EMPTY = {
  xp: 0,
  gambits: [],
  puzzles: [],
  mates: [],
  games: [],
  mistakes: [],
  daily: [],
}

function sanitize(parsed) {
  return {
    xp: Number(parsed.xp) || 0,
    gambits: Array.isArray(parsed.gambits) ? parsed.gambits : [],
    puzzles: Array.isArray(parsed.puzzles) ? parsed.puzzles : [],
    mates: Array.isArray(parsed.mates) ? parsed.mates : [],
    mistakes: Array.isArray(parsed.mistakes) ? parsed.mistakes : [],
    daily: Array.isArray(parsed.daily) ? parsed.daily.filter((key) => typeof key === 'string') : [],
    games: Array.isArray(parsed.games)
      ? parsed.games.filter((game) => game && typeof game === 'object').slice(-20)
      : [],
  }
}

function read() {
  try {
    const raw = localStorage.getItem(KEY) ?? localStorage.getItem(LEGACY_KEY)
    if (!raw) return EMPTY
    return sanitize(JSON.parse(raw))
  } catch {
    return EMPTY
  }
}

export const LEVELS = [
  { min: 0, name: 'Peón' },
  { min: 60, name: 'Aprendiz' },
  { min: 140, name: 'Táctico' },
  { min: 260, name: 'Candidato' },
  { min: 420, name: 'Maestro' },
]

export function levelFor(xp) {
  let current = LEVELS[0]
  for (const level of LEVELS) if (xp >= level.min) current = level
  const index = LEVELS.indexOf(current)
  const next = LEVELS[index + 1]
  const span = next ? next.min - current.min : 1
  const into = xp - current.min
  return {
    name: current.name,
    next: next ? next.name : null,
    toNext: next ? Math.max(0, next.min - xp) : 0,
    percent: next ? Math.min(100, Math.round((into / span) * 100)) : 100,
  }
}

export function useProgress() {
  const [state, setState] = useState(read)

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state))
    } catch {
      /* almacenamiento no disponible */
    }
  }, [state])

  const addGambit = useCallback((id) => {
    setState((s) =>
      s.gambits.includes(id) ? s : { ...s, gambits: [...s.gambits, id], xp: s.xp + 20 },
    )
  }, [])

  const addPuzzle = useCallback((id) => {
    setState((s) =>
      s.puzzles.includes(id) ? s : { ...s, puzzles: [...s.puzzles, id], xp: s.xp + 25 },
    )
  }, [])

  const addMate = useCallback((id) => {
    setState((s) =>
      s.mates.includes(id) ? s : { ...s, mates: [...s.mates, id], xp: s.xp + 15 },
    )
  }, [])

  const addMistake = useCallback((id) => {
    setState((s) =>
      s.mistakes.includes(id) ? s : { ...s, mistakes: [...s.mistakes, id], xp: s.xp + 15 },
    )
  }, [])

  const addDaily = useCallback((dateKey) => {
    setState((s) =>
      s.daily.includes(dateKey)
        ? s
        : { ...s, daily: [...s.daily, dateKey], xp: s.xp + 30 },
    )
  }, [])

  const addResult = useCallback((entry) => {
    setState((s) => ({
      ...s,
      xp: s.xp + 15,
      games: [
        ...s.games.slice(-19),
        {
          date: entry.date,
          mode: entry.mode,
          level: entry.level,
          color: entry.color,
          outcome: entry.outcome,
          moves: entry.moves,
          accuracy: null,
        },
      ],
    }))
  }, [])

  const attachReport = useCallback((date, report) => {
    setState((s) => ({
      ...s,
      xp: s.xp + 10,
      games: s.games.map((game) =>
        game.date === date
          ? {
              ...game,
              accuracy: report.accuracy,
              blunders: report.blunders,
              mistakes: report.mistakes,
              analyzed: true,
            }
          : game,
      ),
    }))
  }, [])

  const reset = useCallback(() => setState(EMPTY), [])

  return {
    ...state,
    addGambit,
    addPuzzle,
    addMate,
    addMistake,
    addDaily,
    addResult,
    attachReport,
    reset,
  }
}
