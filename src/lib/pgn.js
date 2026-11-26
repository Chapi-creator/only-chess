import { Chess } from 'chess.js'

const RESULT_TOKEN = /^(1-0|0-1|1\/2-1\/2|\*)$/

function normalizeDate(value) {
  if (!value || value === '????.??.??') return null
  const match = String(value).match(/^(\d{4})[.-](\d{2})[.-](\d{2})/)
  if (!match) return null
  const [, year, month, day] = match
  const date = new Date(`${year}-${month}-${day}T12:00:00Z`)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

function fallbackMoves(chunk) {
  const body = chunk
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\{[^}]*\}/g, ' ')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\$\d+/g, ' ')
    .replace(/\d+\.(\.\.)?/g, ' ')
  const tokens = body.split(/\s+/).filter((token) => token && !RESULT_TOKEN.test(token))
  const chess = new Chess()
  for (const token of tokens) {
    try {
      chess.move(token.replace(/[!?]+$/, ''))
    } catch {
      return null
    }
  }
  return chess.history()
}

function parseOne(chunk) {
  if (!chunk.trim()) return null
  try {
    const chess = new Chess()
    chess.loadPgn(chunk, { strict: false })
    const moves = chess.history()
    if (moves.length > 0) return { moves, headers: chess.header() ?? {} }
  } catch {
    /* prueba el modo flexible */
  }

  const moves = fallbackMoves(chunk)
  if (!moves || moves.length === 0) return null
  return { moves, headers: {} }
}

export function parsePgn(text) {
  const normalized = (text ?? '').replace(/\r\n?/g, '\n').trim()
  if (!normalized) return []
  const chunks = normalized
    .split(/\n\s*\n(?=\s*\[)/)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
  const games = []
  for (const chunk of chunks) {
    const parsed = parseOne(chunk)
    if (parsed) games.push(parsed)
  }
  if (games.length === 0) {
    const single = parseOne(normalized)
    if (single) games.push(single)
  }
  return games
}

function outcomeFor(result, color) {
  if (result === '1-0') return color === 'w' ? 'win' : 'loss'
  if (result === '0-1') return color === 'b' ? 'win' : 'loss'
  return 'draw'
}

function titleFor(headers) {
  const white = headers.White && headers.White !== '?' ? headers.White : ''
  const black = headers.Black && headers.Black !== '?' ? headers.Black : ''
  if (white && black) return `${white} vs ${black}`
  if (white || black) return white || black
  return 'Partida importada'
}

export function pgnToGames(text, color = 'w', now = Date.now()) {
  return parsePgn(text)
    .map((parsed, index) => {
      if (parsed.moves.length === 0) return null
      const result = parsed.headers.Result ?? '*'
      return {
        id: `pgn-${now}-${index}-${Math.random().toString(36).slice(2, 6)}`,
        date: normalizeDate(parsed.headers.Date) ?? new Date(now + index).toISOString(),
        mode: 'single',
        source: 'pgn',
        title: titleFor(parsed.headers).slice(0, 80),
        level: 'club',
        style: 'universal',
        color: color === 'b' ? 'b' : 'w',
        time: 'none',
        outcome: outcomeFor(result, color),
        moves: parsed.moves,
      }
    })
    .filter(Boolean)
}

export function pgnResult(game) {
  if (game.outcome === 'draw') return '1/2-1/2'
  const winner = game.outcome === 'win' ? game.color : game.color === 'w' ? 'b' : 'w'
  return winner === 'w' ? '1-0' : '0-1'
}

function pgnDate(iso) {
  try {
    const date = new Date(iso)
    if (Number.isNaN(date.getTime())) return '????.??.??'
    const month = `${date.getMonth() + 1}`.padStart(2, '0')
    const day = `${date.getDate()}`.padStart(2, '0')
    return `${date.getFullYear()}.${month}.${day}`
  } catch {
    return '????.??.??'
  }
}

export function buildPgn(game) {
  const result = pgnResult(game)
  const white = game.color === 'w' ? 'Tú' : 'Rival'
  const black = game.color === 'w' ? 'Rival' : 'Tú'
  const tokens = []
  game.moves.forEach((san, index) => {
    if (index % 2 === 0) tokens.push(`${index / 2 + 1}.`)
    tokens.push(san)
  })
  tokens.push(result)

  const headers = [
    '[Event "Only Chess"]',
    '[Site "Only Chess"]',
    `[Date "${pgnDate(game.date)}"]`,
    '[Round "-"]',
    `[White "${white}"]`,
    `[Black "${black}"]`,
    `[Result "${result}"]`,
  ]

  return `${headers.join('\n')}\n\n${tokens.join(' ')}\n`
}

export function buildPgnMany(games) {
  return games.map(buildPgn).join('\n')
}

export function downloadText(filename, text, type = 'application/x-chess-pgn') {
  try {
    const blob = new Blob([text], { type })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    return true
  } catch {
    return false
  }
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}
