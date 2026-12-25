import { type ComponentProps } from 'react'
import { cn } from '@/lib/utils'
import {
  getStopPosition,
  KEYS_TOWARDS_START,
  sliderInputClassName,
  type SliderStop,
  sliderTrackClassName,
} from './slider-parts'
import { SliderDots } from './SliderDots'
import { SliderKnob } from './SliderKnob'
import { SliderLabels } from './SliderLabels'

interface Props extends Pick<
  ComponentProps<'input'>,
  | 'ref'
  | 'id'
  | 'name'
  | 'disabled'
  | 'onBlur'
  | 'onPointerUp'
  | 'aria-required'
  | 'aria-invalid'
  | 'aria-describedby'
> {
  label: string
  stops: readonly SliderStop[]
  value: number | null
  onChange: (value: number) => void
  /** Lights the stops from the chosen one to this end. */
  lit?: 'before' | 'after'
  /** Writes the name of every stop under it. */
  hasStopLabels?: boolean
  /** The name and the value already stand elsewhere. */
  isHeadingHidden?: boolean
  className?: string
}

export function Slider(props: Props) {
  const {
    label,
    stops,
    value,
    onChange,
    lit,
    hasStopLabels,
    isHeadingHidden,
    className,
    ...inputProps
  } = props
  const position = value ?? 0
  const valueLabel = value === null ? 'Not chosen' : stops[value]?.label
  const isLit = (index: number) =>
    value === null || (lit === 'after' ? index >= value : index <= value)

  return (
    <label className={cn('@container block has-disabled:opacity-50', className)}>
      {!isHeadingHidden && (
        <span className="mb-2 flex justify-between gap-3 font-medium">
          {label}
          <span className="font-semibold">{valueLabel}</span>
        </span>
      )}
      <span className={sliderTrackClassName}>
        <SliderDots stops={stops} isLit={isLit} />
        {value !== null && (
          <SliderKnob
            position={getStopPosition(value, stops.length)}
            className={stops[value]?.className}
          />
        )}
        <input
          {...inputProps}
          type="range"
          min={0}
          max={stops.length - 1}
          value={position}
          aria-label={label}
          aria-valuetext={valueLabel}
          onChange={(event) => onChange(event.target.valueAsNumber)}
          onClick={() => {
            if (value === null) onChange(0)
          }}
          onKeyDown={(event) => {
            if (value === null && KEYS_TOWARDS_START.has(event.key)) onChange(0)
          }}
          className={cn(sliderInputClassName, hasStopLabels && 'h-[calc(100%+3rem)]')}
        />
      </span>
      {hasStopLabels && (
        <SliderLabels
          stops={stops}
          isChosen={(index) => index === value}
          isSoft={(index) => lit !== undefined && !isLit(index)}
        />
      )}
    </label>
  )
}
