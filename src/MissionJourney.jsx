export function MissionJourney({ mission, task, completed, won, toggle, restart, returning, scrollToScene }) {
  const earnedXp = mission.objectives.reduce((sum, objective, index) => completed[index] ? sum + objective.xp : sum, 0)
  const count = mission.objectives.length

  return <>
    <section className="scene" id="mission" data-scene>
      <div className="scene-copy">
        <p className="signal"><span /> Quest received</p>
        <h2>{mission.title}</h2>
        <p>{mission.description}</p>
        <p className="mission-meta">{mission.difficulty} · {mission.duration_minutes} min · {mission.total_xp} XP</p>
        <p className="duration-note">P.S. Time estimates are approximate. Human speed varies. Our alien calculations aren't perfect.</p>
        <p className="original-task">Your transmission · {task}</p>
        <a className="text-link" href="#objective-1" onClick={event => {
          event.preventDefault()
          scrollToScene('objective-1')
        }}>Begin the quest <span aria-hidden="true">↓</span></a>
      </div>
    </section>
    {mission.objectives.map((objective, index) => <section className="scene checkpoint" id={'objective-' + (index + 1)} data-scene key={index}>
      <div className="scene-copy">
        <p className="signal"><span /> Checkpoint {String(index + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}</p>
        <h2>{objective.title}</h2>
        <div className="checkpoint-story">
          <h3>Alien story</h3>
          <p>{objective.description}</p>
        </div>
        <div className="checkpoint-action">
          <h3>Your real-world objective</h3>
          <p>{objective.real_life_action}</p>
        </div>
        <p className="mission-meta">{objective.duration_minutes} min · +{objective.xp} XP</p>
        <label className="objective">
          <input type="checkbox" checked={completed[index]} onChange={() => toggle(index)} />
          {completed[index] ? 'Objective complete' : 'Mark objective complete'}
        </label>
      </div>
    </section>)}
    <section className="scene rewards" id="rewards" data-scene>
      <div className="scene-copy">
        <p className="signal"><span /> {won ? 'Achievement unlocked' : 'Rewards preview'}</p>
        <h2>{won ? 'Quest complete!' : 'Your reward awaits'}</h2>
        <p>{mission.achievement}</p>
        <p className="mission-meta" aria-live="polite">
          {earnedXp} XP earned{!won && ' / ' + mission.total_xp + ' XP available'}
        </p>
        {!won && <p className="mission-meta">{completed.filter(Boolean).length} of {count} objectives complete</p>}
        <button type="button" disabled={returning} onClick={restart}>Start another adventure <span aria-hidden="true">↗</span></button>
      </div>
    </section>
  </>
}
