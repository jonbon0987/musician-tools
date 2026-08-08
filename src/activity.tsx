// Shared "what's currently running" state.
//
// Because every tool stays mounted (so its audio keeps going while you're on
// another tab), we need one place that knows which tools are active. Each tool
// reports itself here when it starts and clears itself when it stops; the shell
// renders a persistent status bar and active-tab dots from this.

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'

export type ToolId = 'drone' | 'metronome' | 'pipe' | 'tuner'

export interface Activity {
  /** Short label for the status bar, e.g. "Drone · A4". */
  label: string
  /** Stop this tool from anywhere. */
  stop: () => void
}

interface ActivityContextValue {
  activities: Partial<Record<ToolId, Activity>>
  setActivity: (id: ToolId, activity: Activity | null) => void
  stopAll: () => void
}

const ActivityContext = createContext<ActivityContextValue | null>(null)

export function ActivityProvider({ children }: { children: ReactNode }) {
  const [activities, setActivities] = useState<Partial<Record<ToolId, Activity>>>({})

  // Mirror of the latest activities so stopAll can read them without being a
  // render-phase state update (each stop() itself calls setActivity).
  const activitiesRef = useRef(activities)
  activitiesRef.current = activities

  const setActivity = useCallback((id: ToolId, activity: Activity | null) => {
    setActivities((prev) => {
      if (activity === null) {
        if (!(id in prev)) return prev
        const next = { ...prev }
        delete next[id]
        return next
      }
      return { ...prev, [id]: activity }
    })
  }, [])

  const stopAll = useCallback(() => {
    // Called from event handlers (button / Esc); each stop() clears its own
    // entry via setActivity.
    Object.values(activitiesRef.current).forEach((a) => a?.stop())
  }, [])

  const value = useMemo(
    () => ({ activities, setActivity, stopAll }),
    [activities, setActivity, stopAll],
  )

  return <ActivityContext.Provider value={value}>{children}</ActivityContext.Provider>
}

export function useActivity() {
  const ctx = useContext(ActivityContext)
  if (!ctx) throw new Error('useActivity must be used within an ActivityProvider')
  return ctx
}
