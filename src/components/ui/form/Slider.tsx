import { type ComponentProps } from 'react'
import { cn } from '@/lib/utils'

interface Stop {
  label: string
  /** Colors the stop and the knob, such as `text-rating-perfect`. */
  className?: string
}

interface Props extends Pick<
  ComponentProps<'input'>,
  'id' | 'name' | 'disabled' | 'onBlur' | 'onPointerUp'
> {
  label: string
  stops: readonly Stop[]
  value: number
  onChange: (value: number) => void
  /** Lights the stops from the chosen one to this end. */
  lit?: 'before' | 'after'
  className?: string
}

export function Slider(props: Props) {
  const { label, stops, value, onChange, lit, className, ...inputProps } = props
  const stop = stops[value]
  const getPosition = (index: number) => `${((index + 0.5) / stops.length) * 100}%`
  const isLit = (index: number) => (lit === 'after' ? index >= value : index <= value)

  return (
    <label className={cn('block has-disabled:opacity-50', className)}>
      <span className="mb-2 flex justify-between gap-3 font-medium">
        {label}
        <span className="font-semibold">{stop?.label}</span>
      </span>
      <span className="relative block h-10.5 rounded-full bg-well shadow-sunken has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-accent">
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
        <span
          className={cn(
            'absolute top-1 grid size-8.5 -translate-x-1/2 place-items-center rounded-full bg-knob-face text-accent shadow-raised transition-[left] duration-320 ease-spring',
            stop?.className,
          )}
          style={{ left: getPosition(value) }}
        >
          <span className="size-3.5 rounded-full bg-current ring-4 ring-current/20" />
        </span>
        <input
          {...inputProps}
          type="range"
          min={0}
          max={stops.length - 1}
          value={value}
          aria-label={label}
          aria-valuetext={stop?.label}
          onChange={(event) => onChange(event.target.valueAsNumber)}
          className="absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
        />
      </span>
    </label>
  )
}
