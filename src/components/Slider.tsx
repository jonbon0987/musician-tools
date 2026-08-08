interface SliderProps {
  min: number
  max: number
  step?: number
  value: number
  onChange: (v: number) => void
  'aria-label': string
}

/** Range input that fills the track up to the current value. */
export function Slider({ min, max, step = 1, value, onChange, ...rest }: SliderProps) {
  const fill = ((value - min) / (max - min)) * 100
  return (
    <input
      type="range"
      className="slider"
      min={min}
      max={max}
      step={step}
      value={value}
      style={{ ['--fill' as string]: `${fill}%` }}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      {...rest}
    />
  )
}
