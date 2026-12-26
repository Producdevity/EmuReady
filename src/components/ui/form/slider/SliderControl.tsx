import { type ComponentProps, type ReactNode, useLayoutEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { toNearestStep } from '@/utils/nearest-step'
import { type SliderStop } from './slider-parts'
import { SliderPosition } from './slider-position'
import { SliderRail } from './SliderRail'
import { useSliderDrag } from './useSliderDrag'

const KEYS_BACK = new Set(['PageDown', 'ArrowDown', 'ArrowLeft'])

export type SliderInputProps = Omit<
  ComponentProps<'input'>,
  | 'type'
  | 'value'
  | 'disabled'
  | 'min'
  | 'max'
  | 'step'
  | 'onChange'
  | 'onClick'
  | 'onKeyDown'
  | 'className'
>

interface Props {
  /** One knob, or two that hold the ends of a range. */
  values: readonly (number | null)[]
  min: number
  max: number
  step: number
  stops?: readonly SliderStop[]
  isLit?: (index: number) => boolean
  isFilled?: boolean
  onChange: (values: number[]) => void
  /** After a press or a drag, and when the keyboard focus leaves. */
  onFinish?: () => void
  /** The name and value text of each knob. */
  inputs: readonly SliderInputProps[]
  /** Under the channel, and part of the area that can be pressed. */
  children?: ReactNode
  className?: string
}

/** Moves the knobs with a pointer or the keyboard. The drawing only follows their positions. */
export function SliderControl(props: Props) {
  const { min, max, step, stops, onChange } = props
  const values = props.values.map((value) => value ?? getUnsetValue(props))
  const isUnset = props.values.includes(null)
  const inputRefs = useRef<(HTMLInputElement | null)[]>([])
  /** Browsers show the focus ring for a knob that a script focuses, even after a press. */
  const [isPressFocus, setIsPressFocus] = useState(false)
  const [positions] = useState(() => values.map((value) => new SliderPosition(toRest(value))))

  function toPosition(value: number) {
    return max > min ? Math.min(1, Math.max(0, (value - min) / (max - min))) : 0
  }

  /** On a stop, a knob without a choice would look like one. */
  function toRest(value: number) {
    return isUnset && stops ? 0.5 : toPosition(value)
  }

  const { heldKnob, dragProps } = useSliderDrag({
    positions,
    values,
    isUnset,
    stopCount: stops?.length ?? 0,
    toPosition,
    toValue: (position) => toNearestStep(min + position * (max - min), { min, max, step }),
    onChange,
    onPick: (knob) => {
      inputRefs.current[knob]?.focus({ preventScroll: true })
      setIsPressFocus(true)
    },
    onFinish: () => props.onFinish?.(),
  })

  useLayoutEffect(() => {
    if (heldKnob === null) {
      positions.forEach((position, knob) => position.springTo(toRest(values[knob])))
    }
  })

  /** One end of a range stops at the other one. */
  function changeWithKeys(knob: number, value: number) {
    const lowest = values[knob - 1] ?? min
    const highest = values[knob + 1] ?? max
    onChange(values.with(knob, Math.min(highest, Math.max(lowest, value))))
  }

  return (
    <div
      {...dragProps}
      className={cn(
        '@container cursor-grab touch-pan-y touch-pinch-zoom select-none active:cursor-grabbing',
        props.className,
      )}
    >
      <span
        className={cn(
          'relative block h-11 rounded-full has-aria-invalid:ring-2 has-aria-invalid:ring-danger',
          !isPressFocus &&
            'has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-accent',
        )}
      >
        <SliderRail
          stops={stops?.map((stop, index) => ({
            className: stop.className,
            isLit: props.isLit?.(index) ?? false,
          }))}
          knobs={positions.map((position, knob) => ({
            position,
            className: stops?.[Math.round((values[knob] - min) / step)]?.className,
            isEmpty: isUnset,
            isHeld: knob === heldKnob,
          }))}
          isFilled={props.isFilled && !isUnset}
        />
        {props.inputs.map(({ ref, ...input }, knob) => (
          <input
            {...input}
            key={knob}
            ref={(element) => {
              inputRefs.current[knob] = element
              if (typeof ref === 'function') return ref(element)
              if (ref) ref.current = element
            }}
            type="range"
            min={min}
            max={max}
            step={step}
            value={values[knob]}
            onChange={(event) => changeWithKeys(knob, event.target.valueAsNumber)}
            onClick={() => {
              if (isUnset) onChange(values)
            }}
            onKeyDown={(event) => {
              setIsPressFocus(false)
              if (!isUnset || (event.key !== 'Home' && !KEYS_BACK.has(event.key))) return
              event.preventDefault()
              onChange(event.key === 'Home' ? values.map(() => min) : values)
            }}
            onBlur={(event) => {
              input.onBlur?.(event)
              setIsPressFocus(false)
              if (heldKnob === null) props.onFinish?.()
            }}
            className="pointer-events-none absolute inset-0 size-full opacity-0"
          />
        ))}
      </span>
      {props.children}
    </div>
  )
}

/** The value of the last stop before the middle. The next key up or to the right leads past it. */
function getUnsetValue({ min, step, stops }: Pick<Props, 'min' | 'step' | 'stops'>) {
  return stops ? min + step * Math.floor((stops.length - 1) / 2) : min
}
