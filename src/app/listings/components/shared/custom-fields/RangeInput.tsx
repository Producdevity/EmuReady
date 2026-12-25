import { type ComponentProps, useState } from 'react'
import { Input } from '@/components/ui'
import {
  KEYS_TOWARDS_START,
  sliderInputClassName,
  sliderTrackClassName,
} from '@/components/ui/form/slider-parts'
import { SliderKnob } from '@/components/ui/form/SliderKnob'
import { cn } from '@/lib/utils'

interface Props extends Pick<
  ComponentProps<'input'>,
  'ref' | 'id' | 'onBlur' | 'aria-required' | 'aria-invalid' | 'aria-describedby'
> {
  label: string
  value: number | null
  onChange: (value: number | null) => void
  min: number
  max: number
  decimals: number
}

export function RangeInput(props: Props) {
  const { label, value, onChange, onBlur, min, max, decimals, ...inputProps } = props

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

  const ratio = max > min ? ((value ?? min) - min) / (max - min) : 0

  return (
    <div className="flex items-center gap-4">
      <span className={cn(sliderTrackClassName, 'min-w-0 flex-1')}>
        <SliderKnob
          position={`calc(1.3125rem + (100% - 2.625rem) * ${ratio})`}
          isUnset={value === null}
        />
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
            if (value === null && KEYS_TOWARDS_START.has(event.key)) onChange(min)
          }}
          className={sliderInputClassName}
        />
      </span>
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
        className="w-24 shrink-0"
      />
    </div>
  )
}

function removeFloatError(value: number) {
  return Number(value.toFixed(10))
}
