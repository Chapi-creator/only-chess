const KEY = 'onlychess:onboarding:v1'

export function hasSeenOnboarding() {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return true
  }
}

export function completeOnboarding() {
  try {
    localStorage.setItem(KEY, '1')
  } catch {
    // Si no se puede guardar, el tutorial volverá a mostrarse.
  }
}

export function resetOnboarding() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Nada que borrar.
  }
}
