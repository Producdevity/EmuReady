import { type SliderStop } from './slider/slider-parts'
import { SliderControl, type SliderInputProps } from './slider/SliderControl'
import { SliderLabels } from './slider/SliderLabels'

interface Props extends SliderInputProps {
  label: string
  stops: readonly SliderStop[]
  value: number | null
  onChange: (value: number) => void
  className?: string
}

/** Chooses one stop. Every stop keeps its color and the knob takes the color of the chosen one. */
export function Slider(props: Props) {
  const { label, stops, value, onChange, className, ...inputProps } = props

  return (
    <SliderControl
      values={[value]}
      min={0}
      max={stops.length - 1}
      step={1}
      stops={stops}
      isLit={() => true}
      onChange={([next]) => onChange(next)}
      inputs={[
        {
          ...inputProps,
          'aria-label': label,
          'aria-valuetext': value === null ? 'Not chosen' : stops[value]?.label,
        },
      ]}
      className={className}
    >
      <SliderLabels stops={stops} isChosen={(index) => index === value} />
    </SliderControl>
  )
}
