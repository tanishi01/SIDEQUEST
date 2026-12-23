import { GENERATION_TIMEOUT, isMission } from './mission'

const SESSION_KEY = 'sidequest.session'
const INTERRUPTED = 'Quest generation was interrupted. Your task is saved. Please retry.'

export function emptySession() {
  return { task: '', quest: null, completed: [], pending: false, error: '' }
}

export function restoreSession() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(SESSION_KEY))
    if (saved && typeof saved.task === 'string') {
      const quest = saved.quest && typeof saved.quest.task === 'string' && isMission(saved.quest.mission)
        ? saved.quest : null
      return {
        task: saved.task,
        quest,
        completed: quest ? quest.mission.objectives.map((_, index) => saved.completed?.[index] === true) : [],
        pending: false,
        error: saved.pending ? INTERRUPTED : typeof saved.error === 'string' ? saved.error : '',
      }
    }
  } catch {
    // Storage can be unavailable or contain old data.
  }
  return emptySession()
}

export function saveSession(session) {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session))
  } catch {
    // The current page remains usable if browser storage is unavailable.
  }
}

export function clearSession() {
  try {
    sessionStorage.removeItem(SESSION_KEY)
  } catch {
    // The state in memory is still cleared.
  }
}

export function startGenerationTimeout(onTimeout) {
  const intervalMs = 1000
  let remaining = GENERATION_TIMEOUT
  let previous = Date.now()
  const timer = setInterval(() => {
    const now = Date.now()
    // Missed ticks while the laptop or browser is suspended must not use up
    // the request's waiting time as soon as the page wakes.
    remaining -= Math.min(intervalMs, Math.max(0, now - previous))
    previous = now
    if (remaining <= 0) {
      clearInterval(timer)
      onTimeout()
    }
  }, intervalMs)
  return () => clearInterval(timer)
}
