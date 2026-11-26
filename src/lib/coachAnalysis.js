import { Chess } from 'chess.js'
import { gmInsight } from '../data/gmPrinciples.js'
import { cpFromInfo, uciToSan } from './stockfish.js'
import { moveWords, sanWords } from './moveText.js'

const PIECE = { p: 'peón', n: 'caballo', b: 'alfil', r: 'torre', q: 'dama', k: 'rey' }
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }
const ARTICLE = { p: 'el', n: 'el', b: 'el', r: 'la', q: 'la', k: 'el' }
const FEMININE = new Set(['r', 'q'])
const CENTER = ['d4', 'e4', 'd5', 'e5']

const pieceName = (type) => `${ARTICLE[type]} ${PIECE[type]}`
const agree = (type, feminine, masculine) => (FEMININE.has(type) ? feminine : masculine)
const capitalize = (text) => (text ? text[0].toUpperCase() + text.slice(1) : text)

function attackersOf(chess, square, color) {
  try {
    return chess.attackers(square, color)
  } catch {
    return []
  }
}

function attackedPieces(chess, from, byColor) {
  const list = []
  for (const row of chess.board()) {
    for (const square of row) {
      if (!square || square.color === byColor) continue
      if (attackersOf(chess, square.square, byColor).includes(from)) list.push(square)
    }
  }
  return list
}

function sortByValue(list) {
  return list.sort((a, b) => VALUE[b.type] - VALUE[a.type])
}

/** Piezas propias atacadas sin defensa suficiente. */
export function hangingPieces(chess, color) {
  const enemy = color === 'w' ? 'b' : 'w'
  const list = []
  for (const row of chess.board()) {
    for (const square of row) {
      if (!square || square.color !== color || square.type === 'k') continue
      const attackers = attackersOf(chess, square.square, enemy)
      if (attackers.length === 0) continue
      const defenders = attackersOf(chess, square.square, color)
      const cheapest = Math.min(
        ...attackers.map((from) => VALUE[chess.get(from)?.type] ?? 9),
      )
      const value = VALUE[square.type]
      if (defenders.length > 0 && cheapest >= value) continue
      list.push({
        square: square.square,
        type: square.type,
        attackers: attackers.length,
        defenders: defenders.length,
      })
    }
  }
  return sortByValue(list)
}

export function dangerText(piece) {
  const label = `${pieceName(piece.type)} en ${piece.square}`
  const verb = agree(piece.type, 'atacada', 'atacado')
  if (piece.defenders === 0) {
    return `${capitalize(label)} está ${verb} y no tiene defensa: si el rival la captura, gana material.`
  }
  const by = piece.attackers > 1 ? 'varias piezas' : 'una pieza de menor valor'
  return `${capitalize(label)} está ${verb} por ${by}: vale más de lo que la defiende.`
}

/** Explica en una frase qué hace una jugada concreta. */
export function describeMove(chessAfter, move) {
  if (!move) return ''
  const parts = []
  if (move.isKingsideCastle?.() || move.flags?.includes('k')) {
    parts.push('enrocó corto para poner el rey a salvo')
  } else if (move.isQueensideCastle?.() || move.flags?.includes('q')) {
    parts.push('enrocó largo y activó la torre')
  } else if (move.captured) {
    parts.push(`capturó ${pieceName(move.captured)} en ${move.to}`)
  } else {
    parts.push(`movió ${pieceName(move.piece)} a ${move.to}`)
  }
  if (move.promotion) parts.push(`y coronó ${PIECE[move.promotion]}`)
  if (chessAfter?.isCheckmate?.()) parts.push('y dio mate')
  else if (chessAfter?.isCheck?.()) parts.push('y dio jaque')
  return capitalize(parts.join(' '))
}

/** Motivo estratégico de una jugada, en imperativo. */
export function moveIdea(chessAfter, move) {
  if (!move) return ''
  const facts = []
  if (move.isKingsideCastle?.() || move.isQueensideCastle?.() || move.isCastle?.()) {
    facts.push('pone el rey a salvo y conecta las torres')
  } else if (move.captured) {
    facts.push(`gana ${pieceName(move.captured)}`)
  }
  if (CENTER.includes(move.to)) facts.push('ocupa una casilla central')
  const homeRank = move.color === 'w' ? '1' : '8'
  if (['n', 'b', 'r'].includes(move.piece) && move.from[1] === homeRank) {
    facts.push(`desarrolla ${pieceName(move.piece)}`)
  }
  const targets = sortByValue(attackedPieces(chessAfter, move.to, move.color))
  const valuable = targets.find((target) => VALUE[target.type] >= 3)
  if (valuable) facts.push(`ataca ${pieceName(valuable.type)} de ${valuable.square}`)
  else if (targets.length) facts.push(`presiona ${targets[0].square}`)
  const controls = CENTER.filter(
    (square) => square !== move.to && attackersOf(chessAfter, square, move.color).includes(move.to),
  )
  if (controls.length) facts.push(`controla ${controls.slice(0, 2).join(' y ')}`)
  if (move.san.includes('+') && !chessAfter?.isCheckmate?.()) facts.push('obliga a responder al jaque')
  if (move.promotion) facts.push('corona un peón')

  const unique = [...new Set(facts)].slice(0, 3)
  if (unique.length === 0) return 'mejora la coordinación de tus piezas'
  return capitalize(unique.join(', '))
}

