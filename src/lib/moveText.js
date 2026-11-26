import { Chess } from 'chess.js'

const PIECE = {
  p: 'peón',
  n: 'caballo',
  b: 'alfil',
  r: 'torre',
  q: 'dama',
  k: 'rey',
}

const ARTICLE = { p: 'el', n: 'el', b: 'el', r: 'la', q: 'la', k: 'el' }

const PROMOTION = { q: 'dama', r: 'torre', b: 'alfil', n: 'caballo' }

const CASTLE_LONG = 'enroque largo: el rey a c1 y la torre a d1'
const CASTLE_SHORT = 'enroque corto: el rey a g1 y la torre a f1'

function checkSuffix(san) {
  if ((san ?? '').endsWith('#')) return ' y da jaque mate'
  if ((san ?? '').endsWith('+')) return ' y da jaque'
  return ''
}

/** Describe una jugada a partir de la posición anterior. */
export function moveWords(fen, san) {
  try {
    const game = new Chess(fen)
    const move = game.move(san)
    if (!move) return sanWords(san)

    const suffix = checkSuffix(move.san)
    const piece = PIECE[move.piece] ?? 'pieza'
    const article = ARTICLE[move.piece] ?? 'la'

    if (move.flags.includes('k')) return `${CASTLE_SHORT}${suffix}`
    if (move.flags.includes('q')) return `${CASTLE_LONG}${suffix}`

    const promotion = move.promotion ? ` y corona ${PROMOTION[move.promotion] ?? 'dama'}` : ''

    if (move.flags.includes('e')) {
      return `${article} ${piece} de ${move.from} captura al paso en ${move.to}${promotion}${suffix}`
    }
    if (move.captured) {
      return `${article} ${piece} de ${move.from} captura en ${move.to}${promotion}${suffix}`
    }
    return `${article} ${piece} de ${move.from} a ${move.to}${promotion}${suffix}`
  } catch {
    return sanWords(san)
  }
}

/** Describe una jugada cuando solo se conoce su notación. */
export function sanWords(san) {
  const raw = (san ?? '').trim()
  if (!raw) return ''
  if (raw.startsWith('O-O-O')) return `${CASTLE_LONG}${checkSuffix(raw)}`
  if (raw.startsWith('O-O')) return `${CASTLE_SHORT}${checkSuffix(raw)}`

  const suffix = checkSuffix(raw)
  const body = raw.replace(/[+#!?]+$/g, '')
  const promotion = body.match(/=([QRBN])/)?.[1]
  const destination = body.match(/([a-h][1-8])(?:=[QRBN])?$/)?.[1]
  const pieceLetter = /^[KQRBN]/.exec(body)?.[0]
  const type = pieceLetter ? pieceLetter.toLowerCase() : 'p'
  const piece = PIECE[type] ?? 'pieza'
  const article = ARTICLE[type] ?? 'la'
  const capture = body.includes('x')
  const target = destination ?? 'su casilla'

  let text
  if (capture) text = `${article} ${piece} captura en ${target}`
  else text = `${article} ${piece} a ${target}`

  if (promotion) text += ` y corona ${PROMOTION[promotion.toLowerCase()] ?? 'dama'}`
  return `${text}${suffix}`
}

export function withSan(text, san, showSan) {
  return showSan ? `${text} (${san})` : text
}

export function capitalize(text) {
  if (!text) return ''
  return text.charAt(0).toUpperCase() + text.slice(1)
}
