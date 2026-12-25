import { type SliderStop } from './slider/slider-parts'
import { SliderControl } from './slider/SliderControl'
import { SliderLabels } from './slider/SliderLabels'

type Range = readonly [low: number, high: number]

interface Props {
  /** Names the two ends, such as "Lowest rating" and "Highest rating". */
  labels: readonly [low: string, high: string]
  stops: readonly SliderStop[]
  value: Range
  onChange: (value: Range) => void
  /** After a drag, and when the keyboard focus leaves. */
  onFinish?: () => void
  /** For stops that are left out between the two ends. */
  isLit?: (index: number) => boolean
  className?: string
}

/** Chooses the stops between two ends. The others fade. */
export function RangeSlider(props: Props) {
  const { stops, value } = props
  const [low, high] = value
  const isLit = props.isLit ?? ((index: number) => index >= low && index <= high)

  return (
    <SliderControl
      values={value}
      min={0}
      max={stops.length - 1}
      step={1}
      stops={stops}
      isLit={isLit}
      onChange={([nextLow, nextHigh]) => props.onChange([nextLow, nextHigh])}
      onFinish={props.onFinish}
      inputs={value.map((position, end) => ({
        'aria-label': props.labels[end],
        'aria-valuetext': stops[position]?.label,
      }))}
      className={props.className}
    >
      <SliderLabels
        stops={stops}
        isChosen={(index) => value.includes(index)}
        isSoft={(index) => !isLit(index)}
      />
    </SliderControl>
  )
}
