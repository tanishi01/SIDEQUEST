import React, { Component, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Terminal } from './Terminal'
import { MissionJourney } from './MissionJourney'
import { World } from './World'
import { useJourney } from './scroll'
import { loadingMessages, missionStages, requestMission } from './mission'
import { clearSession, emptySession, restoreSession, saveSession, startGenerationTimeout } from './session'
import './style.css'

class WorldBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? null : this.props.children }
}

function App() {
  const [session, setSession] = useState(restoreSession)
  const currentSession = useRef(session)
  const { task, pending: loading, completed, error } = session
  const quest = loading ? null : session.quest
  const [message, setMessage] = useState(0)
  const [arriving, setArriving] = useState(false)
  const [returning, setReturning] = useState(false)

  function updateSession(changes) {
    const next = { ...currentSession.current, ...changes }
    currentSession.current = next
    saveSession(next)
    setSession(next)
  }
  const [reducedMotion, setReducedMotion] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const request = useRef(null)
  const mission = quest?.mission
  const stages = useMemo(() => missionStages(mission), [mission])
  const { journey, scrollToScene } = useJourney(stages, reducedMotion)
  const won = Boolean(mission && completed.length === mission.objectives.length && completed.every(Boolean))

  useEffect(() => {
    const query = matchMedia('(prefers-reduced-motion: reduce)')
    const handleChange = event => setReducedMotion(event.matches)
    query.addEventListener('change', handleChange)
    return () => query.removeEventListener('change', handleChange)
  }, [])

  useEffect(() => () => {
    const pending = request.current
    request.current = null
    pending?.abort()
  }, [])

  useEffect(() => {
    if (!loading) return
    const interval = setInterval(() => setMessage(index => (index + 1) % loadingMessages.length), 4200)
    return () => clearInterval(interval)
  }, [loading])

  useEffect(() => {
    if (!quest || error) return
    const frame = requestAnimationFrame(() => scrollToScene('mission'))
    return () => cancelAnimationFrame(frame)
  }, [quest, error, scrollToScene])

  useEffect(() => {
    if (!arriving) return
    const timer = setTimeout(() => setArriving(false), 1400)
    return () => clearTimeout(timer)
  }, [arriving])

  async function submit(event) {
    event.preventDefault()
    const submittedTask = currentSession.current.task.trim()
    if (!submittedTask || request.current || returning) return

    const controller = new AbortController()
    request.current = controller
    updateSession({ pending: true, error: '' })
    setMessage(0)
    setArriving(false)

    let timedOut = false
    const stopTimeout = startGenerationTimeout(() => {
      timedOut = true
      controller.abort()
    })

    try {
      const generated = await requestMission(submittedTask, controller.signal)
      if (request.current !== controller) return
      updateSession({
        quest: { mission: generated, task: submittedTask },
        completed: generated.objectives.map(() => false),
        pending: false,
        error: '',
      })
      setArriving(true)
    } catch (failure) {
      if (request.current !== controller) return
      updateSession({
        pending: false,
        error: timedOut ? 'The quest is taking too long. Retry when the local model is ready.' : failure.message,
      })
    } finally {
      stopTimeout()
      if (request.current === controller) request.current = null
    }
  }

  function cancel() {
    const pending = request.current
    if (!pending) return

    request.current = null
    pending.abort()
    updateSession({ pending: false })
    requestAnimationFrame(() => document.getElementById('task').focus({ preventScroll: true }))
  }

  function restart() {
    if (returning) return
    setReturning(true)
    clearSession()
    scrollToScene('terminal', () => {
      const cleared = emptySession()
      currentSession.current = cleared
      setSession(cleared)
      clearSession()
      setArriving(false)
      setReturning(false)
      requestAnimationFrame(() => document.getElementById('task').focus({ preventScroll: true }))
    })
  }

  return <>
    <WorldBoundary>
      <World journey={journey} stages={stages} loading={loading} arriving={arriving} won={won} reducedMotion={reducedMotion} />
    </WorldBoundary>
    <main>
      <section className="scene hero" data-scene>
        <div className="hero-copy" data-enter>
          <h1>Sidequest</h1>
          <p>Your ordinary life. An extraordinary adventure.</p>
        </div>
        <a className="scroll-link" href="#terminal" onClick={event => {
          event.preventDefault()
          scrollToScene('terminal')
        }}><span aria-hidden="true">↓</span> Scroll to enter the universe</a>
      </section>
      <Terminal task={task} setTask={task => updateSession({ task })} loading={loading} message={loadingMessages[message]}
        error={error} onSubmit={submit} onCancel={cancel} returning={returning} />
      {quest && <MissionJourney mission={mission} task={quest.task} completed={completed} won={won} returning={returning}
        toggle={index => {
          if (returning) return
          updateSession({ completed: currentSession.current.completed.map((value, i) => i === index ? !value : value) })
        }}
        restart={restart} scrollToScene={scrollToScene} />}
    </main>
  </>
}

const root = createRoot(document.getElementById('root'))
root.render(<App />)

if (import.meta.hot) {
  import.meta.hot.dispose(() => root.unmount())
}
