import { useEffect, useState } from 'react'
import { Drone } from './components/Drone'
import { Metronome } from './components/Metronome'
import { PitchPipe } from './components/PitchPipe'
import { Tuner } from './components/Tuner'
import { DroneIcon, MetronomeIcon, PipeIcon, TunerIcon } from './components/icons'
import { ActivityProvider, useActivity, type ToolId } from './activity'
import './App.css'

const TABS: { id: ToolId; label: string; Icon: (p: { className?: string }) => JSX.Element }[] = [
  { id: 'drone', label: 'Drone', Icon: DroneIcon },
  { id: 'metronome', label: 'Metro', Icon: MetronomeIcon },
  { id: 'pipe', label: 'Pipe', Icon: PipeIcon },
  { id: 'tuner', label: 'Tuner', Icon: TunerIcon },
]

export default function App() {
  return (
    <ActivityProvider>
      <Shell />
    </ActivityProvider>
  )
}

function Shell() {
  const [tab, setTab] = useState<ToolId>('drone')
  const [a4, setA4] = useState(440)
  const { activities, stopAll } = useActivity()

  const sounding = TABS.filter((t) => activities[t.id])
  const anyActive = sounding.length > 0

  // Press Escape to stop everything at once, from anywhere.
  useEffect(() => {
    if (!anyActive) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') stopAll()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [anyActive, stopAll])

  return (
    <div className="app">
      <header className="masthead">
        <div>
          <h1 className="masthead__title">
            Re<em>hearsal</em>
          </h1>
          <div className="masthead__sub">Practice Kit</div>
        </div>
        <label className="concert" title="Concert pitch — the reference frequency for A4">
          <span className="concert__label">A4</span>
          <input
            className="concert__input readout"
            type="number"
            min={415}
            max={466}
            step={1}
            value={a4}
            onChange={(e) => {
              const v = Number(e.target.value)
              if (!Number.isNaN(v)) setA4(Math.max(415, Math.min(466, v)))
            }}
          />
          <span className="concert__unit">Hz</span>
        </label>
      </header>

      {/*
        Every tool stays mounted so its audio keeps running when you switch
        tabs — that's what lets the drone, metronome, and the rest sound at the
        same time. Only the active tool is shown.
      */}
      <main className="app__main">
        <div role="tabpanel" hidden={tab !== 'drone'}>
          <Drone a4={a4} />
        </div>
        <div role="tabpanel" hidden={tab !== 'metronome'}>
          <Metronome />
        </div>
        <div role="tabpanel" hidden={tab !== 'pipe'}>
          <PitchPipe a4={a4} />
        </div>
        <div role="tabpanel" hidden={tab !== 'tuner'}>
          <Tuner a4={a4} />
        </div>
      </main>

      {sounding.length > 0 && (
        <div className="sounding" role="status" aria-label="Currently running tools">
          <div className="sounding__inner">
            {sounding.map((t) => (
              <div key={t.id} className="sounding__chip">
                <span className="sounding__pulse" />
                <button
                  className="sounding__label"
                  onClick={() => setTab(t.id)}
                  title="Go to this tool"
                >
                  {activities[t.id]!.label}
                </button>
                <button
                  className="sounding__stop"
                  onClick={() => activities[t.id]!.stop()}
                  aria-label={`Stop ${t.label}`}
                >
                  ✕
                </button>
              </div>
            ))}
            <button className="sounding__all" onClick={stopAll} title="Stop everything (Esc)">
              Stop all
            </button>
          </div>
        </div>
      )}

      <nav className="tabs" aria-label="Tools">
        <div className="tabs__inner" role="tablist">
          {TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              className="tab"
              onClick={() => setTab(id)}
            >
              <span className="tab__icon">
                <Icon />
                {activities[id] && <span className="tab__dot" aria-hidden="true" />}
              </span>
              <span>{label}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  )
}
