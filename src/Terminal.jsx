export function Terminal({ loading, message, error, onSubmit, onCancel, task, setTask, returning }) {
  return <section className="scene" id="terminal" data-scene>
    <div className="scene-copy terminal">
      <p className="signal"><span /> Mission terminal</p>
      <h2>What’s your mission today, human?</h2>
      <form onSubmit={onSubmit} aria-busy={loading}>
        <label className="sr-only" htmlFor="task">Your everyday task</label>
        <textarea id="task" value={task} onChange={event => setTask(event.target.value)}
          required maxLength={400} disabled={loading || returning} aria-describedby={error ? 'terminal-error' : undefined}
          placeholder="Study for an exam, clean my room, finish an assignment…" />
        <div className="terminal-controls">
          <button disabled={loading || returning || !task.trim()}>
            {loading ? 'Generating quest…' : error ? 'Retry quest' : 'Generate my quest'} <span aria-hidden="true">↗</span>
          </button>
          {loading && <button className="secondary-button" type="button" onClick={onCancel}>Cancel request</button>}
        </div>
      </form>
      <p className="terminal-note" role="status">{loading ? message : ''}</p>
      {error && <p className="terminal-note terminal-error" id="terminal-error" role="alert">{error}</p>}
    </div>
  </section>
}
