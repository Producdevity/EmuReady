import { type PointerEvent, useRef } from 'react'
import { cn } from '@/lib/utils'
import {
  getStopPosition,
  sliderInputClassName,
  type SliderStop,
  sliderTrackClassName,
} from './slider-parts'
import { SliderDots } from './SliderDots'
import { SliderKnob } from './SliderKnob'
import { SliderLabels } from './SliderLabels'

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

export function RangeSlider(props: Props) {
  const { stops, value, onChange, onFinish } = props
  const [low, high] = value
  const isLit = props.isLit ?? ((index: number) => index >= low && index <= high)
  /** The end that stays in place during a drag. */
  const fixedEnd = useRef<number>(null)
  const inputs = [useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null)]

  function getStop(event: PointerEvent<HTMLElement>) {
    const { left, width } = event.currentTarget.getBoundingClientRect()
    const index = Math.floor(((event.clientX - left) / width) * stops.length)
    return Math.min(Math.max(index, 0), stops.length - 1)
  }

  function moveTo(stop: number, fixed: number) {
    const next: Range = [Math.min(stop, fixed), Math.max(stop, fixed)]
    if (next[0] !== low || next[1] !== high) onChange(next)
    inputs[stop < fixed ? 0 : 1].current?.focus({ preventScroll: true })
  }

  function startDrag(event: PointerEvent<HTMLElement>) {
    if (event.button !== 0) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    const stop = getStop(event)
    fixedEnd.current = Math.abs(stop - low) < Math.abs(stop - high) ? high : low
    moveTo(stop, fixedEnd.current)
  }

  function drag(event: PointerEvent<HTMLElement>) {
    if (fixedEnd.current !== null) moveTo(getStop(event), fixedEnd.current)
  }

  function finishKeys() {
    if (fixedEnd.current === null) onFinish?.()
  }

  function endDrag() {
    if (fixedEnd.current === null) return
    fixedEnd.current = null
    onFinish?.()
  }

  return (
    <div className={cn('@container', props.className)}>
      <div
        className="cursor-pointer touch-pan-y touch-pinch-zoom"
        onPointerDown={startDrag}
        onPointerMove={drag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <span className={sliderTrackClassName}>
          <SliderDots stops={stops} isLit={isLit} />
          {value.map((position, end) => (
            <SliderKnob
              key={end}
              position={getStopPosition(position, stops.length)}
              className={stops[position]?.className}
            />
          ))}
          {value.map((position, end) => (
            <input
              key={end}
              ref={inputs[end]}
              type="range"
              min={0}
              max={stops.length - 1}
              value={position}
              aria-label={props.labels[end]}
              aria-valuetext={stops[position]?.label}
              onChange={(event) => {
                const stop = event.target.valueAsNumber
                onChange(end === 0 ? [Math.min(stop, high), high] : [low, Math.max(stop, low)])
              }}
              onBlur={finishKeys}
              className={cn(sliderInputClassName, 'pointer-events-none')}
            />
          ))}
        </span>
        <SliderLabels
          stops={stops}
          isChosen={(index) => value.includes(index)}
          isSoft={(index) => !isLit(index)}
        />
      </div>
    </div>
  )
}
