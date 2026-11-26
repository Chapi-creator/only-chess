const KEY = 'onlychess:sound:muted'

let context = null
let muted = false

try {
  muted = localStorage.getItem(KEY) === '1'
} catch {
  muted = false
}

export function isMuted() {
  return muted
}

export function setMuted(value) {
  muted = Boolean(value)
  try {
    localStorage.setItem(KEY, muted ? '1' : '0')
  } catch {
    /* sin almacenamiento */
  }
}

function audio() {
  if (typeof window === 'undefined') return null
  const Ctor = window.AudioContext || window.webkitAudioContext
  if (!Ctor) return null
  if (!context) context = new Ctor()
  if (context.state === 'suspended') context.resume().catch(() => {})
  return context
}

function blip({ freq, endFreq, duration, type = 'sine', gain = 0.08, delay = 0 }) {
  const ctx = audio()
  if (!ctx) return
  const start = ctx.currentTime + delay
  const osc = ctx.createOscillator()
  const amp = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, start)
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), start + duration)
  amp.gain.setValueAtTime(0.0001, start)
  amp.gain.exponentialRampToValueAtTime(gain, start + 0.008)
  amp.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  osc.connect(amp)
  amp.connect(ctx.destination)
  osc.start(start)
  osc.stop(start + duration + 0.02)
}

export function playSound(kind) {
  if (muted) return
  try {
    if (kind === 'move') {
      blip({ freq: 340, endFreq: 220, duration: 0.07, type: 'triangle', gain: 0.12 })
    } else if (kind === 'capture') {
      blip({ freq: 190, endFreq: 90, duration: 0.14, type: 'triangle', gain: 0.14 })
      blip({ freq: 560, endFreq: 300, duration: 0.05, type: 'square', gain: 0.04 })
    } else if (kind === 'check') {
      blip({ freq: 760, endFreq: 1040, duration: 0.09, type: 'sine', gain: 0.09 })
      blip({ freq: 1180, duration: 0.12, type: 'sine', gain: 0.06, delay: 0.08 })
    } else if (kind === 'end') {
      blip({ freq: 700, endFreq: 480, duration: 0.14, type: 'sine', gain: 0.1 })
      blip({ freq: 520, endFreq: 340, duration: 0.16, type: 'sine', gain: 0.09, delay: 0.14 })
      blip({ freq: 330, endFreq: 200, duration: 0.24, type: 'triangle', gain: 0.1, delay: 0.29 })
    } else if (kind === 'error') {
      blip({ freq: 190, endFreq: 120, duration: 0.16, type: 'sawtooth', gain: 0.05 })
    }
  } catch {
    /* audio no disponible */
  }
}

export function playMoveSound(chess, move) {
  if (chess.isCheckmate()) playSound('end')
  else if (chess.isCheck()) playSound('check')
  else if (move?.captured) playSound('capture')
  else playSound('move')
}
