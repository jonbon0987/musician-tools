import { NOTE_NAMES } from '../audio/notes'
import './Keyboard.css'

const WHITE = [0, 2, 4, 5, 7, 9, 11]
const BLACK = [1, 3, 6, 8, 10] // C#, D#, F#, G#, A#
// x-position (in white-key units) for each black key
const BLACK_POS: Record<number, number> = { 1: 0.7, 3: 1.7, 6: 3.7, 8: 4.7, 10: 5.7 }

interface KeyboardProps {
  /** currently selected pitch class 0..11 */
  value: number
  onChange: (pitchClass: number) => void
  /** optional: pitch class currently sounding, for a live glow */
  active?: number | null
}

export function Keyboard({ value, onChange, active }: KeyboardProps) {
  return (
    <div className="kbd" role="group" aria-label="Choose a note">
      <div className="kbd__whites">
        {WHITE.map((pc) => (
          <button
            key={pc}
            className="kbd__key kbd__key--white"
            aria-pressed={value === pc}
            data-active={active === pc}
            onClick={() => onChange(pc)}
          >
            <span>{NOTE_NAMES[pc]}</span>
          </button>
        ))}
      </div>
      <div className="kbd__blacks">
        {BLACK.map((pc) => (
          <button
            key={pc}
            className="kbd__key kbd__key--black"
            style={{ left: `calc(${BLACK_POS[pc]} * (100% / 7))` }}
            aria-pressed={value === pc}
            data-active={active === pc}
            onClick={() => onChange(pc)}
          >
            <span>{NOTE_NAMES[pc]}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
