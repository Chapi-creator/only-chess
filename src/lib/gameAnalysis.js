import { adviceFor, accuracyFromLosses, classifyLoss } from './coach.js'
import { cpFromInfo, uciToSan } from './stockfish.js'

export function whiteEval(fen, info) {
  const turn = fen.split(' ')[1]
  const cp = cpFromInfo(info)
  return turn === 'w' ? cp : -cp
}

export function lossForMove(evals, index) {
  const before = evals[index]
  const after = evals[index + 1]
  if (before == null || after == null) return 0
  const mover = index % 2 === 0 ? 'w' : 'b'
  const fromMover = mover === 'w' ? before : -before
  const afterMover = mover === 'w' ? after : -after
  return Math.max(0, Math.min(1500, Math.round(fromMover - afterMover)))
}

export function summarize(losses, moves) {
  const labels = losses.map(classifyLoss)
  const blunders = labels.filter((label) => label.key === 'blunder').length
  const mistakes = labels.filter((label) => label.key === 'mistake').length
  const inaccuracies = labels.filter((label) => label.key === 'inaccuracy').length
  const avgLoss = losses.length ? losses.reduce((a, b) => a + b, 0) / losses.length : 0
  const castled = moves.some((san) => san.startsWith('O-O'))
  const queenMoves = moves.filter((san, index) => san.startsWith('Q') && index < 24).length
  return {
    accuracy: accuracyFromLosses(losses),
    blunders,
    mistakes,
    inaccuracies,
    avgLoss: Math.round(avgLoss),
    advice: adviceFor({
      blunders,
      mistakes,
      inaccuracies,
      castled,
      queenMoves,
      avgLoss,
      moveCount: moves.length,
    }),
  }
}

export function buildAnalysis({ fens, moves, results }) {
  const evals = results.map((info, index) => (info ? whiteEval(fens[index], info) : null))
  const best = fens
    .slice(0, -1)
    .map((fen, index) => (results[index] ? uciToSan(fen, results[index].bestMove) : null))
  const losses = moves.map((_, index) => lossForMove(evals, index))
  return { evals, best, losses, summary: summarize(losses, moves) }
}
