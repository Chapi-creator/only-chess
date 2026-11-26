import { Chess } from 'chess.js'

const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }

const TIPS = {
  development: {
    author: 'Paul Morphy',
    text: 'Desarrolla cada pieza hacia una casilla útil y hazlo con tempo: cada jugada debe crear una amenaza. Una pieza en su casilla inicial no participa de la partida.',
  },
  center: {
    author: 'Wilhelm Steinitz',
    text: 'Quien domina el centro domina la partida. Ocupa d4/e4 con peones, contrólalas con piezas y ataca por el ala donde tengas ventaja.',
  },
  kingSafety: {
    author: 'Emanuel Lasker',
    text: 'Un rey en el centro es una pieza más que defender. Enroca pronto y no abras líneas cerca de tu rey sin compensación concreta.',
  },
  hanging: {
    author: 'José Raúl Capablanca',
    text: 'Antes de mover, mira qué pieza tuya está atacada y sin defensa suficiente. La mayoría de las partidas se pierden por una pieza que colgaba.',
  },
  defense: {
    author: 'Tigran Petrosian',
    text: 'Cuando estás peor, no busques el golpe: elimina las debilidades, cambia piezas y espera el error. La defensa activa también gana partidas.',
  },
  attackKing: {
    author: 'Mijaíl Tal',
    text: 'Si el rey rival está expuesto, el material importa menos que el tiempo. Abre líneas, suma piezas al ataque y no le des un turno de respiración.',
  },
  initiative: {
    author: 'Garry Kasparov',
    text: 'La iniciativa es una obligación: cada jugada debe preguntar algo al rival. Si él solo responde, tú decides el ritmo de la partida.',
  },
  exchange: {
    author: 'José Raúl Capablanca',
    text: 'Con ventaja material, cambia piezas y simplifica; con desventaja, conserva piezas y complica. El final convierte la ventaja en punto.',
  },
  worstPiece: {
    author: 'Anatoly Karpov',
    text: 'Mejora tu peor pieza antes de atacar. Un caballo en la banda o una torre sin columnas abiertas son problemas que se acumulan.',
  },
  structure: {
    author: 'Aron Nimzowitsch',
    text: 'Los peones son el alma de la posición: marcan dónde atacar y qué piezas valen. Arregla peones doblados o aislados antes de lanzarte al ataque.',
  },
  endgame: {
    author: 'Vasili Smyslov',
    text: 'En el final el rey es una pieza fuerte: actívalo, crea peones pasados y calcula la oposición con precisión. Los finales se ganan con técnica, no con suerte.',
  },
  calculation: {
    author: 'Robert Fischer',
    text: 'En cada posición revisa tres cosas en orden: jaques, capturas y amenazas. Si no encuentras nada, mejora la pieza que menos hace.',
  },
}

export const GM_LESSONS = Object.entries(TIPS).map(([id, tip]) => ({ id, ...tip }))

function kingSquare(chess, color) {
  for (const row of chess.board()) {
    for (const square of row) {
      if (square && square.type === 'k' && square.color === color) return square.square
    }
  }
  return null
}

function material(chess, color) {
  let diff = 0
  for (const row of chess.board()) {
    for (const square of row) {
      if (!square || square.type === 'k') continue
      const value = VALUE[square.type]
      diff += square.color === color ? value : -value
    }
  }
  return diff
}

function hasHangingPiece(chess, color) {
  const enemy = color === 'w' ? 'b' : 'w'
  for (const row of chess.board()) {
    for (const square of row) {
      if (!square || square.color !== color || square.type === 'k') continue
      if (chess.attackers(square.square, enemy).length === 0) continue
      if (chess.attackers(square.square, color).length === 0) return true
    }
  }
  return false
}

/** Devuelve una lección de escuela clásica ajustada a la posición. */
export function gmInsight(fen, color, ply) {
  let chess
  try {
    chess = new Chess(fen)
  } catch {
    return null
  }

  const king = kingSquare(chess, color)
  const homeRank = color === 'w' ? '1' : '8'
  const uncastled = king && king[1] === homeRank && king[0] === 'e'
  const diff = material(chess, color)

  if (hasHangingPiece(chess, color)) return TIPS.hanging
  if (ply < 6) return TIPS.development
  if (ply < 14) return TIPS.center
  if (diff >= 2) return TIPS.exchange
  if (diff <= -2) return TIPS.defense
  if (uncastled) return TIPS.kingSafety
  if (ply >= 40) return TIPS.endgame

  const rotation = [TIPS.worstPiece, TIPS.structure, TIPS.initiative, TIPS.attackKing, TIPS.calculation]
  return rotation[Math.floor(ply / 2) % rotation.length]
}
