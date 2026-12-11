import React, { Component, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Terminal } from './Terminal'
import { MissionJourney } from './MissionJourney'
import { World } from './World'
import { useJourney } from './scroll'
import { GENERATION_TIMEOUT, loadingMessages, missionStages, requestMission } from './mission'
import './style.css'

class WorldBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? null : this.props.children }
}

function App() {
  const [task, setTask] = useState('')
  const [quest, setQuest] = useState(null)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState(0)
  const [error, setError] = useState('')
  const [arriving, setArriving] = useState(false)
  const [returning, setReturning] = useState(false)
  const [completed, setCompleted] = useState([])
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
    if (!quest) return
    const frame = requestAnimationFrame(() => scrollToScene('mission'))
    return () => cancelAnimationFrame(frame)
  }, [quest, scrollToScene])

  useEffect(() => {
    if (!arriving) return
    const timer = setTimeout(() => setArriving(false), 1400)
    return () => clearTimeout(timer)
  }, [arriving])

  async function submit(event) {
    event.preventDefault()
    const submittedTask = task.trim()
    if (!submittedTask || request.current || returning) return

    const controller = new AbortController()
    request.current = controller
    setLoading(true)
    setMessage(0)
    setError('')
    setQuest(null)
    setCompleted([])
    setArriving(false)

    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      controller.abort()
    }, GENERATION_TIMEOUT)

    try {
      const generated = await requestMission(submittedTask, controller.signal)
      if (request.current !== controller) return
      setQuest({ mission: generated, task: submittedTask })
      setCompleted(generated.objectives.map(() => false))
      setArriving(true)
    } catch (failure) {
      if (request.current !== controller) return
      setError(timedOut ? 'The quest is taking too long. Retry when the local model is ready.' : failure.message)
    } finally {
      clearTimeout(timer)
      if (request.current === controller) {
        request.current = null
        setLoading(false)
      }
    }
  }

  function cancel() {
    const pending = request.current
    if (!pending) return

    request.current = null
    pending.abort()
    setLoading(false)
    requestAnimationFrame(() => document.getElementById('task').focus({ preventScroll: true }))
  }

  function restart() {
    if (returning) return
    setReturning(true)
    scrollToScene('terminal', () => {
      setQuest(null)
      setCompleted([])
      setArriving(false)
      setTask('')
      setError('')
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
      <Terminal task={task} setTask={setTask} loading={loading} message={loadingMessages[message]}
        error={error} onSubmit={submit} onCancel={cancel} returning={returning} />
      {quest && <MissionJourney mission={mission} task={quest.task} completed={completed} won={won} returning={returning}
        toggle={index => setCompleted(previous => previous.map((value, i) => i === index ? !value : value))}
        restart={restart} scrollToScene={scrollToScene} />}
    </main>
  </>
}

const root = createRoot(document.getElementById('root'))
root.render(<App />)

if (import.meta.hot) {
  import.meta.hot.dispose(() => root.unmount())
}
