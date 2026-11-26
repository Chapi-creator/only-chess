export const MATE_SCORE = 100000

export function pawns(cp) {
  return (cp / 100).toFixed(1)
}

export function classifyLoss(loss) {
  if (loss <= 12) return { key: 'best', label: 'Mejor jugada', tone: 'good' }
  if (loss <= 45) return { key: 'good', label: 'Buena', tone: 'good' }
  if (loss <= 110) return { key: 'inaccuracy', label: 'Imprecisión', tone: 'warn' }
  if (loss <= 260) return { key: 'mistake', label: 'Error', tone: 'bad' }
  return { key: 'blunder', label: 'Error grave', tone: 'bad' }
}

export function reasonFor(bestSan, ply) {
  if (!bestSan) return ''
  if (bestSan.includes('#')) return 'Había mate directo en el tablero.'
  if (bestSan.includes('+')) return 'Había un jaque que ganaba tiempo.'
  if (bestSan.startsWith('O-O')) return 'Era el momento de poner el rey a salvo.'
  if (bestSan.includes('x')) return 'Había una captura mejor disponible.'
  if (ply < 20) return 'Desarrollar una pieza valía más que esa jugada.'
  return 'La pieza habría quedado mucho más activa.'
}

export function feedbackFor({ loss, bestSan, userSan, ply, isBest, userText = '', bestText = '' }) {
  if (!bestSan) return null
  const played = userSan ? `Jugaste ${userText || userSan}${userText ? ` (${userSan})` : ''}. ` : ''
  const best = bestText ? `${bestText} (${bestSan})` : bestSan
  if (isBest || loss <= 12) {
    return {
      tone: 'good',
      title: 'Mejor jugada',
      text: `${played}Es exactamente lo que jugaría un maestro aquí.`,
    }
  }
  if (loss <= 45) {
    return {
      tone: 'good',
      title: 'Buena jugada',
      text: `${played}Mantienes la posición. ${best} era un poco más preciso: ${reasonFor(bestSan, ply).toLowerCase()}`,
    }
  }
  if (loss <= 110) {
    return {
      tone: 'warn',
      title: 'Imprecisión',
      text: `${played}Dejaste escapar ~${pawns(loss)} peones de evaluación. La mejor era ${best}. ${reasonFor(bestSan, ply)}`,
    }
  }
  if (loss <= 260) {
    return {
      tone: 'bad',
      title: 'Error',
      text: `${played}Costó ~${pawns(loss)} peones. Debías jugar ${best}. ${reasonFor(bestSan, ply)}`,
    }
  }
  return {
    tone: 'bad',
    title: 'Error grave',
    text: `${played}Perdiste ~${pawns(loss)} peones de evaluación. ${best} era la jugada. ${reasonFor(bestSan, ply)}`,
  }
}

export function accuracyFromLosses(losses) {
  if (losses.length === 0) return 0
  const average = losses.reduce((a, b) => a + b, 0) / losses.length
  return Math.max(0, Math.min(100, Math.round(100 - average / 9)))
}

export function adviceFor({ blunders, mistakes, inaccuracies, castled, queenMoves, avgLoss, moveCount = 1 }) {
  if (moveCount === 0) {
    return ['No hay jugadas tuyas que analizar todavía. Juega algunos movimientos y vuelve a pedir el informe.']
  }
  const advice = []
  if (blunders >= 2) {
    advice.push('Antes de cada jugada revisa las tres preguntas: ¿jaques?, ¿capturas?, ¿amenazas?')
  }
  if (mistakes + blunders >= 3) {
    advice.push('Juega partidas más lentas y analiza cada una: el error se corrige con revisión, no con más partidas.')
  }
  if (queenMoves >= 3) {
    advice.push('No muevas la dama antes de desarrollar caballos y alfiles: se convierte en un objetivo.')
  }
  if (!castled && moveCount >= 8) {
    advice.push('Enroca antes de la jugada 12: un rey en el centro pierde partidas.')
  }
  if (inaccuracies >= 4 && blunders === 0) {
    advice.push('Tu nivel táctico ya aguanta: ahora pule la precisión buscando siempre la jugada más sólida, no la más rápida.')
  }
  if (avgLoss < 40 && moveCount >= 8) {
    advice.push('Precisión alta: sube un nivel al bot y añade una táctica nueva al día.')
  }
  if (moveCount < 8) {
    advice.push('Partida muy corta: juega al menos 15 jugadas para que el informe tenga patrones suficientes.')
  }
  if (advice.length === 0) {
    advice.push('Sigue así y revisa cada partida: la mejora viene de detectar un patrón de error a la vez.')
  }
  return advice
}