export function formatEval(info, turn, color) {
  if (!info?.score) return { text: 'Sin datos', tone: 'muted' }
  if (info.score.type === 'mate') {
    const moves = Math.abs(info.score.value)
    const forUser = (info.score.value > 0) === (turn === color)
    return forUser
      ? { text: `Mate en ${moves} a tu favor`, tone: 'good' }
      : { text: `Mate en ${moves} para el rival`, tone: 'bad' }
  }
  const userCp = turn === color ? info.score.value : -info.score.value
  const pawns = userCp / 100
  const value = `${pawns > 0 ? '+' : ''}${pawns.toFixed(1)}`
  if (Math.abs(userCp) <= 60) return { text: `${value} · igualdad`, tone: 'muted' }
  return {
    text: `${value} · ${userCp > 0 ? 'a tu favor' : 'para el rival'}`,
    tone: userCp > 0 ? 'good' : 'bad',
  }
}

export function pawnStructure(chess, color) {
  const files = 'abcdefgh'
  const pawns = { w: [], b: [] }
  for (const row of chess.board()) {
    for (const square of row) {
      if (square?.type === 'p') pawns[square.color].push(square.square)
    }
  }
  const mine = pawns[color]
  const theirs = pawns[color === 'w' ? 'b' : 'w']
  const byFile = {}
  for (const square of mine) {
    const file = square[0]
    byFile[file] = (byFile[file] ?? 0) + 1
  }
  const notes = []

  const doubled = Object.entries(byFile).find(([, count]) => count > 1)
  if (doubled) notes.push(`Tienes peones doblados en la columna ${doubled[0]}: mueven menos y no se defienden entre sí.`)

  const isolated = mine.find((square) => {
    const index = files.indexOf(square[0])
    return [files[index - 1], files[index + 1]].every(
      (file) => !file || !mine.some((other) => other[0] === file),
    )
  })
  if (isolated) notes.push(`El peón de ${isolated} está aislado: es una debilidad que el rival puede atacar.`)

  const open = files.split('').find(
    (file) => !mine.some((s) => s[0] === file) && !theirs.some((s) => s[0] === file),
  )
  if (open) notes.push(`La columna ${open} está abierta: tus torres pertenecen ahí.`)

  if (notes.length === 0) notes.push('Tu estructura de peones está sana: sin peones doblados ni aislados.')
  return notes.slice(0, 2)
}

function phaseAdvice(ply) {
  if (ply < 12) return 'Apertura: desarrolla caballos y alfiles, pelea el centro y enroca antes de atacar.'
  if (ply < 40) return 'Medio juego: mejora tu peor pieza y crea una amenaza concreta antes de cambiar.'
  return 'Final: activa el rey, busca peones pasados y cambia piezas cuando estés arriba.'
}

/** Informe completo para el turno del jugador. */
export function buildBriefing({ fen, info, color, ply }) {
  const chess = new Chess(fen)
  const turn = chess.turn()
  const lines = info?.lines ?? []
  const first = lines[0]
  const bestSan = first?.san?.[0] ?? (info ? uciToSan(fen, info.bestMove) : null)

  const ideaFor = (san) => {
    if (!san) return ''
    const copy = new Chess(fen)
    try {
      const move = copy.move(san)
      return moveIdea(copy, move)
    } catch {
      return ''
    }
  }

  const options = lines
    .slice(1, 3)
    .map((line) => line.san?.[0])
    .filter(Boolean)
    .map((san) => ({ san, idea: ideaFor(san) }))

  const continuation = first?.san ?? []
  const continuationText = []
  const simulation = new Chess(fen)
  for (const san of continuation.slice(0, 4)) {
    continuationText.push(moveWords(simulation.fen(), san))
    try {
      simulation.move(san)
    } catch {
      break
    }
  }
  const prediction =
    continuation.length >= 2
      ? `Si juegas ${moveWords(fen, continuation[0])} (${continuation[0]}), la respuesta más probable del rival es ${sanWords(continuation[1])}.`
      : ''

  const dangers = hangingPieces(chess, color).slice(0, 2).map(dangerText)
  if (chess.isCheck()) dangers.unshift('Estás en jaque: primero resuelve la amenaza al rey.')

  return {
    eval: formatEval(info ? { score: first?.score ?? info.score } : null, turn, color),
    best: bestSan ? { san: bestSan, idea: ideaFor(bestSan) } : null,
    options,
    prediction,
    dangers,
    structure: pawnStructure(chess, color),
    plan: phaseAdvice(ply),
    gm: gmInsight(fen, color, ply),
    continuation: continuation.slice(0, 4),
    continuationText,
  }
}

/** Explica la jugada que acaba de hacer el bot y las amenazas que deja. */
export function botExplanation({ fenBefore, fenAfter, move, color, userColor }) {
  if (!move) return null
  const chess = new Chess(fenAfter)
  const plain = fenBefore ? moveWords(fenBefore, move.san) : sanWords(move.san)
  const idea = moveIdea(chess, move)
  const threats = hangingPieces(chess, userColor).slice(0, 2)
  const parts = [`${plain.charAt(0).toUpperCase()}${plain.slice(1)}.`]
  if (idea) parts.push(`${idea}.`)
  for (const threat of threats) parts.push(dangerText(threat))
  if (chess.isCheckmate()) parts.push('Es mate: la partida terminó.')
  return {
    san: move.san,
    plain,
    text: parts.join(' '),
    threats: threats.length,
  }
}
