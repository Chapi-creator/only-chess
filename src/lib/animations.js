import { useCallback, useEffect, useRef, useState } from 'react'

export function animationsForMove(move) {
  if (!move) return []
  const list = [
    { from: move.from, to: move.to, piece: move.piece, color: move.color },
  ]
  const homeRank = move.color === 'w' ? '1' : '8'
  if (move.flags?.includes('k')) {
    list.push({ from: `h${homeRank}`, to: `f${homeRank}`, piece: 'r', color: move.color })
  }
  if (move.flags?.includes('q')) {
    list.push({ from: `a${homeRank}`, to: `d${homeRank}`, piece: 'r', color: move.color })
  }
  return list
}

export function useMoveAnimation() {
  const [animations, setAnimations] = useState([])
  const timer = useRef(null)

  const clear = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    setAnimations([])
  }, [])

  const animate = useCallback((move) => {
    const list = animationsForMove(move)
    if (list.length === 0) return
    const base = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    setAnimations(list.map((item, index) => ({ ...item, id: `${base}-${index}` })))
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setAnimations([]), 650)
  }, [])

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
  }, [])

  return { animations, animate, clear }
}
