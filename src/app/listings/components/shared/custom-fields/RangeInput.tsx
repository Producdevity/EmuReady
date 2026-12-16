import { type ComponentProps, useState } from 'react'
import { Input } from '@/components/ui'
import { cn } from '@/lib/utils'

// An unset slider already rests on its minimum, so choosing that number fires no change event.
const KEYS_TOWARDS_MINIMUM = new Set(['Home', 'PageDown', 'ArrowDown', 'ArrowLeft'])

interface Props
  extends Pick<
    ComponentProps<'input'>,
    'ref' | 'id' | 'onBlur' | 'aria-required' | 'aria-invalid' | 'aria-describedby'
  > {
  label: string
  /** `null` while no number is set. */
  value: number | null
  onChange: (value: number | null) => void
  min: number
  max: number
  decimals: number
  unit: string
}

/** A number between two limits, set with a slider or typed. */
export function RangeInput(props: Props) {
  const { label, value, onChange, onBlur, min, max, decimals, unit, ...inputProps } = props

  // A half-typed number such as the "1" of "150" can be outside the limits.
  const [draft, setDraft] = useState<string | null>(null)
  const step = 10 ** -decimals

  /** Like the slider, steps count from the minimum and never pass the maximum. */
  function toNearestStep(typed: number) {
    const lastStep = Math.floor(removeFloatError((max - min) / step))
    const nearestStep = Math.round(removeFloatError((typed - min) / step))
    return removeFloatError(min + Math.min(lastStep, Math.max(0, nearestStep)) * step)
  }

  function handleType(text: string) {
    setDraft(text)
    const typed = parseFloat(text)
    if (typed >= min && typed <= max) onChange(toNearestStep(typed))
  }

  function handleLeave() {
    if (draft === null) return
    const typed = parseFloat(draft)
    if (!Number.isNaN(typed)) onChange(toNearestStep(typed))
    else if (!inputProps['aria-required']) onChange(null)
    setDraft(null)
  }

  return (
    <div className="flex items-center gap-4">
      <div className="min-w-0 flex-1">
        <input
          type="range"
          aria-label={`${label} slider`}
          aria-valuetext={value === null ? 'Not set' : undefined}
          min={min}
          max={max}
          step={step}
          value={value ?? min}
          onChange={(event) => onChange(parseFloat(event.target.value))}
          onClick={() => {
            if (value === null) onChange(min)
          }}
          onKeyDown={(event) => {
            if (value === null && KEYS_TOWARDS_MINIMUM.has(event.key)) onChange(min)
          }}
          className={cn(
            'block h-6 w-full cursor-pointer accent-blue-600 pointer-coarse:h-11 dark:accent-blue-500',
            value === null && 'opacity-50',
          )}
        />
        <div
          aria-hidden="true"
          className="flex justify-between text-xs text-gray-500 dark:text-gray-400"
        >
          <span>{`${min}${unit}`}</span>
          <span>{`${max}${unit}`}</span>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Input
          {...inputProps}
          type="number"
          inputMode={decimals > 0 ? 'decimal' : undefined}
          min={min}
          max={max}
          step={step}
          value={draft ?? value ?? ''}
          placeholder="Not set"
          onChange={(event) => handleType(event.target.value)}
          onBlur={(event) => {
            handleLeave()
            onBlur?.(event)
          }}
          className="w-28"
        />
        {unit && <span className="text-sm text-gray-600 dark:text-gray-400">{unit}</span>}
      </div>
    </div>
  )
}

/** Removes noise such as the last digit of 0.30000000000000004. */
function removeFloatError(value: number) {
  return Number(value.toFixed(10))
}
