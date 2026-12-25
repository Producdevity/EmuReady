import { type ComponentProps } from 'react'
import { cn } from '@/lib/utils'
import { KEYS_TOWARDS_START, sliderInputClassName, sliderTrackClassName } from './slider-parts'
import { SliderKnob } from './SliderKnob'

interface Stop {
  label: string
  /** Says more than the name of the stop, such as "Great or better". */
  valueLabel?: string
  /** Colors the stop and the knob, such as `text-rating-perfect`. */
  className?: string
}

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
  stops: readonly Stop[]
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
  const valueLabel =
    value === null ? 'Not chosen' : (stops[value]?.valueLabel ?? stops[value]?.label)
  const getPosition = (index: number) => `${((index + 0.5) / stops.length) * 100}%`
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
        {stops.map((item, index) => (
          <span
            key={getPosition(index)}
            className={cn(
              'absolute top-1/2 size-2.75 -translate-1/2 rounded-full transition-colors duration-250',
              isLit(index) ? cn('bg-current text-accent', item.className) : 'bg-dot',
            )}
            style={{ left: getPosition(index) }}
          />
        ))}
        <SliderKnob
          position={getPosition(position)}
          isUnset={value === null}
          className={stops[position]?.className}
        />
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
        <span aria-hidden className="mt-2.5 flex">
          {stops.map((item, index) => (
            <span
              key={getPosition(index)}
              className={cn(
                'min-w-0 flex-1 text-center text-[0.78rem] leading-4 tracking-tight @max-[27rem]:text-[0.6875rem] @max-[27rem]:even:pt-4',
                index === value && 'font-semibold',
                lit && !isLit(index) && 'text-soft',
              )}
            >
              {item.label || '\u00a0'}
            </span>
          ))}
        </span>
      )}
    </label>
  )
}
