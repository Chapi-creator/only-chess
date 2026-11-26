import { useSyncExternalStore } from 'react'

const KEY = 'onlychess:settings:v1'

function load() {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return { showSan: Boolean(parsed?.showSan) }
  } catch {
    return { showSan: false }
  }
}

let state = load()
const listeners = new Set()

function emit() {
  listeners.forEach((listener) => listener())
}

export function setShowSan(value) {
  state = { ...state, showSan: Boolean(value) }
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    // Sin espacio: el ajuste vale para esta sesión.
  }
  emit()
}

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useShowSan() {
  return useSyncExternalStore(
    subscribe,
    () => state.showSan,
    () => false,
  )
}

export function getShowSan() {
  return state.showSan
}
