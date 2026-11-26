import { useMemo } from 'react'
import { Chess } from 'chess.js'

const GLYPH = { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚' }
const NAMES = { p: 'peón', n: 'caballo', b: 'alfil', r: 'torre', q: 'dama', k: 'rey' }

function squareToPercent(square, orientation) {
  const file = square.charCodeAt(0) - 97
  const rank = Number(square[1]) - 1
  const column = orientation === 'b' ? 7 - file : file
  const row = orientation === 'b' ? rank : 7 - rank
  return { x: column * 12.5, y: row * 12.5 }
}

export default function Board({
  fen,
  orientation = 'w',
  selected = null,
  targets = [],
  highlights = [],
  lastMove = null,
  animations = [],
  onSquare,
  interactive = true,
  label = 'Tablero de ajedrez',
}) {
  const { pieces, checkSquare } = useMemo(() => {
    const map = {}
    let check = null
    try {
      const chess = new Chess(fen)
      chess.board().forEach((row) =>
        row.forEach((sq) => {
          if (sq) map[sq.square] = sq
        }),
      )
      if (chess.isCheck()) {
        const turn = chess.turn()
        for (const row of chess.board()) {
          for (const sq of row) {
            if (sq && sq.type === 'k' && sq.color === turn) check = sq.square
          }
        }
      }
    } catch {
      /* posición inválida: tablero vacío */
    }
    return { pieces: map, checkSquare: check }
  }, [fen])

  const squares = useMemo(() => {
    const files = 'abcdefgh'.split('')
    const ranks = '87654321'.split('')
    const list = []
    ranks.forEach((rank) => files.forEach((file) => list.push(file + rank)))
    return orientation === 'b' ? list.reverse() : list
  }, [orientation])

  const arriving = useMemo(
    () => new Set((animations ?? []).map((animation) => animation.to)),
    [animations],
  )

  return (
    <div className={`board ${interactive ? '' : 'board-locked'}`} role="grid" aria-label={label}>
      {squares.map((square) => {
        const fileIndex = square.charCodeAt(0) - 97
        const rank = Number(square[1])
        const column = orientation === 'b' ? 7 - fileIndex : fileIndex
        const row = orientation === 'b' ? rank - 1 : 8 - rank
        const light = (fileIndex + rank) % 2 === 0
        const piece = pieces[square]
        const isTarget = targets.includes(square)
        const isLast = lastMove && (lastMove.from === square || lastMove.to === square)
        const isSelected = selected === square
        const isCheck = checkSquare === square
        const isHighlighted = highlights.includes(square)
        return (
          <button
            type="button"
            key={square}
            onClick={() => onSquare?.(square)}
            className={`sq ${light ? 'light' : 'dark'} ${isSelected ? 'selected' : ''} ${isCheck ? 'in-check' : ''}`}
            aria-label={`${square}${piece ? `, ${NAMES[piece.type]} ${piece.color === 'w' ? 'blanca' : 'negra'}` : ''}`}
            role="gridcell"
          >
            {isLast && <i className="lastmove" />}
            {isSelected && <i className="selected-glow" />}
            {isCheck && <i className="check-glow" />}
            {isHighlighted && <i className="hint" />}
            {piece && !arriving.has(square) && (
              <span className={`piece piece-${piece.color}`}>{GLYPH[piece.type]}</span>
            )}
            {isTarget &&
              (piece ? <i className="ring" /> : <i className="dot" />)}
            {row === 7 && <span className="coord file">{square[0]}</span>}
            {column === 0 && <span className="coord rank">{square[1]}</span>}
          </button>
        )
      })}

      {(animations ?? []).map((animation) => {
        const from = squareToPercent(animation.from, orientation)
        const to = squareToPercent(animation.to, orientation)
        return (
          <span
            key={animation.id}
            className={`anim-piece piece-${animation.color}`}
            style={{
              left: `${from.x}%`,
              top: `${from.y}%`,
              '--dx': `${(to.x - from.x) * 8}%`,
              '--dy': `${(to.y - from.y) * 8}%`,
            }}
            aria-hidden="true"
          >
            {GLYPH[animation.piece]}
          </span>
        )
      })}
    </div>
  )
}
