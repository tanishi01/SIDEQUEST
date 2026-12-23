const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'
const CHECKPOINT_THEMES = [3, 4, 5]
const BRIEFING = [0, 1, 2]

export const GENERATION_TIMEOUT = 210_000

export const loadingMessages = [
  'Negotiating with the Department of Human Problems…',
  'Making your task unnecessarily dramatic…',
  'Calculating your odds against procrastination…',
  'Bribing the mission generator with imaginary snacks…',
]

export function missionStages(mission) {
  if (!mission) return [0, 1]

  // Vary the starting model without needing visual instructions from the API.
  const offset = [...mission.title].reduce((sum, letter) => sum + letter.codePointAt(0), 0)
  const checkpoints = mission.objectives.map((_, index) =>
    CHECKPOINT_THEMES[(offset + index) % CHECKPOINT_THEMES.length]
  )
  return [...BRIEFING, ...checkpoints, 6]
}

const hasText = value => typeof value === 'string' && value.trim() !== ''
const isPositiveInteger = value => Number.isSafeInteger(value) && value > 0

export function isMission(mission) {
  if (!mission || ![mission.title, mission.description, mission.achievement].every(hasText) ||
      !['Easy', 'Normal', 'Hard'].includes(mission.difficulty)) return false

  const { objectives } = mission
  if (!Array.isArray(objectives) || objectives.length < 1 || objectives.length > 5) return false
  if (!objectives.every(step => step &&
    [step.title, step.description, step.real_life_action].every(hasText) &&
    isPositiveInteger(step.duration_minutes) && isPositiveInteger(step.xp))) return false

  return isPositiveInteger(mission.duration_minutes) && isPositiveInteger(mission.total_xp) &&
    objectives.reduce((sum, step) => sum + step.duration_minutes, 0) === mission.duration_minutes &&
    objectives.reduce((sum, step) => sum + step.xp, 0) === mission.total_xp
}

function failureMessage(status, detail) {
  switch (status) {
    case 429: return 'Alien dispatch is busy. Give it a moment, then retry your quest.'
    case 422: return 'Alien dispatch needs a task between 1 and 400 characters. Edit yours and retry.'
    case 502: return 'The mission generator could not make a valid quest. Retry or rephrase your task.'
    case 503:
      return typeof detail === 'string' && detail.includes('could not find')
        ? 'Ollama could not find the configured model. Check your local model, then retry.'
        : 'Alien dispatch cannot reach Ollama. Check that it is running, then retry.'
    case 504: return 'Ollama took too long to answer. Retry when the local model is ready.'
    default: return 'Alien dispatch hit a problem generating your quest. Please retry.'
  }
}

export async function requestMission(task, signal) {
  let response
  try {
    response = await fetch(API_URL.replace(/\/+$/, '') + '/api/generate-mission', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ task }),
      signal,
    })
  } catch (error) {
    if (signal.aborted) throw error
    throw new Error('Alien dispatch lost contact. Check that the SIDEQUEST backend is running, then retry.')
  }

  const data = await response.json().catch(() => null)
  if (!response.ok) throw new Error(failureMessage(response.status, data?.detail))
  if (!isMission(data)) throw new Error('The mission reply was incomplete. Please retry your transmission.')
  return data
}
